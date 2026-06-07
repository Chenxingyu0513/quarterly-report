import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { formatReportPeriod } from "@/lib/report-period";

interface PublishedReportSummary {
  slug: string;
  period: string;
  department: string;
  publishedAt: string;
  year: string;
  total: number;
  keyCases: number;
  typicalCases: number;
  totalWaterVolume: number;
  hasPdf: boolean;
}

function getPublishedReports(): PublishedReportSummary[] {
  const baseDir = path.join(process.cwd(), "data", "published-reports");
  if (!fs.existsSync(baseDir)) return [];

  const dirs = fs.readdirSync(baseDir, { withFileTypes: true });
  const reports: PublishedReportSummary[] = [];

  for (const dir of dirs) {
    if (!dir.isDirectory() || dir.name.startsWith(".")) continue;
    const metaPath = path.join(baseDir, dir.name, "meta.json");
    if (!fs.existsSync(metaPath)) continue;

    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
      const period = formatReportPeriod(meta.period || dir.name);
      const yearMatch = period.match(/(\d{4})/);
      const year = yearMatch ? yearMatch[1] : "";
      const pdfPath = path.join(baseDir, dir.name, "report.pdf");

      reports.push({
        slug: dir.name,
        period,
        department: meta.department || "客服区",
        publishedAt: meta.publishedAt || "",
        year,
        total: meta.stats?.total || 0,
        keyCases: meta.stats?.keyCases || 0,
        typicalCases: meta.stats?.typicalCases || 0,
        totalWaterVolume: meta.stats?.totalWaterVolume || 0,
        hasPdf: fs.existsSync(pdfPath),
      });
    } catch {
      // skip malformed meta
    }
  }

  return reports.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function GET() {
  const reports = getPublishedReports();
  return NextResponse.json({ reports });
}
