import PrintPresentation from "@/components/PrintPresentation";
import AutoPrint from "@/components/AutoPrint";
import { includedIssues, stats, problemTypeStats } from "@/data/issue-stats";
import { typicalCases, typicalCasePages, CASES_PER_PAGE } from "@/data/typical-cases";
import { reportMeta } from "@/data/report-meta";
import { rootCauses, improvements } from "@/data/ai-insights";
import type { ReportData } from "@/data/report-context";

const reportData: ReportData = {
  reportMeta,
  includedIssues,
  stats,
  problemTypeStats,
  typicalCases,
  typicalCasePages,
  CASES_PER_PAGE,
  aiInsights: { rootCauses, improvements },
};

export const metadata = {
  title: "客服区抄收质量工作汇总 - 打印版",
};

export default function PrintPage() {
  return (
    <div className="print-container">
      <style dangerouslySetInnerHTML={{ __html: `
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
        @media print {
          html, body {
            overflow: visible !important;
            height: auto !important;
          }
          .print-container .print-slide {
            page-break-after: always;
          }
          .print-container .print-slide:last-child {
            page-break-after: auto;
          }
        }
      ` }} />

      <AutoPrint />
      <PrintPresentation data={reportData} />
    </div>
  );
}
