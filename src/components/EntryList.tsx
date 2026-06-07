"use client";

import { BookOpenText } from "@phosphor-icons/react";
import { STATUS_UI } from "./knowledge-helpers";
import type { EntrySummary } from "./knowledge-types";

// ── Entry List ────────────────────────────────────────────────

export default function EntryList({
  entries, selectedSlug, selectedSlugs, onSelect, onToggleSelect,
}: {
  entries: EntrySummary[];
  selectedSlug: string | null;
  selectedSlugs: Set<string>;
  onSelect: (slug: string) => void;
  onToggleSelect: (slug: string) => void;
}) {
  const allSelected = entries.length > 0 && entries.every((e) => selectedSlugs.has(e.slug));
  const someSelected = entries.some((e) => selectedSlugs.has(e.slug));

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-600">
        <BookOpenText size={36} className="mb-2 opacity-20" />
        <p className="text-sm">暂无条目</p>
      </div>
    );
  }

  return (
    <div>
      {/* Select all header */}
      <div className="flex items-center gap-2 border-b border-white/[0.03] px-4 py-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={allSelected}
            ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
            onChange={() => {
              if (allSelected) {
                entries.forEach((e) => { if (selectedSlugs.has(e.slug)) onToggleSelect(e.slug); });
              } else {
                entries.forEach((e) => { if (!selectedSlugs.has(e.slug)) onToggleSelect(e.slug); });
              }
            }}
            className="h-3.5 w-3.5 accent-teal-500"
          />
          <span className="text-[10px] text-gray-600">全选</span>
        </label>
      </div>
      {entries.map((entry) => {
        const st = STATUS_UI[entry.status] || { label: entry.status, class: "bg-gray-500/20 text-gray-400" };
        const checked = selectedSlugs.has(entry.slug);
        return (
          <div
            key={entry.slug}
            className={`flex items-center gap-2 border-b border-white/[0.03] px-4 py-3 transition-colors ${
              selectedSlug === entry.slug ? "bg-teal-500/[0.04]" : "hover:bg-white/[0.015]"
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggleSelect(entry.slug)}
              className="h-3.5 w-3.5 shrink-0 accent-teal-500"
            />
            <button
              onClick={() => onSelect(entry.slug)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-200">{entry.name}</span>
                  {entry.riskLevel && (
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      entry.riskLevel === "high" ? "bg-red-500" : entry.riskLevel === "medium" ? "bg-orange-500" : "bg-sky-500"
                    }`} />
                  )}
                </div>
                {entry.aliases.length > 0 && (
                  <p className="mt-0.5 truncate text-xs text-gray-600">{entry.aliases.slice(0, 3).join("、")}</p>
                )}
              </div>
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] leading-4 ${st.class}`}>
                {st.label}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
