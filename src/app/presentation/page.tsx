import ReportPresentation from "@/components/ReportPresentation";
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

export default function PresentationPage() {
  return <ReportPresentation data={reportData} />;
}
