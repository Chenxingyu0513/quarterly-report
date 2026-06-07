/**
 * 从飞书多维表格同步案例数据
 *
 * 用法：node scripts/sync-feishu.mjs
 *
 * 前提：
 * 1. 在飞书开放平台创建应用，获取 App ID 和 App Secret
 * 2. 创建多维表格，记录 app_token 和 table_id
 * 3. 在项目根目录创建 .env 文件，填写以下配置：
 *
 *    FEISHU_APP_ID=your_app_id
 *    FEISHU_APP_SECRET=your_app_secret
 *    FEISHU_APP_TOKEN=your_bitable_app_token
 *    FEISHU_TABLE_ID=your_table_id
 *
 * 飞书多维表格字段映射（表格列名必须匹配）：
 * - 注册号（必填）
 * - 抄表问题类型（必填）
 * - 是否涉及水量（必填）
 * - 情况说明/备注（必填）
 * - 处理状态/整改动作（必填）
 * - 现场复核照片_1 ~ _4（附件，按需上传）
 * - 客服区（可选，如未填写则通过本地客户基础信息表自动补全）
 * - 户名（可选，如未填写则通过本地客户基础信息表自动补全）
 * - 涉及水量吨数（可选）
 * - 是否纳入本期汇报（复选框，true 才进入汇报）
 * - 汇报期次（文本，如 2026Q1）
 * - 是否重点案例（复选框）
 * - 是否典型案例（复选框）
 * - 展示顺序（数字，可选，为空时自动排序）
 * - 复核时间（文本，用于典型案例排序）
 *
 * 客户基础信息表：
 * - 放置于 data/customer-master.csv（参考 data/customer-master.example.csv）
 * - CSV 字段：注册号、户名、客服区
 * - 同步时根据注册号自动匹配补全客服区和户名
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getTenantToken, fetchFields, fetchRecords, validateFields } from "./lib/feishu-schema.mjs";
import { syncToPostgres, verifySyncConsistency } from "./lib/sync-to-postgres.mjs";
import { closePrisma } from "./lib/prisma-client.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const ENV_PATH = path.join(ROOT, ".env");
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const CUSTOMER_MASTER_PATH = path.join(ROOT, "data", "customer-master.csv");

// 加载 .env
function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) {
    console.error("错误：.env 文件不存在。请创建 .env 并填写飞书 API 配置。");
    console.error("参考：scripts/sync-feishu.mjs 顶部注释。");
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

// 读取本地客户基础信息表（CSV），建立注册号 → {户名, 客服区} 的 Map
function loadCustomerMaster() {
  const map = new Map();
  if (!fs.existsSync(CUSTOMER_MASTER_PATH)) {
    console.warn(`客户基础信息表不存在：${CUSTOMER_MASTER_PATH}。将使用飞书字段（如有）。`);
    return map;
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
    console.warn("客户基础信息表缺少注册号列。");
    return map;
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

function extractFieldValue(fieldValue) {
  if (fieldValue === null || fieldValue === undefined) return "";
  if (typeof fieldValue === "string") return fieldValue;
  if (typeof fieldValue === "number") {
    if (fieldValue > 1000000000000) {
      return new Date(fieldValue + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
    }
    return String(fieldValue);
  }
  // 飞书多选/单选字段
  if (Array.isArray(fieldValue)) return fieldValue.join(", ");
  // 飞书文本字段（富文本）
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

/**
 * 从飞书附件对象中提取 mediaId 并生成本地代理 URL
 * 飞书附件字段可能返回的结果：
 *   { file_token, url, tmp_url, name, type, ... }
 *   或直接是字符串 URL
 */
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
      // 尝试从 extra 参数中提取 tableId 和 rev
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

function transformRecords(records, customerMaster, defaultTableId) {
  const issues = records.map((record) => {
    const fields = record.fields || {};
    const issue = { id: 0, feishuRecordId: record.record_id || "" };

    for (const [zhKey, enKey] of Object.entries(FIELD_MAP)) {
      const value = extractFieldValue(fields[zhKey]);
      if (enKey === "waterVolume") {
        issue[enKey] = value ? Number(value) : null;
      } else {
        issue[enKey] = value || "";
      }
    }

    // 用客户基础信息表补全客服区、户名、装表位置
    const regNo = issue.registrationNumber;
    if (regNo && customerMaster.has(regNo)) {
      const master = customerMaster.get(regNo);
      if (!issue.area && master.area) issue.area = master.area;
      if (!issue.customerName && master.customerName) issue.customerName = master.customerName;
      if (master.installationAddress) issue.installationAddress = master.installationAddress;
    }

    // 布尔字段
    for (const [zhKey, enKey] of Object.entries(BOOL_FIELD_MAP)) {
      issue[enKey] = extractBoolValue(fields[zhKey]);
    }

    // 数字字段
    for (const [zhKey, enKey] of Object.entries(NUM_FIELD_MAP)) {
      issue[enKey] = extractNumValue(fields[zhKey]);
    }

    // 文本字段
    for (const [zhKey, enKey] of Object.entries(TEXT_FIELD_MAP)) {
      issue[enKey] = extractFieldValue(fields[zhKey]) || "";
    }

    // 提取照片
    const photos = [];
    for (const col of PHOTO_COLUMNS) {
      const val = fields[col];
      if (!val) continue;

      if (Array.isArray(val)) {
        for (const att of val) {
          const url = getPhotoFromAttachment(att, defaultTableId);
          if (url) photos.push(url);
        }
      } else {
        const url = getPhotoFromAttachment(val, defaultTableId);
        if (url) photos.push(url);
      }
    }
    issue.photos = photos;
    issue.installationAddress = issue.installationAddress || "";

    return issue;
  });

  // 过滤空白记录：至少要有表号、户名或问题类型之一
  const filtered = issues.filter((issue) => {
    const hasContent = issue.registrationNumber || issue.customerName || issue.problemType;
    if (!hasContent) {
      console.warn(`跳过空白记录: id=${issue.id}, 无表号/户名/问题类型`);
      return false;
    }
    return true;
  });

  // 只保留"是否纳入本期汇报"为 true 的案例
  const included = filtered.filter((issue) => issue.includedInReport);
  const excludedCount = filtered.length - included.length;
  if (excludedCount > 0) {
    console.log(`排除 ${excludedCount} 条未勾选"是否纳入本期汇报"的案例`);
  }

  // 自动推导汇报章节
  for (const issue of included) {
    if (issue.isKeyCase) {
      issue.reportChapter = "重点案例复盘";
    } else if (issue.isTypicalCase) {
      issue.reportChapter = "典型案例复盘";
    } else {
      issue.reportChapter = "";
    }
  }

  // 排序逻辑：
  // 重点案例：displayOrder > 0 优先，否则按水量降序
  // 典型案例：displayOrder > 0 优先，否则按问题类型分组（固定顺序），同类型内按复核时间倒序、水量降序
  const getProblemTypeIndex = (pt) => {
    const idx = PROBLEM_TYPE_ORDER.indexOf(pt);
    return idx >= 0 ? idx : PROBLEM_TYPE_ORDER.length;
  };

  included.sort((a, b) => {
    const aHasOrder = a.displayOrder > 0;
    const bHasOrder = b.displayOrder > 0;

    if (aHasOrder && bHasOrder) return a.displayOrder - b.displayOrder;
    if (aHasOrder) return -1;
    if (bHasOrder) return 1;

    // 章节分组：重点案例在前
    if (a.isKeyCase && !b.isKeyCase) return -1;
    if (!a.isKeyCase && b.isKeyCase) return 1;

    // 重点案例内部：按水量降序
    if (a.isKeyCase && b.isKeyCase) {
      return (b.waterVolume || 0) - (a.waterVolume || 0);
    }

    // 典型案例内部：先按问题类型分组
    const aTypeIdx = getProblemTypeIndex(a.problemType);
    const bTypeIdx = getProblemTypeIndex(b.problemType);
    if (aTypeIdx !== bTypeIdx) return aTypeIdx - bTypeIdx;

    // 同问题类型内：按复核时间倒序，无时间按水量降序
    if (a.reviewDate && b.reviewDate) {
      return String(b.reviewDate).localeCompare(String(a.reviewDate));
    }
    if (a.reviewDate) return -1;
    if (b.reviewDate) return 1;

    return (b.waterVolume || 0) - (a.waterVolume || 0);
  });

  return included.map((issue, index) => ({ ...issue, id: index + 1 }));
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
    const desc = issue.description.replace(/"/g, '\\"');
    const ws = issue.waterVolumeStatus.replace(/"/g, '\\"');
    const pt = issue.problemType.replace(/"/g, '\\"');
    const cn = issue.customerName.replace(/"/g, '\\"');
    const area = issue.area.replace(/"/g, '\\"');
    const rp = (issue.reportPeriod || "").replace(/"/g, '\\"');
    const rc = (issue.reportChapter || "").replace(/"/g, '\\"');
    const rd = (issue.reviewDate || "").replace(/"/g, '\\"');
    const hs = (issue.handlingStatus || "").replace(/"/g, '\\"');
    const ia = (issue.installationAddress || "").replace(/"/g, '\\"');
    const vol = issue.waterVolume !== null ? issue.waterVolume : "null";
    const photos = JSON.stringify(issue.photos || []);
    lines.push(
      `  { id: ${issue.id}, area: "${area}", registrationNumber: "${issue.registrationNumber}", customerName: "${cn}", problemType: "${pt}", waterVolumeStatus: "${ws}", waterVolume: ${vol}, description: "${desc}", photos: ${photos}, includedInReport: ${!!issue.includedInReport}, reportPeriod: "${rp}", isKeyCase: ${!!issue.isKeyCase}, isTypicalCase: ${!!issue.isTypicalCase}, displayOrder: ${issue.displayOrder || 0}, reportChapter: "${rc}", reviewDate: "${rd}", handlingStatus: "${hs}", installationAddress: "${ia}" },`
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

async function main() {
  const env = loadEnv();
  const { FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_APP_TOKEN, FEISHU_TABLE_ID } = env;

  if (!FEISHU_APP_ID || !FEISHU_APP_SECRET || !FEISHU_APP_TOKEN || !FEISHU_TABLE_ID) {
    console.error("错误：.env 中缺少必要配置。需要：FEISHU_APP_ID, FEISHU_APP_SECRET, FEISHU_APP_TOKEN, FEISHU_TABLE_ID");
    process.exit(1);
  }

  console.log("正在获取飞书访问令牌...");
  const token = await getTenantToken(FEISHU_APP_ID, FEISHU_APP_SECRET);

  // 读取字段 schema 并校验
  console.log("正在读取表格字段结构...");
  const fieldNames = await fetchFields(token, FEISHU_APP_TOKEN, FEISHU_TABLE_ID);
  console.log(`表格共有 ${fieldNames.length} 个字段`);

  const fieldsValid = validateFields(fieldNames, "sync");
  if (!fieldsValid) {
    console.error("同步中止：缺少必填字段。请在飞书多维表格中补齐后重试。");
    process.exit(1);
  }

  // 读取本地客户基础信息
  const customerMaster = loadCustomerMaster();

  console.log("正在读取多维表格数据...");
  const records = await fetchRecords(token, FEISHU_APP_TOKEN, FEISHU_TABLE_ID);
  console.log(`读取到 ${records.length} 条记录`);

  const issues = transformRecords(records, customerMaster, FEISHU_TABLE_ID);

  // 检查未匹配注册号
  const unmatched = issues.filter((i) => i.includedInReport && (!i.area || !i.customerName));
  const unmatchedNonIncluded = issues.filter((i) => !i.includedInReport && (!i.area || !i.customerName));
  if (unmatched.length > 0) {
    console.error(`错误：以下 ${unmatched.length} 条纳入汇报的案例无法匹配到客服区/户名：`);
    for (const c of unmatched) {
      console.error(`  - ${c.registrationNumber} | ${c.problemType} | 已纳入汇报`);
    }
    console.error("请检查 data/customer-master.csv 是否包含上述注册号，或在飞书表格中手动填写客服区和户名。");
    process.exit(1);
  }
  if (unmatchedNonIncluded.length > 0) {
    console.warn(`警告：以下 ${unmatchedNonIncluded.length} 条未纳入汇报的案例未匹配到客服区/户名（不影响本次同步）：`);
    for (const c of unmatchedNonIncluded) {
      console.warn(`  - ${c.registrationNumber} | ${c.problemType} | 未纳入汇报`);
    }
  }

  // 检查装表位置缺失（仅 warning，不阻断）
  const missingAddr = issues.filter((i) => i.includedInReport && !i.installationAddress);
  if (missingAddr.length > 0) {
    console.warn(`警告：以下 ${missingAddr.length} 条纳入汇报的案例缺少装表位置（不影响同步）：`);
    for (const c of missingAddr) {
      console.warn(`  - ${c.registrationNumber} ${c.customerName} | ${c.area}`);
    }
  }

  // 检查处理状态字段是否为空（字段已在 schema 校验中确认存在，此处检查记录值）
  const emptyHandlingStatus = issues.filter((i) => !i.handlingStatus);
  if (emptyHandlingStatus.length > 0) {
    console.warn(`警告：以下 ${emptyHandlingStatus.length} 条案例的"处理状态/整改动作"字段为空（正式汇报前建议补齐）：`);
    for (const c of emptyHandlingStatus) {
      console.warn(`  - ${c.registrationNumber} ${c.customerName} | ${c.problemType}`);
    }
  }

  const tsContent = generateTypeScript(issues);

  fs.writeFileSync(OUTPUT_PATH, tsContent, "utf-8");
  console.log(`已生成: ${OUTPUT_PATH}`);

  // ─── Runtime JSON 双写 ─────────────────────────────────────
  const RUNTIME_DIR = path.join(ROOT, "data", "runtime");
  if (!fs.existsSync(RUNTIME_DIR)) fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  fs.writeFileSync(path.join(RUNTIME_DIR, "quality-issues.json"), JSON.stringify(issues, null, 2), "utf-8");
  fs.writeFileSync(path.join(RUNTIME_DIR, "report-meta.json"), JSON.stringify({
    reportPeriod: issues[0]?.reportPeriod || "",
    reportDepartment: "质控部门",
    generatedAt: new Date().toISOString(),
    caseCount: issues.length,
  }, null, 2), "utf-8");
  console.log(`已生成运行时数据: ${RUNTIME_DIR}/quality-issues.json, report-meta.json`);

  // ─── Postgres 双写 ──────────────────────────────────────────
  // 解析期次信息：从飞书数据中提取年份和季度
  const reportPeriodStr = issues[0]?.reportPeriod || "2026年第一季度";
  const yearMatch = reportPeriodStr.match(/(\d{4})/);
  const quarterMatch = reportPeriodStr.match(/第([一二三四])季度/);
  const year = yearMatch ? parseInt(yearMatch[1]) : new Date().getFullYear();
  const quarterMap = { "一": 1, "二": 2, "三": 3, "四": 4 };
  const quarter = quarterMatch ? quarterMap[quarterMatch[1]] : Math.ceil((new Date().getMonth() + 1) / 3);
  const period = `${year}-q${quarter}`;
  const periodTitle = `${year}年第${["一", "二", "三", "四"][quarter - 1]}季度汇报`;

  let pgStats = null;
  let pgVerify = null;

  try {
    console.log("\n正在同步到 Postgres...");
    pgStats = await syncToPostgres({
      records,
      issues,
      period,
      periodTitle,
      year,
      quarter,
    });

    if (pgStats.errors.length === 0) {
      console.log(`Postgres 同步成功：新增 ${pgStats.casesCreated}，更新 ${pgStats.casesUpdated}，图片 ${pgStats.photosCreated}`);
    } else {
      console.warn(`Postgres 同步部分成功：${pgStats.errors.length} 个错误`);
      for (const err of pgStats.errors) {
        console.warn(`  - ${err}`);
      }
    }

    // 验证一致性
    const totalPhotos = issues.reduce((sum, i) => sum + i.photos.length, 0);
    pgVerify = await verifySyncConsistency({
      period,
      tsCaseCount: issues.length,
      tsPhotoCount: totalPhotos,
    });

    console.log("\n=== Postgres 一致性验证 ===");
    for (const check of pgVerify.checks) {
      const icon = check.passed ? "✓" : "✗";
      console.log(`  ${icon} ${check.name}: ${check.detail}`);
    }
    if (pgVerify.passed) {
      console.log("一致性验证全部通过");
    } else {
      console.warn("一致性验证有未通过项，请检查");
    }
  } catch (err) {
    console.error(`Postgres 同步失败（不影响 TS 文件已生成）: ${err.message}`);
  } finally {
    await closePrisma();
  }

  // 同步结果摘要
  const keyCases = issues.filter((i) => i.isKeyCase);
  const typicalCases = issues.filter((i) => i.isTypicalCase);
  const totalPhotos = issues.reduce((sum, i) => sum + i.photos.length, 0);
  const noPhotoCases = issues.filter((i) => i.photos.length === 0);
  const syncTime = new Date().toISOString();

  console.log("");
  console.log("=== 同步结果摘要 ===");
  console.log(`期次：${period} (${periodTitle})`);
  console.log(`总案例数：${issues.length}`);
  console.log(`重点案例数：${keyCases.length}`);
  console.log(`典型案例数：${typicalCases.length}`);
  console.log(`照片总数：${totalPhotos}`);
  console.log(`缺照片案例数：${noPhotoCases.length}`);
  if (noPhotoCases.length > 0) {
    for (const c of noPhotoCases) {
      console.log(`  - ${c.registrationNumber} ${c.customerName}`);
    }
  }
  console.log(`最新同步时间：${syncTime}`);

  if (pgStats) {
    console.log("");
    console.log("=== Postgres 同步结果 ===");
    console.log(`新增案例：${pgStats.casesCreated}`);
    console.log(`更新案例：${pgStats.casesUpdated}`);
    console.log(`新增图片：${pgStats.photosCreated}`);
    console.log(`新增选择状态：${pgStats.selectionStatesCreated}`);
    console.log(`更新选择状态：${pgStats.selectionStatesUpdated}`);
    console.log(`同步批次 ID：${pgStats.syncRecordId || "无"}`);
    console.log(`错误数：${pgStats.errors.length}`);
  }
}

main().catch((err) => {
  console.error("同步失败:", err.message);
  process.exit(1);
});
