import fs from "fs";
import path from "path";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const REPORT_META_PATH = path.join(ROOT, "src", "data", "report-meta.ts");
const CUSTOMER_MASTER_PATH = path.join(ROOT, "data", "customer-master.csv");
const AI_INSIGHTS_PATH = path.join(ROOT, "src", "data", "ai-insights.ts");
const AI_DRAFT_PATH = path.join(ROOT, "src", "data", "ai-insights-draft.ts");
const RUNTIME_DIR = path.join(ROOT, "data", "runtime");
const RUNTIME_QUALITY_PATH = path.join(RUNTIME_DIR, "quality-issues.json");
const RUNTIME_META_PATH = path.join(RUNTIME_DIR, "report-meta.json");
const RUNTIME_AI_PATH = path.join(RUNTIME_DIR, "ai-insights.json");
const RUNTIME_AI_DRAFT_PATH = path.join(RUNTIME_DIR, "ai-insights-draft.json");

// ── Data Status ──────────────────────────────────────────

export interface DataStatus {
  hasQualityIssues: boolean;
  hasReportMeta: boolean;
  hasAiInsights: boolean;
  hasAiDraft: boolean;
  hasCustomerMaster: boolean;
  qualityIssuesUpdatedAt?: string;
  reportPeriod?: string;
  generatedAt?: string;
  caseCount?: number;
}

export function getDataStatus(): DataStatus {
  const hasRuntimeQuality = fs.existsSync(RUNTIME_QUALITY_PATH);
  const hasRuntimeMeta = fs.existsSync(RUNTIME_META_PATH);
  const hasRuntimeAi = fs.existsSync(RUNTIME_AI_PATH);
  const hasRuntimeAiDraft = fs.existsSync(RUNTIME_AI_DRAFT_PATH);

  const status: DataStatus = {
    hasQualityIssues: hasRuntimeQuality || fs.existsSync(OUTPUT_PATH),
    hasReportMeta: hasRuntimeMeta || fs.existsSync(REPORT_META_PATH),
    hasAiInsights: hasRuntimeAi || fs.existsSync(AI_INSIGHTS_PATH),
    hasAiDraft: hasRuntimeAiDraft || fs.existsSync(AI_DRAFT_PATH),
    hasCustomerMaster: fs.existsSync(CUSTOMER_MASTER_PATH),
  };

  // Try runtime JSON first, fall back to TS file
  if (hasRuntimeMeta) {
    try {
      const meta = JSON.parse(fs.readFileSync(RUNTIME_META_PATH, "utf-8"));
      status.reportPeriod = meta.reportPeriod;
      status.generatedAt = meta.generatedAt;
    } catch { /* fall through */ }
  }
  if (!status.reportPeriod && fs.existsSync(REPORT_META_PATH)) {
    const content = fs.readFileSync(REPORT_META_PATH, "utf-8");
    const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
    const dateMatch = content.match(/generatedAt:\s*"([^"]*)"/);
    if (periodMatch) status.reportPeriod = periodMatch[1];
    if (dateMatch) status.generatedAt = dateMatch[1];
  }

  if (status.hasQualityIssues) {
    if (hasRuntimeQuality) {
      status.qualityIssuesUpdatedAt = fs.statSync(RUNTIME_QUALITY_PATH).mtime.toISOString();
      try {
        const issues = JSON.parse(fs.readFileSync(RUNTIME_QUALITY_PATH, "utf-8"));
        status.caseCount = Array.isArray(issues) ? issues.length : 0;
      } catch { /* fall through */ }
    } else {
      status.qualityIssuesUpdatedAt = fs.statSync(OUTPUT_PATH).mtime.toISOString();
      const content = fs.readFileSync(OUTPUT_PATH, "utf-8");
      const matches = content.match(/id: \d+/g);
      status.caseCount = matches ? matches.length : 0;
    }
  }

  return status;
}

// ── Report Meta ──────────────────────────────────────────

function isValidChinese(s: string): boolean {
  return s.length > 0 && !s.includes("�");
}

export function getReportMeta(): { reportPeriod?: string; reportDepartment?: string; generatedAt?: string } {
  // Try runtime JSON first
  if (fs.existsSync(RUNTIME_META_PATH)) {
    try {
      const meta = JSON.parse(fs.readFileSync(RUNTIME_META_PATH, "utf-8"));
      const result: { reportPeriod?: string; reportDepartment?: string; generatedAt?: string } = {};
      if (meta.reportPeriod && isValidChinese(meta.reportPeriod)) result.reportPeriod = meta.reportPeriod;
      if (meta.reportDepartment && isValidChinese(meta.reportDepartment)) result.reportDepartment = meta.reportDepartment;
      if (meta.generatedAt) result.generatedAt = meta.generatedAt;
      if (result.reportPeriod) return result;
    } catch { /* fall through to TS file */ }
  }

  if (!fs.existsSync(REPORT_META_PATH)) return {};
  const content = fs.readFileSync(REPORT_META_PATH, "utf-8");
  const meta: { reportPeriod?: string; reportDepartment?: string; generatedAt?: string } = {};
  const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
  const deptMatch = content.match(/reportDepartment:\s*"([^"]*)"/);
  const dateMatch = content.match(/generatedAt:\s*"([^"]*)"/);
  if (periodMatch && isValidChinese(periodMatch[1])) meta.reportPeriod = periodMatch[1];
  if (deptMatch && isValidChinese(deptMatch[1])) meta.reportDepartment = deptMatch[1];
  if (dateMatch) meta.generatedAt = dateMatch[1];
  return meta;
}

// ── Runtime Data Loaders ───────────────────────────────────

export function loadQualityIssuesFromRuntime(): Record<string, unknown>[] | null {
  try {
    if (fs.existsSync(RUNTIME_QUALITY_PATH)) {
      return JSON.parse(fs.readFileSync(RUNTIME_QUALITY_PATH, "utf-8"));
    }
  } catch { /* fall through */ }
  if (fs.existsSync(OUTPUT_PATH)) {
    return parseQualityIssues(fs.readFileSync(OUTPUT_PATH, "utf-8"));
  }
  return null;
}

export function loadAiInsightsFromRuntime(): { rootCauses: Array<{ title: string; desc: string }>; improvements: Array<{ title: string; desc: string }>; reportPeriod?: string } | null {
  try {
    if (fs.existsSync(RUNTIME_AI_PATH)) {
      return JSON.parse(fs.readFileSync(RUNTIME_AI_PATH, "utf-8"));
    }
  } catch { /* fall through */ }
  return null;
}

// ── Customer Master ──────────────────────────────────────

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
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

export function loadCustomerMaster(): Map<string, { customerName: string; area: string; installationAddress: string }> {
  const map = new Map();
  if (!fs.existsSync(CUSTOMER_MASTER_PATH)) {
    return map;
  }

  const content = fs.readFileSync(CUSTOMER_MASTER_PATH, "utf-8");
  const lines = content.split("\n").filter((line) => line.trim());
  if (lines.length < 2) return map;

  const header = parseCsvLine(lines[0]);
  const regIdx = header.indexOf("注册号");
  const nameIdx = header.indexOf("户名");
  const areaIdx = header.indexOf("客服区");
  const addrIdx = header.indexOf("装表位置");

  if (regIdx === -1) return map;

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

  return map;
}

// ── Quality Issues Parsing ───────────────────────────────

export function parseQualityIssues(content: string): Record<string, unknown>[] {
  const issues: Record<string, unknown>[] = [];
  const regex = /\{\s*id:\s*(\d+)[^}]*\}/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const objStr = match[0];
    const issue: Record<string, unknown> = {};

    const extract = (key: string) => {
      const m = objStr.match(new RegExp(`${key}:\\s*"([^"]*)"`));
      return m ? m[1] : "";
    };

    const extractNum = (key: string) => {
      const m = objStr.match(new RegExp(`${key}:\\s*(\\d+|null)`));
      return m ? (m[1] === "null" ? null : Number(m[1])) : null;
    };

    const extractBool = (key: string) => {
      return objStr.includes(`${key}: true`);
    };

    const extractStringArray = (key: string) => {
      const m = objStr.match(new RegExp(`${key}:\\s*(\\[[\\s\\S]*?\\])`));
      if (!m) return [];
      try {
        return JSON.parse(m[1]) as string[];
      } catch {
        return [];
      }
    };

    issue.id = Number(match[1]);
    issue.area = extract("area");
    issue.registrationNumber = extract("registrationNumber");
    issue.customerName = extract("customerName");
    issue.problemType = extract("problemType");
    issue.waterVolumeStatus = extract("waterVolumeStatus");
    issue.waterVolume = extractNum("waterVolume");
    issue.description = extract("description");
    issue.photos = extractStringArray("photos");
    issue.includedInReport = extractBool("includedInReport");
    issue.reportPeriod = extract("reportPeriod");
    issue.isKeyCase = extractBool("isKeyCase");
    issue.isTypicalCase = extractBool("isTypicalCase");
    issue.displayOrder = extractNum("displayOrder");
    issue.reportChapter = extract("reportChapter");
    issue.reviewDate = extract("reviewDate");
    issue.handlingStatus = extract("handlingStatus");
    issue.installationAddress = extract("installationAddress");

    issues.push(issue);
  }

  return issues;
}

// ── Case Selection Update ────────────────────────────────

export function updateCaseSelection(
  changes: { id: number; isIncluded: boolean; isKeyCase: boolean; isTypical: boolean }[],
): number {
  if (!fs.existsSync(OUTPUT_PATH)) {
    throw new Error("quality-issues.ts not found");
  }

  let content = fs.readFileSync(OUTPUT_PATH, "utf-8");
  let updated = 0;

  for (const change of changes) {
    const lineRegex = new RegExp(`^.*\\bid:\\s*${change.id}\\b.*$`, "m");
    const line = content.match(lineRegex)?.[0];
    if (!line) continue;

    const nextLine = line
      .replace(/(includedInReport:\s*)(true|false)/, `$1${change.isIncluded}`)
      .replace(/(isKeyCase:\s*)(true|false)/, `$1${change.isKeyCase}`)
      .replace(/(isTypicalCase:\s*)(true|false)/, `$1${change.isTypical}`);

    if (nextLine !== line) {
      content = content.replace(line, nextLine);
      updated++;
    }
  }

  fs.writeFileSync(OUTPUT_PATH, content, "utf-8");

  // Dual-write runtime JSON for production persistence
  try {
    const parsed = parseQualityIssues(content);
    if (!fs.existsSync(RUNTIME_DIR)) fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    const tmpPath = `${RUNTIME_QUALITY_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(parsed, null, 2), "utf-8");
    fs.renameSync(tmpPath, RUNTIME_QUALITY_PATH);
  } catch { /* non-critical — TS file already updated */ }

  return updated;
}
