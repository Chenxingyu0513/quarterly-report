/**
 * release:check — 统一发布门禁检查
 *
 * 顺序执行：lint → test → build → 客户数据校验 → 归档完整性检查
 * 任一步失败时退出码非零，输出简洁的通过/失败汇总。
 *
 * 用法：
 *   npm run release:check
 *   node scripts/release-check.mjs
 *
 * 检查项：
 *   [必选] lint        — ESLint 零错误零警告
 *   [必选] test        — 全部自动化测试通过
 *   [必选] build       — 生产构建成功
 *   [必选] e2e         — Playwright E2E 测试全部通过
 *   [必选] archive-e2e — Vercel 静态归档浏览器测试
 *   [必选] customers   — 客户主数据唯一注册号无重复
 *   [必选] archive     — 最近一次发布归档的完整性（图片、PDF、元数据）
 *   [必选] public-site — 生成 Vercel 只读静态归档
 */

import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// ── Utilities ──────────────────────────────────────────────────────────────

function bold(text) {
  return `\x1b[1m${text}\x1b[22m`;
}

function green(text) {
  return `\x1b[32m${text}\x1b[39m`;
}

function red(text) {
  return `\x1b[31m${text}\x1b[39m`;
}

function yellow(text) {
  return `\x1b[33m${text}\x1b[39m`;
}

function dim(text) {
  return `\x1b[2m${text}\x1b[22m`;
}

function run(label, command, summaryFn) {
  process.stdout.write(`  ${label.padEnd(14)} `);
  try {
    const stdout = execSync(command, {
      cwd: ROOT,
      stdio: "pipe",
      timeout: 300_000,
      encoding: "utf8",
    });
    const summary = summaryFn ? summaryFn(stdout) : "OK";
    process.stdout.write(green("OK") + dim(` — ${summary}`) + "\n");
    return { passed: true, output: summary };
  } catch (err) {
    const msg = (err.stderr || err.message || "失败").trim();
    process.stdout.write(red("FAIL") + "\n");
    return { passed: false, output: msg };
  }
}

// ── Summary Extractors ─────────────────────────────────────────────────────

function lintSummary() {
  return "零错误零警告";
}

function testSummary(stdout) {
  const testsAll = stdout.match(/Tests\s+(\d+)\s+passed/);
  const filesAll = stdout.match(/Test Files\s+(\d+)\s+passed/);
  if (filesAll && testsAll) {
    return `${filesAll[1]} 文件, ${testsAll[1]} 测试全部通过`;
  }
  return "全部通过";
}

function buildSummary(stdout) {
  const match = stdout.match(/✓ Generating static pages[\s\S]*?\((\d+)\/(\d+)\)/);
  if (match) return `${match[2]} 页面生成成功`;
  return "构建成功";
}

function e2eSummary(stdout) {
  const match = stdout.match(/(\d+)\s+passed/);
  const total = stdout.match(/Running\s+(\d+)\s+tests/);
  if (match && total) {
    return `${match[1]}/${total[1]} 通过`;
  }
  if (match) return `${match[1]} 通过`;
  return "全部通过";
}

function customersSummary(stdout) {
  const records = stdout.match(/(\d+)\s*条记录/);
  const unique = stdout.match(/唯一注册号[：:]?\s*(\d+)/);
  const dup = stdout.match(/重复注册号[：:]?\s*(\d+)/);
  if (records && unique) {
    return `${records[1]} 条，${unique[1]} 唯一，${dup ? dup[1] : 0} 重复`;
  }
  return "校验通过";
}

function publicArchiveSummary(stdout) {
  const match = stdout.match(/(\d+) 期，(\d+) 个文件，([\d.]+ MB)/);
  if (match) return `${match[1]} 期，${match[2]} 文件，${match[3]}`;
  return "静态归档生成成功";
}

// ── Archive Check ──────────────────────────────────────────────────────────

function checkArchive() {
  const publishedDir = path.join(ROOT, "data", "published-reports");
  if (!fs.existsSync(publishedDir)) {
    return { passed: true, output: "无已发布归档，跳过", skipped: true };
  }

  const dirs = fs.readdirSync(publishedDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .sort()
    .reverse();

  if (dirs.length === 0) {
    return { passed: true, output: "无已发布归档，跳过", skipped: true };
  }

  const latest = dirs[0].name;
  const baseDir = path.join(publishedDir, latest);

  if (!fs.existsSync(path.join(baseDir, "meta.json"))) {
    return { passed: false, output: `${latest}/meta.json 缺失` };
  }

  if (!fs.existsSync(path.join(baseDir, "report.json"))) {
    return { passed: false, output: `${latest}/report.json 缺失` };
  }

  if (!fs.existsSync(path.join(baseDir, "ai-insights.json"))) {
    return { passed: false, output: `${latest}/ai-insights.json 缺失` };
  }

  const pdfPath = path.join(baseDir, "report.pdf");
  if (!fs.existsSync(pdfPath)) {
    return { passed: false, output: `${latest}/report.pdf 缺失` };
  }
  const pdfSizeMB = fs.statSync(pdfPath).size / 1024 / 1024;

  if (pdfSizeMB > 50) {
    return { passed: false, output: `PDF ${pdfSizeMB.toFixed(0)} MB 超过 50 MB 上限` };
  }
  const pdfSizeWarning = pdfSizeMB > 30 ? ` (${pdfSizeMB.toFixed(0)} MB > 30)` : ` (${pdfSizeMB.toFixed(1)} MB)`;

  const imagesDir = path.join(baseDir, "images");
  const report = JSON.parse(fs.readFileSync(path.join(baseDir, "report.json"), "utf-8"));
  const expectedImages = (report.includedIssues || []).reduce(
    (sum, issue) => sum + (Array.isArray(issue.photos) ? issue.photos.length : 0),
    0,
  );

  if (!fs.existsSync(imagesDir)) {
    return { passed: false, output: `${latest}/images/ 目录缺失` };
  }

  const imageFiles = fs.readdirSync(imagesDir).filter((f) => {
    const stat = fs.statSync(path.join(imagesDir, f));
    return stat.isFile() && stat.size > 0;
  });
  const emptyImages = fs.readdirSync(imagesDir).filter((f) => {
    const stat = fs.statSync(path.join(imagesDir, f));
    return stat.isFile() && stat.size === 0;
  });

  // Extract unique referenced filenames from all photo URLs
  const uniqueRefs = new Set();
  for (const issue of report.includedIssues || []) {
    for (const photoUrl of (Array.isArray(issue.photos) ? issue.photos : [])) {
      const match = /[^/]+$/.exec(String(photoUrl));
      if (match) uniqueRefs.add(match[0]);
    }
  }
  const uniqueCount = uniqueRefs.size;
  const dedup = expectedImages - uniqueCount;

  const stats = report.stats || {};
  const categoryKeys = ["quantifiedIssues", "unquantifiedIssues", "noWaterImpact"];
  const missingCategory = categoryKeys.find(
    (key) => typeof stats[key] !== "number" || !Number.isFinite(stats[key]),
  );
  if (missingCategory) {
    return { passed: false, output: `report.json 缺少有效统计字段 ${missingCategory}` };
  }
  const categoryTotal = categoryKeys.reduce((sum, key) => sum + stats[key], 0);
  if (categoryTotal !== (report.includedIssues || []).length) {
    return { passed: false, output: `水量状态统计合计 ${categoryTotal} 与案例数不一致` };
  }

  // Verify every unique reference exists and is non-empty
  const missing = [];
  for (const refFilename of uniqueRefs) {
    const fp = path.join(imagesDir, refFilename);
    if (!fs.existsSync(fp) || fs.statSync(fp).size === 0) missing.push(refFilename);
  }

  // Check for orphan files (in images/ but not referenced)
  const orphanFiles = imageFiles.filter((f) => !uniqueRefs.has(path.basename(f)));

  if (missing.length > 0) {
    return { passed: false, output: `缺失 ${missing.length} 个图片` };
  }
  if (orphanFiles.length > 0) {
    return { passed: false, output: `${orphanFiles.length} 个孤立图片文件` };
  }
  if (emptyImages.length > 0) {
    return { passed: false, output: `${emptyImages.length} 个空图片文件` };
  }

  return {
    passed: true,
    output: `图片 ${uniqueCount}/${expectedImages}（去重 ${dedup}），PDF${pdfSizeWarning}`,
  };
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  console.log(bold("\n═══════════════════════════════════════"));
  console.log(bold("  统一发布门禁  release:check"));
  console.log(bold("═══════════════════════════════════════\n"));

  const checks = [
    { name: "lint", handler: () => run("ESLint", "npx eslint . --max-warnings 0", lintSummary) },
    { name: "test", handler: () => run("单元测试", "npx vitest run", testSummary) },
    { name: "build", handler: () => run("生产构建", "npx next build", buildSummary) },
    { name: "e2e", handler: () => run("E2E 测试", "npx playwright test", e2eSummary) },
    { name: "archive-e2e", handler: () => run("归档 E2E", "npx playwright test --config playwright.archive.config.ts", e2eSummary) },
    { name: "customers", handler: () => run("客户主数据", "node scripts/data/update-customer-master.mjs --check", customersSummary) },
    { name: "archive", handler: checkArchive },
    { name: "public-site", handler: () => run("Vercel 归档", "node scripts/prepare-public-archive.mjs", publicArchiveSummary) },
  ];

  const results = [];

  for (const { name, handler } of checks) {
    const result = handler();
    results.push({ name, ...result });
  }

  console.log(bold("\n─── 汇总 ──────────────────────────────\n"));

  let allPassed = true;
  for (const { name, passed, output, skipped } of results) {
    const icon = skipped ? yellow("〜") : passed ? green("✓") : red("✗");
    const label = { lint: "Lint", test: "测试", build: "构建", e2e: "E2E", "archive-e2e": "归档 E2E", customers: "客户数据", archive: "归档", "public-site": "公开站" }[name] || name;
    console.log(`  ${icon} ${label.padEnd(10)} ${output}`);
    if (!passed && !skipped) allPassed = false;
  }

  // Show failure details
  const failures = results.filter((r) => !r.passed && !r.skipped);
  if (failures.length > 0) {
    console.log(bold("\n─── 失败详情 ──────────────────────────\n"));
    for (const f of failures) {
      const label = { lint: "Lint", test: "测试", build: "构建", e2e: "E2E", "archive-e2e": "归档 E2E", customers: "客户数据", archive: "归档", "public-site": "公开站" }[f.name] || f.name;
      console.log(red(`[${label}]`));
      const lines = f.output.trim().split("\n");
      const preview = lines.slice(0, 10);
      for (const line of preview) {
        console.log(dim(`  ${line.slice(0, 150)}`));
      }
      if (lines.length > 10) console.log(dim(`  ... 共 ${lines.length} 行`));
      console.log();
    }
  }

  console.log(bold(allPassed ? green("✓ 通过 — 版本可以发布") : red("✗ 未通过 — 请修复上述问题后再发布")));
  console.log(bold("────────────────────────────────────────\n"));

  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error("release:check 执行失败:", err.message);
  process.exit(1);
});
