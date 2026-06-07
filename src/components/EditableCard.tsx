"use client";

import type { InsightItem } from "./insight-types";

function EditableCard({
  item,
  index,
  onChange,
  onDelete,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
}: {
  item: InsightItem;
  index: number;
  onChange: (item: InsightItem) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  return (
    <div className="group rounded-xl border border-border-subtle bg-bg-panel p-4 transition-all hover:border-border-strong hover:shadow-[0_4px_16px_rgba(0,0,0,0.15)]">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft font-mono text-l4-xs font-bold text-accent-strong">
            {index + 1}
          </span>
        </div>
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={onMoveUp}
            disabled={!canMoveUp}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition hover:bg-white/[0.06] hover:text-text-secondary disabled:opacity-20"
            type="button"
            title="上移"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 15l-6-6-6 6"/></svg>
          </button>
          <button
            onClick={onMoveDown}
            disabled={!canMoveDown}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition hover:bg-white/[0.06] hover:text-text-secondary disabled:opacity-20"
            type="button"
            title="下移"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <button
            onClick={onDelete}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted transition hover:bg-danger-soft hover:text-danger"
            type="button"
            title="删除"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
      <input
        type="text"
        value={item.title}
        onChange={(e) => onChange({ ...item, title: e.target.value })}
        className="mb-2.5 w-full rounded-lg border border-border-subtle bg-black/20 px-3.5 py-2.5 text-l4-sm font-bold text-text-primary outline-none transition-all focus:border-accent focus:shadow-[0_0_0_2px_rgba(201,169,110,0.1)]"
        placeholder="标题（20字以内）"
        maxLength={30}
      />
      <textarea
        value={item.desc}
        onChange={(e) => onChange({ ...item, desc: e.target.value })}
        className="w-full resize-none rounded-lg border border-border-subtle bg-black/20 px-3.5 py-2.5 text-l4-sm leading-relaxed text-text-secondary outline-none transition-all focus:border-accent focus:shadow-[0_0_0_2px_rgba(201,169,110,0.1)]"
        placeholder="描述（80-120字）"
        rows={3}
      />
    </div>
  );
}

export default EditableCard;
