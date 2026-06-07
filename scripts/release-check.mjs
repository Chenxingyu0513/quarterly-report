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
 *   [必选] customers   — 客户主数据唯一注册号无重复
 *   [可选] archive     — 最近一次发布归档的完整性（图片、PDF、元数据）
 */

import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// ── Utilities ──────────────────────────────────────────────────────────────

function run(label, command, options = {}) {
  const { stdio = "pipe", timeout = 300_000, cwd = ROOT } = options;
  process.stdout.write(`  ${label.padEnd(14)} `);
  try {
    const stdout = execSync(command, { cwd, stdio, timeout, encoding: "utf8" });
    const lines = stdout?.trim().split("\n") || [];
    const lastLine = lines[lines.length - 1] || "";
    process.stdout.write(lastLine.slice(0, 100).replace(/\s+/g, " ") + "\n");
    return { passed: true, output: stdout };
  } catch (err) {
    const msg = err.stderr?.trim() || err.message || "失败";
    const firstLine = msg.split("\n")[0].slice(0, 120);
    process.stdout.write(`FAIL — ${firstLine}\n`);
    return { passed: false, output: msg };
  }
}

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

// ── Check Implementations ──────────────────────────────────────────────────

function checkArchive() {
  const publishedDir = path.join(ROOT, "data", "published-reports");
  if (!fs.existsSync(publishedDir)) {
    return { passed: true, output: "（无已发布归档，跳过）", skipped: true };
  }

  const dirs = fs.readdirSync(publishedDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .sort()
    .reverse();

  if (dirs.length === 0) {
    return { passed: true, output: "（无已发布归档，跳过）", skipped: true };
  }

  const latest = dirs[0].name;
  const baseDir = path.join(publishedDir, latest);

  // Check meta.json
  if (!fs.existsSync(path.join(baseDir, "meta.json"))) {
    return { passed: false, output: `${latest}/meta.json 缺失` };
  }

  // Check report.json
  if (!fs.existsSync(path.join(baseDir, "report.json"))) {
    return { passed: false, output: `${latest}/report.json 缺失` };
  }

  // Check AI insights
  if (!fs.existsSync(path.join(baseDir, "ai-insights.json"))) {
    return { passed: false, output: `${latest}/ai-insights.json 缺失` };
  }

  // Check PDF
  const pdfPath = path.join(baseDir, "report.pdf");
  if (!fs.existsSync(pdfPath)) {
    return { passed: false, output: `${latest}/report.pdf 缺失` };
  }
  const pdfSizeMB = fs.statSync(pdfPath).size / 1024 / 1024;

  // Check images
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

  if (imageFiles.length !== expectedImages) {
    return {
      passed: false,
      output: `${latest}: 图片文件 ${imageFiles.length} 个，报告引用 ${expectedImages} 个，不一致`,
    };
  }

  if (emptyImages.length > 0) {
    return { passed: false, output: `${latest}: ${emptyImages.length} 个空图片文件` };
  }

  return {
    passed: true,
    output: `${latest}: 图片 ${imageFiles.length} 张，PDF ${pdfSizeMB.toFixed(1)} MB，元数据完整`,
  };
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  console.log(bold("\n═══════════════════════════════════════════"));
  console.log(bold("    统一发布门禁检查 release:check"));
  console.log(bold("═══════════════════════════════════════════\n"));

  const checks = [
    { name: "lint", handler: () => run("ESLint", "npx eslint . --max-warnings 0") },
    { name: "test", handler: () => run("单元测试", "npx vitest run") },
    { name: "build", handler: () => run("生产构建", "npx next build") },
    { name: "customers", handler: () => run("客户主数据", "node scripts/data/update-customer-master.mjs --check") },
    { name: "archive", handler: checkArchive },
  ];

  const results = [];

  for (const { name, handler } of checks) {
    const result = handler();
    results.push({ name, ...result });
  }

  // ── Summary ──
  console.log(bold("\n─── 汇总 ───────────────────────────────────\n"));

  let allPassed = true;
  for (const { name, passed, output, skipped } of results) {
    const icon = skipped ? yellow("〜") : passed ? green("✓") : red("✗");
    const label = { lint: "Lint", test: "测试", build: "构建", customers: "客户数据", archive: "归档完整性" }[name] || name;
    console.log(`  ${icon} ${label.padEnd(10)} ${output}`);
    if (!passed && !skipped) allPassed = false;
  }

  console.log(bold(`\n${allPassed ? green("✓ 通过 — 版本可以发布") : red("✗ 未通过 — 请修复上述问题后再发布")}`));
  console.log(bold("──────────────────────────────────────────\n"));

  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error("release:check 执行失败:", err.message);
  process.exit(1);
});
