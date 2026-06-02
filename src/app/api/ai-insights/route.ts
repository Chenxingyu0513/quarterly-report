import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const AI_INSIGHTS_PATH = path.join(process.cwd(), "src", "data", "ai-insights.ts");
const AI_DRAFT_PATH = path.join(process.cwd(), "src", "data", "ai-insights-draft.ts");
const REPORT_META_PATH = path.join(process.cwd(), "src", "data", "report-meta.ts");
const QUALITY_ISSUES_PATH = path.join(process.cwd(), "src", "data", "quality-issues.ts");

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
    let officialMeta: { confirmedAt?: string } | null = null;

    // Read official content
    try {
      const content = fs.readFileSync(AI_INSIGHTS_PATH, "utf-8");
      official = parseInsightsFile(content);
      // Parse confirmedAt from file if present
      const confirmedMatch = content.match(/confirmedAt:\s*"([^"]*)"/);
      if (confirmedMatch) {
        officialMeta = { confirmedAt: confirmedMatch[1] };
      }
    } catch {
      // File doesn't exist or is empty
    }

    // Read draft content
    try {
      const content = fs.readFileSync(AI_DRAFT_PATH, "utf-8");
      draft = parseInsightsFile(content);
      draftMeta = parseDraftMeta(content);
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
    lines.push(`// confirmedAt: ${meta.confirmedAt}`);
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
    const body = await request.json();
    const { rootCauses, improvements, reportPeriod } = body;

    if (!rootCauses?.length || !improvements?.length) {
      return NextResponse.json({ error: "rootCauses and improvements are required" }, { status: 400 });
    }

    const confirmedAt = new Date().toISOString();
    const insights = { rootCauses, improvements };
    const meta = { reportPeriod, confirmedAt };

    const tsContent = generateInsightsTs(insights, meta);
    fs.writeFileSync(AI_INSIGHTS_PATH, tsContent, "utf-8");

    return NextResponse.json({ success: true, confirmedAt });
  } catch {
    return NextResponse.json({ error: "Failed to write AI insights" }, { status: 500 });
  }
}
