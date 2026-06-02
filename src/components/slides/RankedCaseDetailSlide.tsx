"use client";

import { useMemo } from "react";
import ChapterBadge from "@/components/ChapterBadge";
import CasePhotoGallery from "@/components/CasePhotoGallery";
import { useReportData } from "@/data/report-context";

interface RankedCaseDetailSlideProps {
  rank: number;
}

export default function RankedCaseDetailSlide({ rank }: RankedCaseDetailSlideProps) {
  const { includedIssues } = useReportData();

  const rankedCases = useMemo(
    () =>
      includedIssues
        .filter((issue) => issue.isKeyCase)
        .sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999) || (b.waterVolume || 0) - (a.waterVolume || 0)),
    [includedIssues],
  );

  const issue = rankedCases[rank - 1];

  if (!issue) return null;

  return (
    <div className="slide-shell relative grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
      <ChapterBadge number="03" title="重点案例复盘" />

      <div>
        <div className="section-kicker">KEY CASE #{rank}</div>
        <h2 className="section-title">{issue.problemType}</h2>
        <div className="mt-8 flex items-end gap-4">
          <div className="pb-4 text-l4-xs tracking-[0.18em] text-text-muted">影响水量</div>
          <div className="text-[3.5rem] font-[780] leading-none tracking-[-0.06em] text-warning lg:text-[5.8rem]">
            {issue.waterVolume?.toLocaleString()}
          </div>
          <div className="pb-3 text-l3-hero text-text-muted">吨</div>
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
          <div className="mt-4 text-l4 leading-relaxed text-text-secondary">{issue.description}</div>
          {issue.handlingStatus && (
            <>
              <div className="mt-6 border-t border-border-subtle pt-5 text-l4-sm font-bold tracking-[0.18em] text-text-muted">处理状态</div>
              <div className="mt-3 text-l4 leading-relaxed text-text-secondary">{issue.handlingStatus}</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
