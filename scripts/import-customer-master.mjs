/**
 * 客户主数据 CSV → Postgres 导入脚本
 *
 * 将 data/customer-master.csv 导入到 Postgres customer_master 表。
 * 支持行级校验、差异报告、批次追踪。
 *
 * Usage:
 *   node scripts/import-customer-master.mjs              # 导入
 *   node scripts/import-customer-master.mjs --dry-run    # 试运行（仅显示差异）
 *   node scripts/import-customer-master.mjs --verify     # 校验现有数据
 *   node scripts/import-customer-master.mjs --batch <id> # 指定批次 ID
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getPrisma, closePrisma } from "./lib/prisma-client.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..");
const CSV_PATH = path.join(ROOT, "data", "customer-master.csv");
const STATUS_PATH = path.join(ROOT, "data", "customer-master-status.json");
const REQUIRED_HEADERS = ["注册号", "户名", "客服区", "装表位置"];

// ── CSV Parser ────────────────────────────────────────────

function parseCsv(content) {
  const records = [];
  let fields = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    if (quoted) {
      if (char === '"' && content[i + 1] === '"') { current += '"'; i++; }
      else if (char === '"') { quoted = false; }
      else { current += char; }
    } else if (char === '"') { quoted = true; }
    else if (char === ",") { fields.push(current); current = ""; }
    else if (char === "\n") {
      fields.push(current);
      if (fields.some((f) => f.trim())) records.push(fields);
      fields = []; current = "";
    } else if (char !== "\r") { current += char; }
  }
  fields.push(current);
  if (fields.some((f) => f.trim())) records.push(fields);
  return records;
}

function loadCsv() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`CSV 文件不存在: ${CSV_PATH}`);
  }
  const content = fs.readFileSync(CSV_PATH, "utf8").replace(/^﻿/, "");
  const records = parseCsv(content);
  if (records.length < 2) throw new Error("CSV 没有有效记录");

  const headers = records[0];
  const missing = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  if (missing.length) throw new Error(`缺少必要列: ${missing.join("、")}`);

  const regIdx = headers.indexOf("注册号");
  const nameIdx = headers.indexOf("户名");
  const areaIdx = headers.indexOf("客服区");
  const addrIdx = headers.indexOf("装表位置");

  const errors = [];
  const rows = [];

  for (let i = 1; i < records.length; i++) {
    const cols = records[i];
    const registrationNumber = (cols[regIdx] || "").trim();
    const customerName = (cols[nameIdx] || "").trim();
    const area = (cols[areaIdx] || "").trim();
    const installationAddress = (cols[addrIdx] || "").trim();

    if (!registrationNumber) {
      errors.push({ row: i + 1, reason: "注册号为空" });
      continue;
    }

    rows.push({ registrationNumber, customerName, area, installationAddress });
  }

  return { rows, errors };
}

// ── Diff Report ───────────────────────────────────────────

async function computeDiff(newRows) {
  const prisma = getPrisma();
  const existing = await prisma.customerMaster.findMany({
    select: { registrationNumber: true, customerName: true, area: true, installationAddress: true },
  });

  const existingMap = new Map(existing.map((r) => [r.registrationNumber, r]));
  const newMap = new Map(newRows.map((r) => [r.registrationNumber, r]));

  const toAdd = [];
  const toUpdate = [];
  const toInvalidate = [];
  const toReactivate = [];

  for (const row of newRows) {
    const old = existingMap.get(row.registrationNumber);
    if (!old) {
      toAdd.push(row);
    } else if (
      old.customerName !== row.customerName ||
      old.area !== row.area ||
      old.installationAddress !== row.installationAddress
    ) {
      toUpdate.push({ old, new: row });
    } else if (old.isValid === false) {
      toReactivate.push(row);
    }
  }

  for (const existingRecord of existing) {
    if (!newMap.has(existingRecord.registrationNumber) && existingRecord.isValid !== false) {
      toInvalidate.push(existingRecord);
    }
  }

  return { toAdd, toUpdate, toInvalidate, toReactivate };
}

// ── Import ────────────────────────────────────────────────

async function importCustomers(dryRun = false, batchId = null) {
  console.log("加载 CSV...");
  const { rows, errors } = loadCsv();
  console.log(`  总行数: ${rows.length}, 格式错误: ${errors.length}`);

  const batch = batchId || `import-${Date.now()}`;

  if (errors.length > 0) {
    console.log("\n行级错误:");
    for (const e of errors.slice(0, 10)) {
      console.log(`  第 ${e.row} 行: ${e.reason}`);
    }
    if (errors.length > 10) console.log(`  ...以及 ${errors.length - 10} 个其他错误`);
  }

  const diff = await computeDiff(rows);

  console.log("\n差异报告:");
  console.log(`  新增: ${diff.toAdd.length}`);
  console.log(`  更新: ${diff.toUpdate.length}`);
  console.log(`  失效: ${diff.toInvalidate.length}`);
  console.log(`  重新激活: ${diff.toReactivate.length}`);

  if (dryRun) {
    if (diff.toAdd.length > 0) {
      console.log("\n  新增示例:");
      for (const r of diff.toAdd.slice(0, 5)) {
        console.log(`    ${r.registrationNumber} - ${r.customerName}`);
      }
    }
    if (diff.toUpdate.length > 0) {
      console.log("\n  更新示例:");
      for (const u of diff.toUpdate.slice(0, 3)) {
        console.log(`    ${u.old.registrationNumber}: ${u.old.customerName} → ${u.new.customerName}`);
      }
    }
    return { added: 0, updated: 0, invalidated: 0, reactivated: 0 };
  }

  const prisma = getPrisma();
  const stats = { added: 0, updated: 0, invalidated: 0, reactivated: 0 };

  // Add new records
  if (diff.toAdd.length > 0) {
    const batchSize = 500;
    for (let i = 0; i < diff.toAdd.length; i += batchSize) {
      const chunk = diff.toAdd.slice(i, i + batchSize).map((r) => ({
        registrationNumber: r.registrationNumber,
        customerName: r.customerName,
        area: r.area,
        installationAddress: r.installationAddress,
        batchId: batch,
        source: "oracle",
      }));
      await prisma.customerMaster.createMany({ data: chunk, skipDuplicates: true });
      stats.added += chunk.length;
    }
  }

  // Update changed records
  for (const u of diff.toUpdate) {
    await prisma.customerMaster.update({
      where: { registrationNumber: u.old.registrationNumber },
      data: {
        customerName: u.new.customerName,
        area: u.new.area,
        installationAddress: u.new.installationAddress,
        batchId: batch,
        isValid: true,
      },
    });
    stats.updated++;
  }

  // Invalidate removed records
  for (const r of diff.toInvalidate) {
    await prisma.customerMaster.update({
      where: { registrationNumber: r.registrationNumber },
      data: { isValid: false, invalidReason: "CSV 中不再存在", batchId: batch },
    });
    stats.invalidated++;
  }

  // Reactivate restored records
  for (const r of diff.toReactivate) {
    await prisma.customerMaster.update({
      where: { registrationNumber: r.registrationNumber },
      data: { isValid: true, invalidReason: null, batchId: batch },
    });
    stats.reactivated++;
  }

  // Update CSV status
  if (fs.existsSync(STATUS_PATH)) {
    const status = JSON.parse(fs.readFileSync(STATUS_PATH, "utf8"));
    status.lastImportBatch = batch;
    status.lastImportAt = new Date().toISOString();
    status.lastImportStats = stats;
    fs.writeFileSync(STATUS_PATH, JSON.stringify(status, null, 2) + "\n", "utf8");
  }

  return stats;
}

async function verify() {
  const prisma = getPrisma();
  const count = await prisma.customerMaster.count();
  const valid = await prisma.customerMaster.count({ where: { isValid: true } });
  const invalid = await prisma.customerMaster.count({ where: { isValid: false } });
  const byArea = await prisma.customerMaster.groupBy({
    by: ["area"],
    _count: true,
    where: { isValid: true },
  });

  console.log("=== 客户主数据校验 ===\n");
  console.log(`总数: ${count}`);
  console.log(`有效: ${valid}`);
  console.log(`失效: ${invalid}`);
  console.log("\n按区域:");
  for (const a of byArea) {
    console.log(`  ${a.area || "(未设置)"}: ${a._count}`);
  }

  // Check some sample records
  const samples = await prisma.customerMaster.findMany({
    take: 3,
    orderBy: { createdAt: "desc" },
  });
  if (samples.length > 0) {
    console.log("\n最近导入示例:");
    for (const s of samples) {
      console.log(`  ${s.registrationNumber} - ${s.customerName} (${s.area})`);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--verify")) {
    await verify();
    return;
  }

  const dryRun = args.includes("--dry-run");

  const batchIdx = args.indexOf("--batch");
  const batchId = batchIdx >= 0 ? args[batchIdx + 1] : null;

  console.log(dryRun ? "=== 试运行（不写入数据库）===\n" : "=== 导入客户主数据 ===\n");

  const stats = await importCustomers(dryRun, batchId);

  if (!dryRun) {
    console.log("\n导入完成:");
    console.log(`  新增: ${stats.added}`);
    console.log(`  更新: ${stats.updated}`);
    console.log(`  失效: ${stats.invalidated}`);
    console.log(`  重新激活: ${stats.reactivated}`);
  }

  await closePrisma();
}

main().catch(async (err) => {
  console.error(`导入失败: ${err.message}`);
  await closePrisma();
  process.exitCode = 1;
});
