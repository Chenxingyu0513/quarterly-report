import fs from "fs";
import path from "path";
import PrintPresentation from "@/components/PrintPresentation";
import type { ReportData } from "@/data/report-context";

interface PageProps {
  searchParams: Promise<{ slug?: string }>;
}

function loadSnapshot(slug: string): ReportData | null {
  if (!/^[a-zA-Z0-9-]+$/.test(slug)) return null;

  const tmpDir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports", `.tmp-${slug}`);
  const finalDir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports", slug);
  const baseDir = fs.existsSync(tmpDir) ? tmpDir : fs.existsSync(finalDir) ? finalDir : null;

  if (!baseDir) return null;

  const reportPath = path.join(baseDir, "report.json");
  const aiPath = path.join(baseDir, "ai-insights.json");

  if (!fs.existsSync(reportPath)) return null;

  try {
    const reportJson = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    const aiInsights = fs.existsSync(aiPath)
      ? JSON.parse(fs.readFileSync(aiPath, "utf-8"))
      : undefined;

    return {
      reportMeta: reportJson.reportMeta || { reportPeriod: "", reportDepartment: "客服区" },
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
  } catch {
    return null;
  }
}

export default async function SnapshotPrintPage({ searchParams }: PageProps) {
  const { slug } = await searchParams;

  if (!slug) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
        <p className="text-white/50">缺少 slug 参数</p>
      </div>
    );
  }

  const data = loadSnapshot(slug);
  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111214] text-white">
        <p className="text-white/50">未找到快照数据: {slug}</p>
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

      <PrintPresentation data={data} />
    </div>
  );
}
