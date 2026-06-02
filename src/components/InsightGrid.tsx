"use client";

import { useState, useMemo } from "react";

export interface InsightItem {
  title: string;
  desc: string;
}

interface InsightGridProps {
  items: InsightItem[];
  /** Starting index for numbering (default 0, so first card = 1) */
  startIndex?: number;
  /** Print mode: render all pages as separate blocks (no interactive controls) */
  printMode?: boolean;
}

// ── 常量 ──────────────────────────────────────────────────

const PAGE_USABLE_HEIGHT = 520;
const MAX_PER_PAGE = 4;
const DESC_CHARS_PER_LINE = 32;
const GAP_PX = 16;

// ── 布局类型 ─────────────────────────────────────────────

type InsightLayout = "single" | "two-col" | "three-col" | "two-plus-one";

interface InsightPage {
  items: InsightItem[];
  layout: InsightLayout;
}

// ── 高度估算 ─────────────────────────────────────────────

function estimateInsightHeight(item: InsightItem): number {
  const cardPadding = 48;
  const titleArea = item.title.length > 20 ? 76 : 38;
  const titleDescGap = 10;
  const descLines = Math.ceil(item.desc.length / DESC_CHARS_PER_LINE);
  const descHeight = descLines * 27;
  return cardPadding + titleArea + titleDescGap + descHeight;
}

// ── 布局决策 ─────────────────────────────────────────────

function getInsightLayout(items: InsightItem[]): InsightLayout {
  const count = items.length;
  if (count <= 1) return "single";
  if (count === 2) return "two-col";
  if (count === 3) {
    const heights = items.map(estimateInsightHeight);
    const maxH = Math.max(...heights);
    if (maxH <= 160) return "three-col";
    if (maxH <= 320) return "two-plus-one";
    return "two-col";
  }
  return "two-col";
}

// ── 布局感知的页面高度估算 ───────────────────────────────

function estimateTwoColHeight(heights: number[]): number {
  let total = 0;
  for (let i = 0; i < heights.length; i += 2) {
    const rowHeight = Math.max(heights[i] ?? 0, heights[i + 1] ?? 0);
    if (i > 0) total += GAP_PX;
    total += rowHeight;
  }
  return total;
}

function estimatePageHeight(items: InsightItem[], layout: InsightLayout): number {
  const heights = items.map(estimateInsightHeight);
  switch (layout) {
    case "single":
      return heights[0];
    case "two-col":
      return estimateTwoColHeight(heights);
    case "three-col":
      return Math.max(...heights);
    case "two-plus-one":
      return Math.max(heights[0], heights[1]) + GAP_PX + heights[2];
    default:
      return estimateTwoColHeight(heights);
  }
}

// ── 布局感知分页 ─────────────────────────────────────────

function paginateInsights(items: InsightItem[]): InsightPage[] {
  if (items.length === 0) return [];

  const pages: InsightPage[] = [];
  let remaining = [...items];

  while (remaining.length > 0) {
    let bestCount = 1;
    let bestLayout: InsightLayout = "single";

    for (let count = Math.min(MAX_PER_PAGE, remaining.length); count >= 1; count--) {
      const candidate = remaining.slice(0, count);
      const layout = getInsightLayout(candidate);
      const pageH = estimatePageHeight(candidate, layout);
      if (pageH <= PAGE_USABLE_HEIGHT) {
        bestCount = count;
        bestLayout = layout;
        break;
      }
    }

    pages.push({ items: remaining.slice(0, bestCount), layout: bestLayout });
    remaining = remaining.slice(bestCount);
  }

  return pages;
}

// ── 布局 class 映射 ──────────────────────────────────────

function getGridClass(layout: InsightLayout): string {
  switch (layout) {
    case "single":
      return "insight-grid-single";
    case "three-col":
      return "insight-grid-3-col";
    case "two-plus-one":
      return "insight-grid-2-plus-1";
    default:
      return "grid grid-cols-2 gap-4";
  }
}

// ── 单页网格 ─────────────────────────────────────────────

function PageGrid({
  items,
  offset,
  layout,
}: {
  items: InsightItem[];
  offset: number;
  layout: InsightLayout;
}) {
  return (
    <div className={getGridClass(layout)}>
      {items.map((item, idx) => (
        <div key={offset + idx} className="insight-card reveal" style={{ animationDelay: `${idx * 80}ms` }}>
          <div className="flex items-start gap-3">
            <div className="insight-number">{String(offset + idx + 1).padStart(2, "0")}</div>
            <div className="min-w-0">
              <div className="insight-title">{item.title}</div>
              <div className="insight-desc">{item.desc}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── 主组件 ───────────────────────────────────────────────

export default function InsightGrid({ items, startIndex = 0, printMode }: InsightGridProps) {
  const [page, setPage] = useState(0);
  const pages = useMemo(() => paginateInsights(items), [items]);
  const totalPages = pages.length;
  const validPage = Math.min(page, Math.max(0, totalPages - 1));

  // ── Print mode: 渲染所有分页块 ──
  if (printMode) {
    return (
      <div className="flex flex-col gap-8">
        {pages.map((pg, i) => {
          const offset = startIndex + pages.slice(0, i).reduce((s, p) => s + p.items.length, 0);
          return (
            <div key={i} style={{ breakInside: "avoid", pageBreakInside: "avoid" } as React.CSSProperties}>
              <PageGrid items={pg.items} offset={offset} layout={pg.layout} />
            </div>
          );
        })}
      </div>
    );
  }

  // ── Interactive 模式 ──
  const current = pages[validPage] ?? { items: [], layout: "single" as const };
  const offset = startIndex + pages.slice(0, validPage).reduce((s, p) => s + p.items.length, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageGrid items={current.items} offset={offset} layout={current.layout} />

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            className="rounded-full border border-border-strong px-3 py-1 text-l4-xs font-bold text-text-secondary transition hover:border-accent hover:text-accent-strong disabled:opacity-30"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={validPage === 0}
          >
            ‹
          </button>
          <div className="flex gap-1.5">
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`h-2 w-2 rounded-full transition ${
                  i === validPage ? "bg-accent" : "bg-white/30 hover:bg-white/50"
                }`}
                onClick={() => setPage(i)}
                aria-label={`第 ${i + 1} 页`}
              />
            ))}
          </div>
          <button
            type="button"
            className="rounded-full border border-border-strong px-3 py-1 text-l4-xs font-bold text-text-secondary transition hover:border-accent hover:text-accent-strong disabled:opacity-30"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={validPage === totalPages - 1}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
