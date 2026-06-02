"use client";

import ChapterBadge from "@/components/ChapterBadge";
import { includedIssues } from "@/data/issue-stats";

const cases = includedIssues
  .filter((issue) => ["水量异常不解码", "翻拍"].includes(issue.problemType))
  .slice(0, 4);

export default function CaseStudySlide1() {
  return (
    <div className="slide-shell relative">
      <ChapterBadge number="04" title="典型案例复盘" />
      <div className="section-kicker">CASE DETAILS 01</div>
      <h2 className="section-title">水量异常与照片翻拍案例</h2>
      <p className="section-subtitle">水量异常与照片翻拍的典型案例。</p>

      <div className="mt-10 grid grid-cols-2 gap-6">
        {cases.map((item, index) => (
          <article key={item.id} className="panel panel-pad reveal" style={{ animationDelay: `${index * 80}ms` }}>
            <div className="flex items-center justify-between gap-4">
              <span className={item.problemType === "翻拍" ? "badge badge-warning" : "badge badge-danger"}>{item.problemType}</span>
              <span className="text-l3-hero text-warning">{item.waterVolume ? `${item.waterVolume.toLocaleString()} 吨` : "无法量化"}</span>
            </div>
            <div className="mt-6 text-l3 text-text-primary">{item.customerName}</div>
            <div className="mt-2 font-mono text-l4-sm text-text-muted">{item.registrationNumber}</div>
            <div className="mt-6 rounded-2xl border border-border-subtle bg-black/18 p-5 text-l4 leading-relaxed text-text-secondary">{item.description}</div>
            <div className="mt-5 text-l4-sm text-text-muted">{item.area}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
