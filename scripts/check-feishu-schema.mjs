/**
 * 飞书多维表格字段结构检查脚本
 *
 * 用法：npm run check:feishu-schema
 *
 * 只读取飞书字段结构并输出校验结果，不读取记录，不写入文件。
 * 用于在正式 prepare-report / sync 前确认飞书表字段是否齐全。
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getTenantToken, fetchFields, FIELD_CHECKLIST, OPTIONAL_FIELDS, REQUIRED_FIELDS_PREPARE } from "./lib/feishu-schema.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env");

function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) {
    console.error("错误：未找到 .env 文件。请先创建 .env 并填入飞书 API 配置。");
    process.exit(1);
  }
  const lines = fs.readFileSync(ENV_PATH, "utf-8").replace(/^﻿/, "").split("\n");
  const env = {};
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const match = line.match(/^([A-Z_]+)=(.+)$/);
    if (match) env[match[1]] = match[2].trim();
  }
  return env;
}

async function main() {
  const env = loadEnv();
  const { FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_APP_TOKEN, FEISHU_TABLE_ID } = env;

  if (!FEISHU_APP_ID || !FEISHU_APP_SECRET || !FEISHU_APP_TOKEN || !FEISHU_TABLE_ID) {
    console.error("错误：.env 中缺少飞书配置。需要：FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_APP_TOKEN, FEISHU_TABLE_ID");
    process.exit(1);
  }

  console.log("正在获取飞书访问令牌...");
  const token = await getTenantToken(FEISHU_APP_ID, FEISHU_APP_SECRET);

  console.log("正在读取表格字段结构...");
  const fieldNames = await fetchFields(token, FEISHU_APP_TOKEN, FEISHU_TABLE_ID);

  console.log("");
  console.log("=== 飞书字段结构检查结果 ===");
  console.log(`当前表字段数：${fieldNames.length}`);
  console.log(`当前表已有字段：${fieldNames.join("、")}`);

  const allExpected = [...REQUIRED_FIELDS_PREPARE, ...OPTIONAL_FIELDS];
  const missingRequired = REQUIRED_FIELDS_PREPARE.filter((f) => !fieldNames.includes(f));
  const missingOptional = allExpected.filter((f) => !fieldNames.includes(f) && !REQUIRED_FIELDS_PREPARE.includes(f));

  if (missingRequired.length > 0) {
    console.log(`\n缺失必填字段（${missingRequired.length} 个）：`);
    for (const f of missingRequired) console.log(`  - ${f}`);
  } else {
    console.log("\n缺失必填字段：无（全部齐全）");
  }

  if (missingOptional.length > 0) {
    console.log(`\n缺失可选字段（${missingOptional.length} 个）：`);
    for (const f of missingOptional) console.log(`  - ${f}`);
  } else {
    console.log("\n缺失可选字段：无（全部齐全）");
  }

  // 输出建表清单
  console.log("");
  console.log("=== 新案例收集表字段清单 ===");
  for (const group of Object.values(FIELD_CHECKLIST)) {
    console.log(`\n【${group.title}】`);
    for (const f of group.fields) {
      const exists = fieldNames.includes(f.name);
      const mark = exists ? "  [OK]" : "  [缺失]";
      console.log(`  ${f.name}（${f.type}）${f.note ? " — " + f.note : ""}${mark}`);
    }
  }
  console.log(`\n【不需要飞书表填写】`);
  for (const f of ["客服区", "户名", "装表位置"]) {
    console.log(`  ${f} — 来自 data/customer-master.csv，按注册号自动补全`);
  }
  console.log("");

  if (missingRequired.length > 0) {
    console.error("结论：缺少必填字段，请在飞书多维表格中补齐后再运行 prepare-report 或 sync。");
    process.exit(1);
  } else {
    console.log("结论：必填字段齐全，可以运行 npm run prepare-report 或 npm run sync。");
  }
}

main().catch((err) => {
  console.error("检查失败:", err.message);
  process.exit(1);
});
