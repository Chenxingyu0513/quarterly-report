import fs from "fs";
import path from "path";
import Link from "next/link";
import PrintPresentation from "@/components/PrintPresentation";
import AutoPrint from "@/components/AutoPrint";
import type { ReportData } from "@/data/report-context";

interface PageProps {
  params: Promise<{ period: string }>;
}

function loadSnapshot(slug: string): { meta: Record<string, string>; report: ReportData } | null {
  const baseDir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports", slug);
  const metaPath = path.join(baseDir, "meta.json");
  const reportPath = path.join(baseDir, "report.json");
  const aiPath = path.join(baseDir, "ai-insights.json");

  if (!fs.existsSync(metaPath) || !fs.existsSync(reportPath)) return null;

  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
    const reportJson = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const aiInsights = fs.existsSync(aiPath)
      ? JSON.parse(fs.readFileSync(aiPath, "utf-8"))
      : undefined;

    const reportData: ReportData = {
      reportMeta: reportJson.reportMeta || {
        reportPeriod: meta.period || "",
        reportDepartment: meta.department || "客服区",
      },
      includedIssues: reportJson.includedIssues || [],
      stats: reportJson.stats || {
        totalIssues: 0,
        totalWaterVolume: 0,
        quantifiedIssues: 0,
        unquantifiedIssues: 0,
        noWaterImpact: 0,
      },
      problemTypeStats: reportJson.problemTypeStats || [],
      typicalCases: reportJson.typicalCases || [],
      typicalCasePages: reportJson.typicalCasePages || [],
      CASES_PER_PAGE: reportJson.CASES_PER_PAGE || 6,
      aiInsights,
    };

    return { meta, report: reportData };
  } catch {
    return null;
  }
}

export default async function PublishedPrintPage({ params }: PageProps) {
  const { period } = await params;
  const snapshot = loadSnapshot(period);

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
        <div className="text-center">
          <h1 className="text-l1 font-bold">汇报未找到</h1>
          <p className="mt-2 text-l4-sm text-white/50">
            未找到期次「{period}」的已发布汇报。
          </p>
          <Link
            href="/reports"
            className="mt-4 inline-block rounded-lg bg-white/10 px-4 py-2 text-l4-sm hover:bg-white/20"
          >
            返回汇报列表
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="print-container">
      <style dangerouslySetInnerHTML={{ __html: `
        html, body {
          overflow: visible !important;
          height: auto !important;
          background: #111214 !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .print-container .print-slide {
          width: 100%;
          position: relative;
          display: block;
          padding: clamp(3.5rem, 5vw, 6rem) clamp(4.5rem, 7vw, 8.5rem) 6rem;
          page-break-after: always;
          page-break-inside: avoid;
          background: #111214;
          overflow: visible;
          box-sizing: border-box;
        }
        .print-container .slide {
          background: transparent !important;
          position: relative !important;
          opacity: 1 !important;
          transform: none !important;
          pointer-events: auto !important;
          inset: auto !important;
          padding: 0 !important;
          width: 100% !important;
          height: auto !important;
          display: block !important;
          overflow: visible !important;
        }
        .print-container .slide-shell {
          height: auto !important;
          overflow: visible !important;
        }
        .print-container .nav-controls,
        .noise-overlay {
          display: none !important;
        }
        .print-container .print-slide:last-child {
          page-break-after: auto;
        }
        .print-container .slide-scrollable {
          max-height: none !important;
          overflow: visible !important;
        }
        .print-container .presentation {
          position: static !important;
          width: auto !important;
          height: auto !important;
          overflow: visible !important;
        }
      ` }} />

      <AutoPrint />
      <PrintPresentation data={snapshot.report} />
    </div>
  );
}
