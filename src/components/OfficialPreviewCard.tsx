"use client";

import type { InsightsData } from "./insight-types";

function OfficialPreviewCard({ data, confirmedAt }: { data: InsightsData; confirmedAt?: string }) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-bg-panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gold-soft text-gold">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          </span>
          <h3 className="text-l4-sm font-bold text-text-primary">正式内容</h3>
        </div>
        {confirmedAt && (
          <span className="rounded-full bg-bg-panel-strong px-2.5 py-0.5 text-l4-xs text-text-muted">
            {new Date(confirmedAt).toLocaleString("zh-CN")}
          </span>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span className="text-l4-xs font-bold text-accent-strong">共性问题归纳</span>
          </div>
          {data.rootCauses.length > 0 ? (
            <ul className="space-y-1.5">
              {data.rootCauses.map((item, i) => (
                <li key={i} className="flex gap-2 text-l4-xs leading-relaxed">
                  <span className="shrink-0 font-mono text-text-muted">{i + 1}.</span>
                  <span className="text-text-secondary">{item.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-l4-xs text-text-muted/60">无正式内容</p>
          )}
        </div>

        <div className="h-px bg-border-subtle" />

        <div>
          <div className="mb-2 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            <span className="text-l4-xs font-bold text-gold">改进建议</span>
          </div>
          {data.improvements.length > 0 ? (
            <ul className="space-y-1.5">
              {data.improvements.map((item, i) => (
                <li key={i} className="flex gap-2 text-l4-xs leading-relaxed">
                  <span className="shrink-0 font-mono text-text-muted">{i + 1}.</span>
                  <span className="text-text-secondary">{item.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-l4-xs text-text-muted/60">无正式内容</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default OfficialPreviewCard;
