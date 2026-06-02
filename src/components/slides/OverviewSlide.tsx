"use client";

import ChapterBadge from "@/components/ChapterBadge";
import { useReportData } from "@/data/report-context";

export default function OverviewSlide() {
  const { stats } = useReportData();

  const metricItems = [
    { label: "案例总数", value: stats.totalIssues, unit: "例", note: "本次汇报挑选案例" },
    { label: "涉及水量", value: stats.totalWaterVolume.toLocaleString(), unit: "吨", note: "已量化案例合计影响" },
    { label: "已量化", value: stats.quantifiedIssues, unit: "例", note: "影响水量可直接计算" },
    { label: "无法量化", value: stats.unquantifiedIssues, unit: "例", note: "涉及水量但暂无法直接计算" },
    { label: "不涉及水量", value: stats.noWaterImpact, unit: "例", note: "不纳入水量影响统计" },
  ];

  return (
    <div className="slide-shell relative">
      <ChapterBadge number="01" title="本季度工作概览" />
      <div className="section-kicker">OVERVIEW</div>
      <h2 className="section-title">本次汇报共挑选 {stats.totalIssues} 个案例</h2>

      <div className="mt-12 grid grid-cols-3 gap-5 xl:grid-cols-5">
        {metricItems.map((item, index) => (
          <div key={item.label} className="metric-card reveal" style={{ animationDelay: `${index * 80}ms` }}>
            <div className="metric-label">{item.label}</div>
            <div className="metric-value-row">
              <span className="metric-number">{item.value}</span>
              <span className="metric-unit">{item.unit}</span>
            </div>
            <div className="metric-note">{item.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
