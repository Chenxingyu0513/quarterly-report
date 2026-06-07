"use client";

import { BookOpenText } from "@phosphor-icons/react";
import { ICON_MAP } from "./knowledge-helpers";
import type { Category } from "./knowledge-types";

// ── Category Sidebar ───────────────────────────────────────────

export default function CategorySidebar({
  categories, selected, onSelect,
}: {
  categories: Category[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <button
        onClick={() => onSelect(null)}
        className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
          selected === null ? "bg-teal-500/15 text-teal-400" : "text-gray-400 hover:bg-white/[0.03] hover:text-gray-200"
        }`}
      >
        <BookOpenText size={16} />
        <span>全部条目</span>
        <span className="ml-auto text-xs text-gray-600">
          {categories.reduce((s, c) => s + c.entryCount, 0)}
        </span>
      </button>
      <div className="mx-3 my-1.5 h-px bg-white/[0.04]" />
      {categories.map((cat) => (
        <button
          key={cat.slug}
          onClick={() => onSelect(cat.slug)}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
            selected === cat.slug ? "bg-teal-500/15 text-teal-400" : "text-gray-400 hover:bg-white/[0.03] hover:text-gray-200"
          }`}
        >
          <span className="w-4 text-center text-xs">{ICON_MAP[cat.icon] || "\u{1F4D6}"}</span>
          <span className="truncate">{cat.name}</span>
          <span className="ml-auto text-xs text-gray-600">{cat.entryCount}</span>
        </button>
      ))}
    </div>
  );
}
