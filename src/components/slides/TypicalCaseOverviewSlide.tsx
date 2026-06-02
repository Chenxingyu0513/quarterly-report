"use client";

import ChapterBadge from "@/components/ChapterBadge";
import { useReportData } from "@/data/report-context";

function getWaterImpactLabel(issue: { waterVolume: number | null; waterVolumeStatus: string }) {
  if (issue.waterVolume !== null && issue.waterVolume > 0) {
    return `${issue.waterVolume.toLocaleString()} 吨`;
  }
  if (issue.waterVolumeStatus.includes("不涉及")) {
    return "不涉及水量";
  }
  return "无法量化";
}

interface TypicalCaseOverviewSlideProps {
  page?: number;
}

export default function TypicalCaseOverviewSlide({ page = 1 }: TypicalCaseOverviewSlideProps) {
  const { typicalCasePages, CASES_PER_PAGE } = useReportData();

  const pageCases = typicalCasePages[page - 1];
  if (!pageCases) return null;

  const totalPages = typicalCasePages.length;
  const startIndex = (page - 1) * CASES_PER_PAGE;

  return (
    <div className="slide-shell relative">
      <ChapterBadge number="04" title="典型案例复盘" />
      <div className="section-kicker">TYPICAL CASES{totalPages > 1 ? ` (${page}/${totalPages})` : ""}</div>
      <h2 className="section-title">典型案例概览</h2>

      <div className="mt-10 grid grid-cols-2 gap-4">
        {pageCases.map((issue, index) => (
          <div key={issue.id} className="case-overview-card reveal" style={{ animationDelay: `${index * 70}ms` }}>
            <div className="font-mono text-l3-hero text-accent/55">#{startIndex + index + 1}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="badge">{issue.problemType}</span>
                <span className="font-mono text-l4-sm text-text-muted">{issue.registrationNumber}</span>
              </div>
              <div className="text-l3-sm mt-2">{issue.customerName}</div>
              <div className="text-l4-sm mt-1">{issue.area}</div>
            </div>
            <div>
              <div className="text-l4-xs font-bold tracking-[0.16em] text-text-muted text-right">影响水量</div>
              <div className="case-water mt-1">{getWaterImpactLabel(issue)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
