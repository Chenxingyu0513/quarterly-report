"use client";

import ChapterBadge from "@/components/ChapterBadge";
import CasePhotoGallery from "@/components/CasePhotoGallery";
import { useReportData } from "@/data/report-context";

interface TypicalCaseDetailSlideProps {
  rank: number;
}

function getWaterImpactLabel(issue: { waterVolume: number | null; waterVolumeStatus: string }) {
  if (issue.waterVolume !== null && issue.waterVolume > 0) {
    return `${issue.waterVolume.toLocaleString()} 吨`;
  }

  if (issue.waterVolumeStatus.includes("不涉及")) {
    return "不涉及水量";
  }

  return "无法量化";
}

export default function TypicalCaseDetailSlide({ rank }: TypicalCaseDetailSlideProps) {
  const { typicalCases } = useReportData();

  const issue = typicalCases[rank - 1];

  if (!issue) return null;

  return (
    <div className="slide-shell relative grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
      <ChapterBadge number="04" title="典型案例复盘" />

      <div>
        <div className="section-kicker">TYPICAL CASE #{rank}</div>
        <h2 className="section-title">{issue.problemType}</h2>
        <div className="mt-8 flex flex-wrap items-end gap-4">
          <div className="pb-3 text-l4-xs tracking-[0.18em] text-text-muted">影响水量</div>
          <div className="text-[3.5rem] font-[780] leading-none tracking-[-0.05em] text-warning lg:text-[5.8rem]">
            {getWaterImpactLabel(issue)}
          </div>
        </div>
        <div className="mt-8 text-l3-hero leading-tight text-text-primary">{issue.customerName}</div>
        <div className="mt-3 flex items-center gap-4 text-l4-sm text-text-muted">
          <span className="font-mono">{issue.registrationNumber}</span>
          <span className="text-text-muted/60">|</span>
          <span>{issue.area}</span>
        </div>
        <div className="mt-2 text-l4-sm text-text-muted/70">{issue.installationAddress || "装表位置未匹配"}</div>
      </div>

      <div className="space-y-5">
        <CasePhotoGallery caseId={issue.id} title={`${issue.problemType} - ${issue.customerName}`} photos={issue.photos} />
        <div className="panel panel-pad">
          <div className="text-l4-sm font-bold tracking-[0.18em] text-text-muted">情况说明</div>
          <div className="mt-5 text-l4 leading-relaxed text-text-secondary">{issue.description}</div>
          {issue.handlingStatus && (
            <>
              <div className="mt-6 border-t border-border-subtle pt-5 text-l4-sm font-bold tracking-[0.18em] text-text-muted">处理状态</div>
              <div className="mt-3 text-l4 leading-relaxed text-text-secondary">{issue.handlingStatus}</div>
            </>
          )}
          <div className="mt-6 border-t border-border-subtle pt-5 text-l4-sm text-text-muted">{issue.area}</div>
        </div>
      </div>
    </div>
  );
}
