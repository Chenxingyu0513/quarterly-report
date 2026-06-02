"use client";

import ChapterBadge from "@/components/ChapterBadge";
import { includedIssues } from "@/data/issue-stats";

const selectedIds = [3, 6, 10, 12];
const cases = includedIssues.filter((issue) => selectedIds.includes(issue.id));

export default function CaseStudySlide2() {
  return (
    <div className="slide-shell relative">
      <ChapterBadge number="04" title="典型案例复盘" />
      <div className="section-kicker">CASE DETAILS 02</div>
      <h2 className="section-title">估数、不开账、有表未验案例</h2>

      <div className="mt-12 grid grid-cols-2 gap-5 lg:grid-cols-4">
        {cases.map((item, index) => (
          <article key={item.id} className="panel panel-pad">
            <div className="font-mono text-4xl font-bold text-accent/50">0{index + 1}</div>
            <div className="mt-7">
              <span className="badge">{item.problemType}</span>
            </div>
            <div className="mt-6 min-h-20 text-l3 leading-tight text-text-primary">{item.customerName}</div>
            <div className="mt-3 font-mono text-l4-sm text-text-muted">{item.registrationNumber}</div>
            <div className="mt-6 text-l4 leading-relaxed text-text-secondary">{item.description}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
