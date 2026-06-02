/**
 * 交互式汇报准备脚本
 *
 * 用法：npm run prepare-report
 *
 * 流程：
 * 1. 读取 .env 配置，获取飞书令牌
 * 2. 读取飞书字段结构并校验（失败则立即退出，不加载客户表）
 * 3. 加载客户基础信息表
 * 4. 从飞书读取全部案例
 * 5. 让用户选择汇报期次
 * 6. 让用户逐条勾选/取消纳入汇报的案例（同一注册号多条案例独立选择）
 * 7. 生成 src/data/quality-issues.ts
 *
 * 前提：
 * - .env 中配置飞书 API
 * - data/customer-master.csv 存在（先运行 npm run sync:customers）
 * - 已安装 @inquirer/prompts
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getTenantToken, fetchFields, fetchRecords, validateFields } from "./lib/feishu-schema.mjs";
import { generateInsights, generateDraftTs } from "./lib/deepseek.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env");
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const AI_DRAFT_PATH = path.join(ROOT, "src", "data", "ai-insights-draft.ts");
const CUSTOMER_MASTER_PATH = path.join(ROOT, "data", "customer-master.csv");

// ── 共用工具函数 ─────────────────────────────────────────

function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) {
    console.error("错误：.env 文件不存在。请创建 .env 并填写飞书 API 配置。");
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

function loadCustomerMaster() {
  const map = new Map();
  if (!fs.existsSync(CUSTOMER_MASTER_PATH)) {
    console.error(`客户基础信息表不存在：${CUSTOMER_MASTER_PATH}`);
    console.error("请先运行 npm run sync:customers。");
    process.exit(1);
  }

  const content = fs.readFileSync(CUSTOMER_MASTER_PATH, "utf-8");
  const lines = content.split("\n").filter((line) => line.trim());
  if (lines.length < 2) {
    console.warn("客户基础信息表为空或仅有表头。");
    return map;
  }

  const header = parseCsvLine(lines[0]);
  const regIdx = header.indexOf("注册号");
  const nameIdx = header.indexOf("户名");
  const areaIdx = header.indexOf("客服区");
  const addrIdx = header.indexOf("装表位置");

  if (regIdx === -1) {
    console.error("客户基础信息表缺少注册号列。");
    process.exit(1);
  }

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const regNo = (cols[regIdx] || "").trim();
    if (!regNo) continue;
    map.set(regNo, {
      customerName: nameIdx >= 0 ? (cols[nameIdx] || "").trim() : "",
      area: areaIdx >= 0 ? (cols[areaIdx] || "").trim() : "",
      installationAddress: addrIdx >= 0 ? (cols[addrIdx] || "").trim() : "",
    });
  }

  console.log(`已加载客户基础信息：${map.size} 条`);
  return map;
}

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

// ── 字段映射（与 sync-feishu.mjs 保持一致）─────────────────

const FIELD_MAP = {
  "注册号": "registrationNumber",
  "抄表问题类型": "problemType",
  "是否涉及水量": "waterVolumeStatus",
  "涉及水量吨数": "waterVolume",
  "情况说明/备注": "description",
  "客服区": "area",
  "户名": "customerName",
};

const BOOL_FIELD_MAP = {
  "是否纳入本期汇报": "includedInReport",
  "是否重点案例": "isKeyCase",
  "是否典型案例": "isTypicalCase",
};

const NUM_FIELD_MAP = {
  "展示顺序": "displayOrder",
};

const TEXT_FIELD_MAP = {
  "汇报期次": "reportPeriod",
  "复核时间": "reviewDate",
  "处理状态/整改动作": "handlingStatus",
};

const PHOTO_COLUMNS = ["现场复核照片_1", "现场复核照片_2", "现场复核照片_3", "现场复核照片_4"];

const PROBLEM_TYPE_ORDER = [
  "水量异常不解码",
  "翻拍",
  "随意估数",
  "错抄/误读",
  "长期不开账",
  "有表未验",
  "合规性排查",
  "其他",
];

// ── 字段提取 ────────────────────────────────────────────

function extractFieldValue(fieldValue) {
  if (fieldValue === null || fieldValue === undefined) return "";
  if (typeof fieldValue === "string") return fieldValue;
  if (typeof fieldValue === "number") {
    if (fieldValue > 1000000000000) {
      return new Date(fieldValue + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
    }
    return String(fieldValue);
  }
  if (Array.isArray(fieldValue)) return fieldValue.join(", ");
  if (typeof fieldValue === "object" && fieldValue.text) return fieldValue.text;
  return String(fieldValue);
}

function extractBoolValue(fieldValue) {
  if (fieldValue === null || fieldValue === undefined) return false;
  if (typeof fieldValue === "boolean") return fieldValue;
  if (typeof fieldValue === "number") return fieldValue !== 0;
  if (typeof fieldValue === "string") {
    const v = fieldValue.trim().toLowerCase();
    return v === "true" || v === "yes" || v === "y" || v === "1" || v === "是" || v === "✓" || v === "✔";
  }
  return false;
}

function extractNumValue(fieldValue) {
  if (fieldValue === null || fieldValue === undefined) return 0;
  if (typeof fieldValue === "number") return fieldValue;
  if (typeof fieldValue === "string") {
    const n = Number(fieldValue);
    return isNaN(n) ? 0 : n;
  }
  return 0;
}

function extractPhotoUrl(value, defaultTableId) {
  if (!value) return "";
  const text = String(value).trim();
  if (!text) return "";

  const fallbackQs = defaultTableId ? `?tableId=${defaultTableId}` : "";

  // 从 file_tokens=XXX 参数中提取（含 extra 中的 tableId/rev）
  const fileTokensMatch = text.match(/[?&]file_tokens=([^&]+)/);
  if (fileTokensMatch?.[1]) {
    const token = decodeURIComponent(fileTokensMatch[1]);
    if (/^[A-Za-z0-9_-]+$/.test(token)) {
      const extraMatch = text.match(/[?&]extra=([^&]+)/);
      let qs = fallbackQs;
      if (extraMatch?.[1]) {
        try {
          const extra = JSON.parse(decodeURIComponent(extraMatch[1]));
          const bp = extra?.bitablePerm;
          if (bp?.tableId) {
            qs = `?tableId=${bp.tableId}${bp.rev ? `&rev=${bp.rev}` : ""}`;
          }
        } catch {}
      }
      return `/api/feishu-media/${token}${qs}`;
    }
  }

  // 从 /medias/XXX/download 路径中提取
  const mediaMatch = text.match(/\/medias\/([^/]+)\/download/);
  if (mediaMatch?.[1]) return `/api/feishu-media/${mediaMatch[1]}${fallbackQs}`;

  // 跳过普通 URL
  if (/^https?:\/\//i.test(text)) return "";

  // 裸 token
  if (/^[A-Za-z0-9_-]{5,}$/.test(text)) {
    return `/api/feishu-media/${text}${fallbackQs}`;
  }
  return "";
}

function getPhotoFromAttachment(att, defaultTableId) {
  if (!att) return "";
  if (typeof att === "string") return extractPhotoUrl(att, defaultTableId);

  if (typeof att === "object") {
    // 优先从 URL 中提取（包含 tableId/rev 等 extra 参数）
    if (att.tmp_url) {
      const result = extractPhotoUrl(att.tmp_url, defaultTableId);
      if (result) return result;
    }
    if (att.url) {
      const result = extractPhotoUrl(att.url, defaultTableId);
      if (result) return result;
    }
    // 兜底：只有 file_token，附加默认 tableId
    if (att.file_token) {
      const qs = defaultTableId ? `?tableId=${defaultTableId}` : "";
      return `/api/feishu-media/${encodeURIComponent(att.file_token)}${qs}`;
    }
  }

  return "";
}

// ── 记录转换（不做 includedInReport 过滤，保留 sourceKey）───

function transformAllRecords(records, customerMaster, defaultTableId) {
  const issues = records.map((record, idx) => {
    const fields = record.fields || {};
    const sourceKey = record.record_id || `row_${idx + 1}`;
    const issue = { id: idx + 1, sourceKey };

    for (const [zhKey, enKey] of Object.entries(FIELD_MAP)) {
      const value = extractFieldValue(fields[zhKey]);
      issue[enKey] = enKey === "waterVolume" ? (value ? Number(value) : null) : (value || "");
    }

    const regNo = issue.registrationNumber;
    if (regNo && customerMaster.has(regNo)) {
      const master = customerMaster.get(regNo);
      if (!issue.area && master.area) issue.area = master.area;
      if (!issue.customerName && master.customerName) issue.customerName = master.customerName;
      if (master.installationAddress) issue.installationAddress = master.installationAddress;
    }

    for (const [zhKey, enKey] of Object.entries(BOOL_FIELD_MAP)) {
      issue[enKey] = extractBoolValue(fields[zhKey]);
    }
    for (const [zhKey, enKey] of Object.entries(NUM_FIELD_MAP)) {
      issue[enKey] = extractNumValue(fields[zhKey]);
    }
    for (const [zhKey, enKey] of Object.entries(TEXT_FIELD_MAP)) {
      issue[enKey] = extractFieldValue(fields[zhKey]) || "";
    }

    const photos = [];
    for (const col of PHOTO_COLUMNS) {
      const val = fields[col];
      if (!val) continue;
      if (Array.isArray(val)) {
        for (const att of val) { const url = getPhotoFromAttachment(att, defaultTableId); if (url) photos.push(url); }
      } else {
        const url = getPhotoFromAttachment(val, defaultTableId); if (url) photos.push(url);
      }
    }
    issue.photos = photos;
    issue.installationAddress = issue.installationAddress || "";

    return issue;
  });

  return issues.filter((issue) => {
    const hasContent = issue.registrationNumber || issue.customerName || issue.problemType;
    return hasContent;
  });
}

// ── 排序与生成 ──────────────────────────────────────────

function sortIssues(issues) {
  const getIdx = (pt) => {
    const i = PROBLEM_TYPE_ORDER.indexOf(pt);
    return i >= 0 ? i : PROBLEM_TYPE_ORDER.length;
  };

  issues.sort((a, b) => {
    const ao = a.displayOrder > 0;
    const bo = b.displayOrder > 0;
    if (ao && bo) return a.displayOrder - b.displayOrder;
    if (ao) return -1;
    if (bo) return 1;

    if (a.isKeyCase && !b.isKeyCase) return -1;
    if (!a.isKeyCase && b.isKeyCase) return 1;

    if (a.isKeyCase && b.isKeyCase) {
      return (b.waterVolume || 0) - (a.waterVolume || 0);
    }

    const at = getIdx(a.problemType);
    const bt = getIdx(b.problemType);
    if (at !== bt) return at - bt;

    if (a.reviewDate && b.reviewDate) return String(b.reviewDate).localeCompare(String(a.reviewDate));
    if (a.reviewDate) return -1;
    if (b.reviewDate) return 1;

    return (b.waterVolume || 0) - (a.waterVolume || 0);
  });

  return issues.map((issue, i) => ({ ...issue, id: i + 1 }));
}

function generateTypeScript(issues) {
  const lines = [];
  lines.push("export interface QualityIssue {");
  lines.push("  id: number;");
  lines.push("  area: string;");
  lines.push('  registrationNumber: string;');
  lines.push("  customerName: string;");
  lines.push("  problemType: string;");
  lines.push("  waterVolumeStatus: string;");
  lines.push("  waterVolume: number | null;");
  lines.push("  description: string;");
  lines.push("  photos: string[];");
  lines.push("  includedInReport: boolean;");
  lines.push("  reportPeriod: string;");
  lines.push("  isKeyCase: boolean;");
  lines.push("  isTypicalCase: boolean;");
  lines.push("  displayOrder: number;");
  lines.push("  reportChapter: string;");
  lines.push("  reviewDate: string;");
  lines.push("  handlingStatus: string;");
  lines.push("  installationAddress: string;");
  lines.push("}");
  lines.push("");
  lines.push("export const qualityIssues: QualityIssue[] = [");

  for (const issue of issues) {
    const esc = (s) => (s || "").replace(/"/g, '\\"');
    const vol = issue.waterVolume !== null ? issue.waterVolume : "null";
    const photos = JSON.stringify(issue.photos || []);
    lines.push(
      `  { id: ${issue.id}, area: "${esc(issue.area)}", registrationNumber: "${esc(issue.registrationNumber)}", customerName: "${esc(issue.customerName)}", problemType: "${esc(issue.problemType)}", waterVolumeStatus: "${esc(issue.waterVolumeStatus)}", waterVolume: ${vol}, description: "${esc(issue.description)}", photos: ${photos}, includedInReport: ${!!issue.includedInReport}, reportPeriod: "${esc(issue.reportPeriod)}", isKeyCase: ${!!issue.isKeyCase}, isTypicalCase: ${!!issue.isTypicalCase}, displayOrder: ${issue.displayOrder || 0}, reportChapter: "${esc(issue.reportChapter)}", reviewDate: "${esc(issue.reviewDate)}", handlingStatus: "${esc(issue.handlingStatus)}", installationAddress: "${esc(issue.installationAddress)}" },`
    );
  }

  lines.push("];");
  lines.push("");
  lines.push("export const stats = {");
  lines.push("  totalIssues: qualityIssues.length,");
  lines.push("  totalWaterVolume: qualityIssues.reduce((sum, issue) => sum + (issue.waterVolume || 0), 0),");
  lines.push('  quantifiedIssues: qualityIssues.filter((issue) => issue.waterVolumeStatus.includes("已量化")).length,');
  lines.push('  unquantifiedIssues: qualityIssues.filter((issue) => issue.waterVolumeStatus.includes("暂无法量化")).length,');
  lines.push('  noWaterImpact: qualityIssues.filter((issue) => issue.waterVolumeStatus.includes("不涉及")).length,');
  lines.push("};");
  lines.push("");
  lines.push("export const problemTypeStats = Object.values(");
  lines.push("  qualityIssues.reduce<Record<string, { name: string; count: number; percentage: number }>>((acc, issue) => {");
  lines.push('    acc[issue.problemType] ||= { name: issue.problemType, count: 0, percentage: 0 };');
  lines.push("    acc[issue.problemType].count += 1;");
  lines.push("    return acc;");
  lines.push("  }, {}),");
  lines.push(").map((item) => ({");
  lines.push("  ...item,");
  lines.push("  percentage: Math.round((item.count / qualityIssues.length) * 100),");
  lines.push("}));");

  return lines.join("\n") + "\n";
}

// ── 交互式选择 ──────────────────────────────────────────

function buildCaseLabel(issue) {
  const vol = issue.waterVolume !== null ? `${issue.waterVolume}t` : "-";
  const addr = issue.installationAddress || "无装表位置";
  return `${issue.registrationNumber} | ${issue.customerName || "无户名"} | ${issue.area || "无客服区"} | ${addr} | ${issue.problemType} | ${vol} | ${issue.reviewDate || "-"}`;
}

async function promptSelectPeriod(periods) {
  const { select } = await import("@inquirer/prompts");
  return select({
    message: "选择汇报期次：",
    choices: periods.map((p) => ({ name: p, value: p })),
  });
}

async function promptSelectCases(cases, label) {
  if (cases.length === 0) return [];
  const { checkbox } = await import("@inquirer/prompts");
  return checkbox({
    message: `${label}（空格切换，回车确认）：`,
    choices: cases.map((c) => ({
      name: buildCaseLabel(c),
      value: c.sourceKey,
      checked: c.includedInReport,
    })),
  });
}

// ── 主流程 ──────────────────────────────────────────────

async function main() {
  // 1. 读取 .env
  const env = loadEnv();
  const { FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_APP_TOKEN, FEISHU_TABLE_ID } = env;

  if (!FEISHU_APP_ID || !FEISHU_APP_SECRET || !FEISHU_APP_TOKEN || !FEISHU_TABLE_ID) {
    console.error("错误：.env 中缺少飞书配置。需要：FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_APP_TOKEN, FEISHU_TABLE_ID");
    process.exit(1);
  }

  // 检查 @inquirer/prompts
  try {
    await import("@inquirer/prompts");
  } catch {
    console.error("错误：未安装 @inquirer/prompts。请运行：npm install @inquirer/prompts");
    process.exit(1);
  }

  // 2. 获取飞书令牌 → 读取字段结构 → 校验
  console.log("正在获取飞书访问令牌...");
  const token = await getTenantToken(FEISHU_APP_ID, FEISHU_APP_SECRET);

  console.log("正在读取表格字段结构...");
  const fieldNames = await fetchFields(token, FEISHU_APP_TOKEN, FEISHU_TABLE_ID);
  console.log(`表格共有 ${fieldNames.length} 个字段`);

  if (!validateFields(fieldNames, "prepare")) {
    console.error("校验中止：缺少必填字段。请在飞书多维表格中补齐后重试。");
    process.exit(1);
  }

  // 3. 字段校验通过，加载客户基础信息
  const customerMaster = loadCustomerMaster();

  // 4. 从飞书读取全部记录
  console.log("正在读取多维表格数据...");
  const records = await fetchRecords(token, FEISHU_APP_TOKEN, FEISHU_TABLE_ID);
  console.log(`读取到 ${records.length} 条记录`);

  // 转换全部记录
  const allIssues = transformAllRecords(records, customerMaster, FEISHU_TABLE_ID);
  console.log(`有效记录：${allIssues.length} 条`);

  // 提取所有汇报期次
  const periods = [...new Set(allIssues.map((i) => i.reportPeriod).filter(Boolean))].sort();

  if (periods.length === 0) {
    console.error("错误：飞书表格中没有找到任何「汇报期次」数据。请先在飞书中为案例填写汇报期次（如 2026Q1）。");
    process.exit(1);
  }

  // 5. 选择汇报期次
  console.log("");
  const selectedPeriod = await promptSelectPeriod(periods);
  console.log(`\n已选择汇报期次：${selectedPeriod}\n`);

  // 按期次过滤
  const periodIssues = allIssues.filter((i) => i.reportPeriod === selectedPeriod);
  if (periodIssues.length === 0) {
    console.error(`错误：期次「${selectedPeriod}」下没有案例。`);
    process.exit(1);
  }

  // 检查同注册号多条案例
  const regCountMap = new Map();
  for (const issue of periodIssues) {
    const reg = issue.registrationNumber;
    regCountMap.set(reg, (regCountMap.get(reg) || 0) + 1);
  }
  const duplicateRegs = [...regCountMap.entries()].filter(([, count]) => count > 1);

  // 分组
  const keyCases = periodIssues.filter((i) => i.isKeyCase);
  const typicalCases = periodIssues.filter((i) => i.isTypicalCase);
  const unclassified = periodIssues.filter((i) => !i.isKeyCase && !i.isTypicalCase);

  // 6. 交互式勾选（使用 sourceKey 而非 registrationNumber）
  const selectedSourceKeys = new Set();

  if (keyCases.length > 0) {
    const chosen = await promptSelectCases(keyCases, `重点案例（${keyCases.length} 条）`);
    chosen.forEach((k) => selectedSourceKeys.add(k));
  }

  if (typicalCases.length > 0) {
    const chosen = await promptSelectCases(typicalCases, `典型案例（${typicalCases.length} 条）`);
    chosen.forEach((k) => selectedSourceKeys.add(k));
  }

  if (unclassified.length > 0) {
    console.log(`\n提示：有 ${unclassified.length} 条案例未标记为重点/典型案例，不会进入汇报章节。`);
    const { confirm } = await import("@inquirer/prompts");
    const showUnclassified = await confirm({ message: "是否查看并勾选这些未分类案例？", default: false });
    if (showUnclassified) {
      const chosen = await promptSelectCases(unclassified, `未分类案例（${unclassified.length} 条）`);
      chosen.forEach((k) => selectedSourceKeys.add(k));
    }
  }

  if (selectedSourceKeys.size === 0) {
    console.error("错误：未选择任何案例。");
    process.exit(1);
  }

  // 构建最终案例列表（按 sourceKey 过滤）
  const selectedIssues = periodIssues
    .filter((i) => selectedSourceKeys.has(i.sourceKey))
    .map((i) => ({
      ...i,
      includedInReport: true,
      reportPeriod: selectedPeriod,
      reportChapter: i.isKeyCase ? "重点案例复盘" : i.isTypicalCase ? "典型案例复盘" : "",
    }));

  // 排序
  const sorted = sortIssues(selectedIssues);

  // 7. 生成 TypeScript
  const tsContent = generateTypeScript(sorted);
  fs.writeFileSync(OUTPUT_PATH, tsContent, "utf-8");
  console.log(`\nGenerated: ${OUTPUT_PATH}`);

  // 7b. 生成汇报元数据
  const META_PATH = path.join(ROOT, "src", "data", "report-meta.ts");
  const metaTs = `// This file is auto-generated by prepare-report. Do not edit manually.

export const reportMeta = {
  reportPeriod: "${selectedPeriod.replace(/"/g, '\\"')}",
  reportDepartment: "质控部门",
  generatedAt: "${new Date().toISOString()}",
};
`;
  fs.writeFileSync(META_PATH, metaTs, "utf-8");
  console.log(`Generated: ${META_PATH}`);

  // 8. 调用 DeepSeek API 生成 AI 初稿（可选）
  const deepseekKey = env.DEEPSEEK_API_KEY;
  if (deepseekKey) {
    const { select } = await import("@inquirer/prompts");

    const aiAction = await select({
      message: "AI 内容生成：",
      choices: [
        { name: "生成 AI 初稿 — 写入 draft 文件，稍后在 /ai-review 确认", value: "generate" },
        { name: "跳过 AI — 不生成初稿", value: "skip" },
        { name: "保留已有正式内容 — 不做任何修改", value: "keep" },
      ],
    });

    if (aiAction === "generate") {
      try {
        console.log("\n正在调用 DeepSeek API 生成 AI 初稿...");
        const insights = await generateInsights(deepseekKey, sorted);
        const draftTs = generateDraftTs(insights, selectedPeriod);
        fs.writeFileSync(AI_DRAFT_PATH, draftTs, "utf-8");
        console.log(`Generated draft: ${AI_DRAFT_PATH}`);
        console.log(`  共性问题归纳: ${insights.rootCauses.length} 条`);
        console.log(`  改进建议: ${insights.improvements.length} 条`);
        console.log("\n初稿已写入 draft 文件。请打开 /ai-review 页面确认或编辑后，再写入正式数据。");
      } catch (err) {
        console.warn(`\nDeepSeek API 调用失败（非致命）: ${err.message}`);
        console.warn("跳过 AI 初稿生成。正式内容不受影响。");
      }
    } else if (aiAction === "skip") {
      console.log("已跳过 AI 内容生成。");
    } else {
      console.log("保留已有正式内容，不做修改。");
    }
  } else {
    console.log("\n未配置 DEEPSEEK_API_KEY，跳过 AI 分析生成。");
    console.log("在 .env 中添加 DEEPSEEK_API_KEY 可启用 AI 分析。");
  }

  // ── 摘要 ──────────────────────────────────────────────
  const keyCount = sorted.filter((i) => i.isKeyCase).length;
  const typicalCount = sorted.filter((i) => i.isTypicalCase).length;
  const noPhoto = sorted.filter((i) => i.photos.length === 0);
  const unmatched = sorted.filter((i) => !i.area || !i.customerName);
  const missingAddr = sorted.filter((i) => !i.installationAddress);

  console.log("");
  console.log("=== 汇报准备摘要 ===");
  console.log(`汇报期次：${selectedPeriod}`);
  console.log(`当前期次飞书记录总数：${periodIssues.length}`);
  console.log(`最终纳入汇报案例数：${sorted.length}`);
  console.log(`重点案例数：${keyCount}`);
  console.log(`典型案例数：${typicalCount}`);
  console.log(`未分类案例数（已勾选）：${sorted.filter((i) => !i.isKeyCase && !i.isTypicalCase).length}`);

  if (duplicateRegs.length > 0) {
    console.log(`\n注意：以下 ${duplicateRegs.length} 个注册号在本期次有多条案例（${duplicateRegs.map(([r, c]) => `${r}×${c}`).join("、")}），已按飞书记录逐条独立选择。`);
  }

  console.log(`\n缺照片案例数：${noPhoto.length}`);
  if (noPhoto.length > 0) {
    for (const c of noPhoto) console.log(`  - ${c.registrationNumber} ${c.customerName}`);
  }
  console.log(`未匹配注册号数量：${unmatched.length}`);
  if (unmatched.length > 0) {
    for (const c of unmatched) console.log(`  - ${c.registrationNumber}`);
  }
  console.log(`缺装表位置数量：${missingAddr.length}`);

  const emptyHandlingStatus = sorted.filter((i) => !i.handlingStatus);
  if (emptyHandlingStatus.length > 0) {
    console.warn(`\n警告：以下 ${emptyHandlingStatus.length} 条案例的“处理状态/整改动作”字段为空（正式汇报前建议补齐）：`);
    for (const c of emptyHandlingStatus) console.warn(`  - ${c.registrationNumber} ${c.customerName} | ${c.problemType}`);
  }
}

main().catch((err) => {
  console.error("准备失败:", err.message);
  process.exit(1);
});
