"use client";

import { useMemo } from "react";
import ChapterBadge from "@/components/ChapterBadge";
import { useReportData } from "@/data/report-context";

export default function ProblemTypeSlide() {
  const { includedIssues, problemTypeStats } = useReportData();

  const rows = useMemo(() => {
    const volumeByType = includedIssues.reduce<Record<string, number>>((acc, issue) => {
      acc[issue.problemType] = (acc[issue.problemType] || 0) + (issue.waterVolume || 0);
      return acc;
    }, {});

    const statusByType = includedIssues.reduce<Record<string, { unquantified: number; noImpact: number }>>((acc, issue) => {
      acc[issue.problemType] ||= { unquantified: 0, noImpact: 0 };
      if (issue.waterVolumeStatus.includes("暂无法量化")) acc[issue.problemType].unquantified += 1;
      if (issue.waterVolumeStatus.includes("不涉及")) acc[issue.problemType].noImpact += 1;
      return acc;
    }, {});

    return problemTypeStats
      .map((item) => ({ ...item, waterVolume: volumeByType[item.name] || 0, status: statusByType[item.name] }))
      .sort((a, b) => {
        if (a.waterVolume === 0 && b.waterVolume > 0) return 1;
        if (a.waterVolume > 0 && b.waterVolume === 0) return -1;
        if (b.waterVolume !== a.waterVolume) return b.waterVolume - a.waterVolume;
        return b.count - a.count;
      });
  }, [includedIssues, problemTypeStats]);

  const total = rows.reduce((sum, item) => sum + item.count, 0);
  const maxCount = Math.max(...rows.map((item) => item.count));
  const getImpactText = (item: (typeof rows)[number]) => {
    if (item.waterVolume > 0) return `${item.waterVolume.toLocaleString()} 吨`;
    if (item.status?.unquantified && item.status?.noImpact) return "按状态分类";
    if (item.status?.unquantified) return "无法量化";
    if (item.status?.noImpact) return "不涉及水量";
    return "无水量影响";
  };

  return (
    <div className="slide-shell relative">
      <ChapterBadge number="02" title="问题类型分布及水量影响" />
      <div className="section-kicker">PROBLEM TYPES</div>
      <h2 className="section-title">问题类型与水量影响</h2>

      <div className="mt-10 space-y-2.5 slide-scrollable">
        {rows.map((item, index) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div key={item.name} className="problem-type-row reveal" style={{ animationDelay: `${index * 60}ms` }}>
              <div className="font-mono text-l3 text-accent/55">{String(index + 1).padStart(2, "0")}</div>
              <div className="text-l3-sm">{item.name}</div>
              <div className="flex gap-[3px]">
                {Array.from({ length: maxCount }, (_, i) => (
                  <div
                    key={i}
                    className={`h-3 flex-1 rounded-[3px] transition-all duration-200 ${
                      i < item.count ? "bg-accent shadow-[0_0_4px_rgba(201,169,110,0.2)]" : "bg-white/6"
                    }`}
                  />
                ))}
              </div>
              <div className="text-right text-l3-sm text-text-primary">{item.count} 例</div>
              <div className="text-right text-l4-sm font-mono text-text-muted">{pct}%</div>
              <div className="text-right text-l4-sm font-semibold text-warning">
                {getImpactText(item)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
