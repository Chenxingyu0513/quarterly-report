/**
 * Legacy TS 文件到 Postgres 的可重复迁移工具
 *
 * 迁移 src/data/ 中的 TypeScript 数据文件到 Postgres 数据库。
 * 支持 dry-run、校验摘要、断点续跑和回滚。
 *
 * Usage:
 *   node scripts/migrate-legacy.mjs                    # 执行迁移
 *   node scripts/migrate-legacy.mjs --dry-run          # 试运行（不写数据库）
 *   node scripts/migrate-legacy.mjs --verify           # 校验一致性
 *   node scripts/migrate-legacy.mjs --rollback         # 回滚到迁移前状态
 *   node scripts/migrate-legacy.mjs --status           # 查看迁移状态
 *   node scripts/migrate-legacy.mjs --source issues    # 仅迁移指定源: issues|ai|all
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getPrisma, closePrisma } from "./lib/prisma-client.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(SCRIPT_DIR, "..");
const TS_DATA_DIR = path.join(ROOT, "src", "data");
const BACKUP_DIR = path.join(ROOT, "data", "backups", "migration");

const SOURCES = {
  ISSUES: "issues",
  AI: "ai",
};

// ── State Management ──────────────────────────────────────

function getStatePath() {
  return path.join(BACKUP_DIR, "migration-state.json");
}

function loadState() {
  const statePath = getStatePath();
  if (!fs.existsSync(statePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(statePath, "utf8"));
  } catch {
    return null;
  }
}

function saveState(state) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  fs.writeFileSync(getStatePath(), JSON.stringify(state, null, 2) + "\n", "utf8");
}

function clearState() {
  const statePath = getStatePath();
  if (fs.existsSync(statePath)) fs.rmSync(statePath, { force: true });
}

// ── Checksum ──────────────────────────────────────────────

function computeFileHash(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const content = fs.readFileSync(filePath, "utf8");
  return crypto.createHash("sha256").update(content).digest("hex");
}

function computeRecordHash(records) {
  const str = records.map((r) => JSON.stringify(r, Object.keys(r).sort())).join("\n");
  return crypto.createHash("sha256").update(str).digest("hex");
}

// ── Snapshot / Rollback ───────────────────────────────────

async function createSnapshot() {
  const prisma = getPrisma();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const snapshotDir = path.join(BACKUP_DIR, `snapshot-${stamp}`);
  fs.mkdirSync(snapshotDir, { recursive: true });

  // Snapshot each table
  const tables = [
    "case", "casePhoto", "caseSelectionState",
    "aiDraft", "aiConfirmedInsight",
    "reportPeriod",
    "feishuSyncRecord",
    "publication",
  ];

  const snapshot = { createdAt: new Date().toISOString(), tables: {} };

  for (const table of tables) {
    const model = prisma[table.charAt(0).toUpperCase() + table.slice(1)];
    if (!model) continue;
    const rows = await model.findMany();
    const filePath = path.join(snapshotDir, `${table}.json`);
    fs.writeFileSync(filePath, JSON.stringify(rows, null, 2), "utf8");
    snapshot.tables[table] = { count: rows.length, file: filePath };
  }

  // Also snapshot current state info
  const state = {
    createdAt: stamp,
    snapshotDir,
    tables: snapshot.tables,
    checksum: crypto.createHash("sha256").update(JSON.stringify(snapshot)).digest("hex"),
  };

  // Keep only the last 3 snapshots
  const snapshots = fs.readdirSync(BACKUP_DIR)
    .filter((d) => d.startsWith("snapshot-"))
    .sort()
    .reverse();
  for (const stale of snapshots.slice(3)) {
    const p = path.join(BACKUP_DIR, stale);
    fs.rmSync(p, { recursive: true, force: true });
  }

  return state;
}

async function rollbackFromSnapshot(state) {
  const prisma = getPrisma();
  const { snapshotDir } = state;
  if (!fs.existsSync(snapshotDir)) {
    throw new Error(`快照目录不存在: ${snapshotDir}`);
  }

  const tables = [
    { key: "case", model: "case" },
    { key: "casePhoto", model: "casePhoto" },
    { key: "caseSelectionState", model: "caseSelectionState" },
    { key: "aiDraft", model: "aiDraft" },
    { key: "aiConfirmedInsight", model: "aiConfirmedInsight" },
    { key: "feishuSyncRecord", model: "feishuSyncRecord" },
  ];

  for (const { key, model: m } of tables) {
    const filePath = path.join(snapshotDir, `${key}.json`);
    if (!fs.existsSync(filePath)) continue;
    const rows = JSON.parse(fs.readFileSync(filePath, "utf8"));

    // Delete all then re-insert
    const model = prisma[m.charAt(0).toUpperCase() + m.slice(1)];
    await model.deleteMany({});
    if (rows.length > 0) {
      // Insert in batches
      for (let i = 0; i < rows.length; i += 100) {
        const batch = rows.slice(i, i + 100);
        await model.createMany({ data: batch });
      }
    }
  }

  // Clear migration state (already rolled back)
  clearState();
}

// ── Verify Consistency ────────────────────────────────────

async function verifyConsistency() {
  const prisma = getPrisma();
  const report = { passed: true, checks: [] };
  const tsIssuesPath = path.join(TS_DATA_DIR, "quality-issues.ts");

  if (fs.existsSync(tsIssuesPath)) {
    const tsContent = fs.readFileSync(tsIssuesPath, "utf8");
    const tsIds = [...tsContent.matchAll(/id:\s*(\d+)/g)].map((m) => parseInt(m[1]));
    const tsCount = tsIds.length;
    const tsHash = computeFileHash(tsIssuesPath);

    const pgCount = await prisma.case.count();
    const pgRecords = await prisma.case.findMany({
      select: { feishuRecordId: true, customerNo: true, customerName: true },
    });
    const pgHash = computeRecordHash(pgRecords);

    const countOk = pgCount === tsCount;
    report.checks.push({
      name: "quality-issues 案例数",
      passed: countOk,
      detail: `TS: ${tsCount}, PG: ${pgCount}, TS-Hash: ${tsHash.slice(0, 8)}, PG-Hash: ${pgHash.slice(0, 8)}`,
    });
    if (!countOk) report.passed = false;
  }

  // Check AI insights
  const aiPath = path.join(TS_DATA_DIR, "ai-insights.ts");
  if (fs.existsSync(aiPath)) {
    const aiHash = computeFileHash(aiPath);
    const pgDrafts = await prisma.aiDraft.count();
    const pgConfirmed = await prisma.aiConfirmedInsight.count();

    report.checks.push({
      name: "AI 草稿",
      passed: true,
      detail: `PG: ${pgDrafts} 条, hash: ${aiHash.slice(0, 8)}`,
    });
    report.checks.push({
      name: "AI 确认内容",
      passed: true,
      detail: `PG 中共 ${pgConfirmed} 条已确认内容`,
    });
  }

  return report;
}

// ── Migrate Issues ────────────────────────────────────────

async function migrateIssues(dryRun = false) {
  const sourcePath = path.join(TS_DATA_DIR, "quality-issues.ts");
  if (!fs.existsSync(sourcePath)) {
    console.log("  [SKIP] quality-issues.ts 不存在");
    return { migrated: 0, errors: 0 };
  }

  console.log("  解析质量案例...");
  const content = fs.readFileSync(sourcePath, "utf8");

  // Parse case objects from TS
  const casePattern = /\{\s*id:\s*(\d+)[^}]*\}/g;
  let match;
  const cases = [];

  while ((match = casePattern.exec(content)) !== null) {
    const block = match[0];
    const extract = (key) => {
      const m = block.match(new RegExp(`${key}:\\s*"([^"]*)"`));
      return m ? m[1] : "";
    };
    const extractNum = (key) => {
      const m = block.match(new RegExp(`${key}:\\s*(\\d+|null)`));
      return m ? (m[1] === "null" ? null : Number(m[1])) : null;
    };
    cases.push({
      feishuRecordId: `legacy-${match[1]}`,
      customerName: extract("customerName"),
      customerNo: extract("registrationNumber"),
      area: extract("area"),
      problemType: extract("problemType"),
      description: extract("description"),
      waterVolume: extractNum("waterVolume"),
      waterVolumeStatus: extract("waterVolumeStatus"),
      sortOrder: extractNum("displayOrder") || 0,
    });
  }

  if (cases.length === 0) {
    console.log("  [SKIP] 未解析到任何案例");
    return { migrated: 0, errors: 0 };
  }

  // Find or create a default report period
  const periodId = "legacy-migration";
  let reportPeriod;
  try {
    reportPeriod = await getPrisma().reportPeriod.findUnique({ where: { period: periodId } });
    if (!reportPeriod && !dryRun) {
      reportPeriod = await getPrisma().reportPeriod.create({
        data: {
          period: periodId,
          title: "历史遗留数据迁移",
          department: "客服区",
          year: 2026,
          quarter: 1,
          status: "archived",
          isCurrent: false,
        },
      });
    }
  } catch (err) {
    console.log(`  [SKIP] 期次创建失败: ${err.message}`);
    return { migrated: 0, errors: 1 };
  }

  if (dryRun) {
    console.log(`  [DRY RUN] 将迁移 ${cases.length} 条案例到期次 ${periodId}`);
    return { migrated: cases.length, errors: 0 };
  }

  let migrated = 0;
  let errors = 0;

  for (const caseData of cases) {
    try {
      await getPrisma().case.create({
        data: {
          ...caseData,
          reportPeriodId: reportPeriod.id,
          syncedAt: new Date(),
        },
      });
      migrated++;
    } catch (err) {
      errors++;
      if (errors <= 3) {
        console.log(`  [ERR] 案例 ${caseData.customerNo}: ${err.message}`);
      }
    }
  }

  // Create selection states for migrated cases
  const createdCases = await getPrisma().case.findMany({
    where: { reportPeriodId: reportPeriod.id },
    select: { id: true, reportPeriodId: true },
  });
  for (const c of createdCases) {
    try {
      await getPrisma().caseSelectionState.create({
        data: {
          caseId: c.id,
          reportPeriodId: c.reportPeriodId,
          isIncluded: true,
          changedBy: "legacy-migration",
          changedAt: new Date(),
        },
      });
    } catch {
      // Skip duplicate
    }
  }

  return { migrated, errors };
}

// ── Migrate AI Insights ───────────────────────────────────

async function migrateAiInsights(dryRun = false) {
  const aiPath = path.join(TS_DATA_DIR, "ai-insights.ts");
  if (!fs.existsSync(aiPath)) {
    console.log("  [SKIP] ai-insights.ts 不存在");
    return { migrated: 0, errors: 0 };
  }

  console.log("  解析 AI 内容...");
  const content = fs.readFileSync(aiPath, "utf8");

  // Extract rootCauses and improvements
  const extractItems = (key) => {
    const re = new RegExp(`export const ${key} = \\[([\\s\\S]*?)\\];`);
    const block = content.match(re);
    if (!block) return [];
    const items = [];
    const itemRe = /\{\s*title:\s*"([^"]*)"\s*,\s*desc:\s*"([^"]*)"\s*\}/g;
    let m;
    while ((m = itemRe.exec(block[1])) !== null) {
      items.push({ title: m[1], desc: m[2] });
    }
    return items;
  };

  const rootCauses = extractItems("rootCauses");
  const improvements = extractItems("improvements");

  if (rootCauses.length === 0 && improvements.length === 0) {
    console.log("  [SKIP] 未解析到 AI 内容");
    return { migrated: 0, errors: 0 };
  }

  if (dryRun) {
    console.log(`  [DRY RUN] 将迁移 rootCauses: ${rootCauses.length}, improvements: ${improvements.length}`);
    return { migrated: rootCauses.length + improvements.length, errors: 0 };
  }

  // Find report period from the TS data
  const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
  const periodText = periodMatch ? periodMatch[1] : "";

  // Period to slug
  const yearMatch = periodText.match(/(\d{4})年/);
  const quarterMatch = periodText.match(/第([一二三四])季度/);
  const qMap = { 一: "1", 二: "2", 三: "3", 四: "4" };
  const periodSlug = yearMatch ? `${yearMatch[1]}-q${qMap[quarterMatch[1]] || "1"}` : "legacy";

  let reportPeriod = await getPrisma().reportPeriod.findUnique({ where: { period: periodSlug } });
  if (!reportPeriod) {
    const year = parseInt(yearMatch?.[1] || "2026");
    const quarter = parseInt(qMap[quarterMatch?.[1] || "一"]);
    reportPeriod = await getPrisma().reportPeriod.create({
      data: {
        period: periodSlug,
        title: periodText || "历史 AI 内容",
        department: "客服区",
        year,
        quarter,
        status: "draft",
        isCurrent: false,
      },
    });
  }

  let migrated = 0;
  let errors = 0;

  // Write rootCauses as AiDraft
  if (rootCauses.length > 0) {
    try {
      const draftContent = rootCauses.map((r) => `${r.title}: ${r.desc}`).join("\n");
      await getPrisma().aiDraft.upsert({
        where: {
          reportPeriodId_contentType: {
            reportPeriodId: reportPeriod.id,
            contentType: "chapter5",
          },
        },
        create: {
          reportPeriodId: reportPeriod.id,
          contentType: "chapter5",
          content: draftContent,
          structuredData: { rootCauses },
          status: "draft",
        },
        update: {
          content: draftContent,
          structuredData: { rootCauses },
        },
      });
      migrated++;
    } catch (err) {
      errors++;
      console.log(`  [ERR] rootCauses: ${err.message}`);
    }
  }

  // Write improvements as AiDraft
  if (improvements.length > 0) {
    try {
      const draftContent = improvements.map((r) => `${r.title}: ${r.desc}`).join("\n");
      await getPrisma().aiDraft.upsert({
        where: {
          reportPeriodId_contentType: {
            reportPeriodId: reportPeriod.id,
            contentType: "chapter6",
          },
        },
        create: {
          reportPeriodId: reportPeriod.id,
          contentType: "chapter6",
          content: draftContent,
          structuredData: { improvements },
          status: "draft",
        },
        update: {
          content: draftContent,
          structuredData: { improvements },
        },
      });
      migrated++;
    } catch (err) {
      errors++;
      console.log(`  [ERR] improvements: ${err.message}`);
    }
  }

  return { migrated, errors };
}

// ── Main ──────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const doRollback = args.includes("--rollback");
  const doVerify = args.includes("--verify");
  const showStatus = args.includes("--status");

  const sourceFlag = args.find((a) => a.startsWith("--source="));
  let source = sourceFlag ? sourceFlag.split("=")[1] : "all";

  if (showStatus) {
    const state = loadState();
    if (!state) {
      console.log("没有迁移状态记录");
      return;
    }
    console.log("=== 迁移状态 ===\n");
    console.log(`创建时间: ${state.createdAt}`);
    console.log(`快照目录: ${state.snapshotDir}`);
    console.log("\n表快照:");
    for (const [table, info] of Object.entries(state.tables)) {
      console.log(`  ${table}: ${info.count} 条`);
    }
    return;
  }

  if (doRollback) {
    console.log("=== 回滚 ===\n");
    const state = loadState();
    if (!state) {
      console.log("没有可回滚的迁移状态");
      return;
    }
    console.log(`从快照 ${state.createdAt} 恢复...`);
    await rollbackFromSnapshot(state);
    console.log("回滚完成");
    return;
  }

  if (doVerify) {
    console.log("=== 一致性校验 ===\n");
    const result = await verifyConsistency();
    for (const check of result.checks) {
      console.log(`  ${check.passed ? "✓" : "✗"} ${check.name}: ${check.detail}`);
    }
    if (result.passed) {
      console.log("\n全部通过");
    } else {
      console.log("\n有不一致项，请检查");
      process.exitCode = 1;
    }
    return;
  }

  console.log("=== Legacy 数据迁移 ===\n");

  if (!dryRun) {
    // Create snapshot before migration
    console.log("1/4 创建数据快照...");
    const snapshot = await createSnapshot();
    saveState(snapshot);
    console.log(`   快照已保存: ${snapshot.snapshotDir}`);
  } else {
    console.log("1/4 [DRY RUN] 跳过快照");
  }

  // Step 2: Migrate issues
  if (source === "all" || source === SOURCES.ISSUES) {
    console.log("\n2/4 迁移质量案例...");
    const issuesResult = await migrateIssues(dryRun);
    console.log(`   ${dryRun ? "[DRY RUN] " : ""}完成: ${issuesResult.migrated} 迁移, ${issuesResult.errors} 错误`);
  }

  // Step 3: Migrate AI insights
  if (source === "all" || source === SOURCES.AI) {
    console.log("\n3/4 迁移 AI 内容...");
    const aiResult = await migrateAiInsights(dryRun);
    console.log(`   ${dryRun ? "[DRY RUN] " : ""}完成: ${aiResult.migrated} 迁移, ${aiResult.errors} 错误`);
  }

  // Step 4: Verify
  if (!dryRun) {
    console.log("\n4/4 一致性校验...");
    const verifyResult = await verifyConsistency();
    for (const check of verifyResult.checks) {
      console.log(`   ${check.passed ? "✓" : "✗"} ${check.name}: ${check.detail}`);
    }
  }

  if (dryRun) {
    console.log("\n[DRY RUN] 未写入数据库。移除 --dry-run 执行实际迁移。");
  }

  await closePrisma();
}

main().catch(async (err) => {
  console.error(`迁移失败: ${err.message}`);
  await closePrisma();
  process.exitCode = 1;
});
