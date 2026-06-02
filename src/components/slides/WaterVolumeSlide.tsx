"use client";

import { useMemo } from "react";
import ChapterBadge from "@/components/ChapterBadge";
import { useReportData } from "@/data/report-context";

export default function WaterVolumeSlide() {
  const { includedIssues } = useReportData();

  const rankedCases = useMemo(
    () =>
      includedIssues
        .filter((issue) => issue.isKeyCase)
        .sort((a, b) => (a.displayOrder || 999) - (b.displayOrder || 999) || (b.waterVolume || 0) - (a.waterVolume || 0)),
    [includedIssues],
  );

  return (
    <div className="slide-shell relative">
      <ChapterBadge number="03" title="重点案例复盘" />
      <div className="section-kicker">KEY CASES</div>
      <h2 className="section-title">重点案例概览</h2>

      <div className="mt-10 grid grid-cols-2 gap-4">
        {rankedCases.map((issue, index) => (
          <div key={issue.id} className="case-overview-card reveal" style={{ animationDelay: `${index * 70}ms` }}>
            <div className="font-mono text-l3-hero text-accent/55">#{index + 1}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="badge badge-warning">{issue.problemType}</span>
                <span className="font-mono text-l4-sm text-text-muted">{issue.registrationNumber}</span>
              </div>
              <div className="text-l3-sm mt-2">{issue.customerName}</div>
              <div className="text-l4-sm mt-1">{issue.area}</div>
            </div>
            <div>
              <div className="text-l4-xs font-bold tracking-[0.16em] text-text-muted text-right">影响水量</div>
              <div className="case-water mt-1">{issue.waterVolume?.toLocaleString()} 吨</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
