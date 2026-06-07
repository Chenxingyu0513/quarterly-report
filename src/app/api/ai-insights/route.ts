import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { loadEnv } from "@/lib/workstation";
import { addAuditLog } from "@/lib/audit-log";
import { validateJson, AiInsightsBody } from "@/lib/validation";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const AI_INSIGHTS_PATH = path.join(ROOT, "src", "data", "ai-insights.ts");
const AI_DRAFT_PATH = path.join(ROOT, "src", "data", "ai-insights-draft.ts");
const REPORT_META_PATH = path.join(ROOT, "src", "data", "report-meta.ts");
const QUALITY_ISSUES_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const RUNTIME_QUALITY_PATH = path.join(ROOT, "data", "runtime", "quality-issues.json");
const RUNTIME_META_PATH = path.join(ROOT, "data", "runtime", "report-meta.json");
const RUNTIME_AI_PATH = path.join(ROOT, "data", "runtime", "ai-insights.json");
const RUNTIME_AI_DRAFT_PATH = path.join(ROOT, "data", "runtime", "ai-insights-draft.json");

function parseInsightsFile(content: string): { rootCauses: Array<{ title: string; desc: string }>; improvements: Array<{ title: string; desc: string }> } {
  const rootCauses: Array<{ title: string; desc: string }> = [];
  const improvements: Array<{ title: string; desc: string }> = [];

  // Parse rootCauses array
  const rootCausesMatch = content.match(/export const rootCauses\s*=\s*\[([\s\S]*?)\];/);
  if (rootCausesMatch) {
    const items = rootCausesMatch[1].matchAll(/\{\s*title:\s*"([^"]*)"\s*,\s*desc:\s*"([^"]*)"\s*\}/g);
    for (const match of items) {
      rootCauses.push({ title: match[1], desc: match[2] });
    }
  }

  // Parse improvements array
  const improvementsMatch = content.match(/export const improvements\s*=\s*\[([\s\S]*?)\];/);
  if (improvementsMatch) {
    const items = improvementsMatch[1].matchAll(/\{\s*title:\s*"([^"]*)"\s*,\s*desc:\s*"([^"]*)"\s*\}/g);
    for (const match of items) {
      improvements.push({ title: match[1], desc: match[2] });
    }
  }

  return { rootCauses, improvements };
}

function parseDraftMeta(content: string): { reportPeriod?: string; generatedAt?: string } {
  const meta: { reportPeriod?: string; generatedAt?: string } = {};
  const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
  if (periodMatch) meta.reportPeriod = periodMatch[1];
  const dateMatch = content.match(/generatedAt:\s*"([^"]*)"/);
  if (dateMatch) meta.generatedAt = dateMatch[1];
  return meta;
}

function parseReportMeta(): { reportPeriod?: string; generatedAt?: string } {
  try {
    if (fs.existsSync(RUNTIME_META_PATH)) {
      const meta = JSON.parse(fs.readFileSync(RUNTIME_META_PATH, "utf-8"));
      return {
        reportPeriod: meta.reportPeriod,
        generatedAt: meta.generatedAt,
      };
    }
  } catch { /* fall through */ }
  try {
    const content = fs.readFileSync(REPORT_META_PATH, "utf-8");
    const meta: { reportPeriod?: string; generatedAt?: string } = {};
    const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
    if (periodMatch) meta.reportPeriod = periodMatch[1];
    const dateMatch = content.match(/generatedAt:\s*"([^"]*)"/);
    if (dateMatch) meta.generatedAt = dateMatch[1];
    return meta;
  } catch {
    return {};
  }
}

function getCaseSummary(): { total: number; included: number; keyCases: number; typicalCases: number } {
  try {
    if (fs.existsSync(RUNTIME_QUALITY_PATH)) {
      const cases: Array<{ includedInReport?: boolean; isKeyCase?: boolean; isTypicalCase?: boolean }> =
        JSON.parse(fs.readFileSync(RUNTIME_QUALITY_PATH, "utf-8"));
      return {
        total: cases.length,
        included: cases.filter((c) => c.includedInReport === true).length,
        keyCases: cases.filter((c) => c.isKeyCase === true).length,
        typicalCases: cases.filter((c) => c.isTypicalCase === true).length,
      };
    }
  } catch { /* fall through */ }
  try {
    const content = fs.readFileSync(QUALITY_ISSUES_PATH, "utf-8");
    const all = (content.match(/\{\s*id:\s*\d+/g) || []).length;
    const included = (content.match(/includedInReport:\s*true/g) || []).length;
    const keyCases = (content.match(/isKeyCase:\s*true/g) || []).length;
    const typicalCases = (content.match(/isTypicalCase:\s*true/g) || []).length;
    return { total: all, included, keyCases, typicalCases };
  } catch {
    return { total: 0, included: 0, keyCases: 0, typicalCases: 0 };
  }
}

interface InsightItem {
  title: string;
  desc: string;
}

interface InsightsData {
  rootCauses: InsightItem[];
  improvements: InsightItem[];
}

export async function GET() {
  try {
    let official: InsightsData = { rootCauses: [], improvements: [] };
    let draft: InsightsData | null = null;
    let draftMeta: { reportPeriod?: string; generatedAt?: string } | null = null;
    let officialMeta: { confirmedAt?: string; reportPeriod?: string } | null = null;

    // Read official content — prefer runtime JSON
    try {
      if (fs.existsSync(RUNTIME_AI_PATH)) {
        const ai = JSON.parse(fs.readFileSync(RUNTIME_AI_PATH, "utf-8"));
        official = { rootCauses: ai.rootCauses || [], improvements: ai.improvements || [] };
        officialMeta = { confirmedAt: ai.confirmedAt, reportPeriod: ai.reportPeriod };
      } else {
        const content = fs.readFileSync(AI_INSIGHTS_PATH, "utf-8");
        official = parseInsightsFile(content);
        const confirmedMatch = content.match(/confirmedAt:\s*"([^"]*)"/);
        const periodMatch = content.match(/reportPeriod:\s*([^\r\n]+)/);
        if (confirmedMatch) {
          officialMeta = {
            confirmedAt: confirmedMatch[1],
            reportPeriod: periodMatch?.[1]?.trim(),
          };
        }
      }
    } catch {
      // File doesn't exist or is empty
    }

    // Read draft content — prefer runtime JSON
    try {
      if (fs.existsSync(RUNTIME_AI_DRAFT_PATH)) {
        const draftJson = JSON.parse(fs.readFileSync(RUNTIME_AI_DRAFT_PATH, "utf-8"));
        draft = { rootCauses: draftJson.rootCauses || [], improvements: draftJson.improvements || [] };
        draftMeta = { reportPeriod: draftJson.reportPeriod, generatedAt: draftJson.generatedAt };
      } else {
        const content = fs.readFileSync(AI_DRAFT_PATH, "utf-8");
        draft = parseInsightsFile(content);
        draftMeta = parseDraftMeta(content);
      }
    } catch {
      // No draft file
    }

    const reportMeta = parseReportMeta();
    const caseSummary = getCaseSummary();

    return NextResponse.json({
      official,
      officialMeta,
      draft,
      draftMeta,
      reportPeriod: reportMeta.reportPeriod,
      caseSummary,
    });
  } catch {
    return NextResponse.json({ error: "Failed to read AI insights" }, { status: 500 });
  }
}

function generateInsightsTs(
  insights: { rootCauses: Array<{ title: string; desc: string }>; improvements: Array<{ title: string; desc: string }> },
  meta: { reportPeriod?: string; confirmedAt?: string },
): string {
  const lines: string[] = [];
  lines.push("// This file is auto-generated. Do not edit manually.");
  lines.push("");
  if (meta.reportPeriod) {
    lines.push(`// reportPeriod: ${meta.reportPeriod}`);
  }
  if (meta.confirmedAt) {
    lines.push(`// confirmedAt: "${meta.confirmedAt}"`);
  }
  lines.push("");
  lines.push("export const rootCauses = [");
  for (const item of insights.rootCauses) {
    const title = (item.title || "").replace(/"/g, '\\"');
    const desc = (item.desc || "").replace(/"/g, '\\"');
    lines.push(`  { title: "${title}", desc: "${desc}" },`);
  }
  lines.push("];");
  lines.push("");
  lines.push("export const improvements = [");
  for (const item of insights.improvements) {
    const title = (item.title || "").replace(/"/g, '\\"');
    const desc = (item.desc || "").replace(/"/g, '\\"');
    lines.push(`  { title: "${title}", desc: "${desc}" },`);
  }
  lines.push("];");
  lines.push("");
  return lines.join("\n");
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, AiInsightsBody);
    if (parsed.error) return parsed.error;
    const { rootCauses, improvements, reportPeriod, action } = parsed.data;

    if (action === "polish") {
      const apiKey = loadEnv().DEEPSEEK_API_KEY;
      if (!apiKey) {
        return NextResponse.json({ error: "未配置 DEEPSEEK_API_KEY" }, { status: 400 });
      }
      const { polishInsights } = await import("../../../../scripts/lib/deepseek.mjs");
      const polished = await polishInsights(apiKey, { rootCauses, improvements });
      return NextResponse.json({ success: true, polished });
    }

    const confirmedAt = new Date().toISOString();
    const insights = { rootCauses, improvements };
    const meta = { reportPeriod, confirmedAt };

    const tsContent = generateInsightsTs(insights, meta);
    fs.writeFileSync(AI_INSIGHTS_PATH, tsContent, "utf-8");

    // Dual-write runtime JSON for production persistence
    const runtimeDir = path.join(process.cwd(), "data", "runtime");
    if (!fs.existsSync(runtimeDir)) fs.mkdirSync(runtimeDir, { recursive: true });
    fs.writeFileSync(
      path.join(runtimeDir, "ai-insights.json"),
      JSON.stringify({ rootCauses, improvements, reportPeriod, confirmedAt }, null, 2),
      "utf-8",
    );

    addAuditLog({
      action: "confirm_ai",
      operator: "system",
      details: `AI 内容已确认：共性问题 ${rootCauses.length} 条，改进建议 ${improvements.length} 条`,
      result: "success",
      reportPeriod,
    });

    return NextResponse.json({ success: true, confirmedAt });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "AI 内容处理失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
