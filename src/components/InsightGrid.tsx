"use client";

import { useState, useMemo } from "react";

export interface InsightItem {
  title: string;
  desc: string;
}

interface InsightGridProps {
  items: InsightItem[];
  /** Maximum description lines via line-clamp. If omitted, adapts to item count. */
  descClamp?: number;
  /** Starting index for numbering (default 0, so first card = 1) */
  startIndex?: number;
  /** Print mode: render all pages as separate blocks (no interactive controls) */
  printMode?: boolean;
}

/** How many items fit on one page before paginating */
const MAX_PER_PAGE = 4;

/** Dynamic descClamp based on item count — fewer items = more lines allowed */
function getDefaultClamp(count: number): number {
  if (count <= 2) return 8;
  if (count === 3) return 5;
  return 4;
}

function getGridClass(count: number): string {
  if (count <= 1) return "insight-grid-single grid grid-cols-1 gap-4";
  if (count === 2) return "grid grid-cols-2 gap-4";
  if (count === 3) return "insight-grid-3";
  return "grid grid-cols-2 gap-4";
}

/** Static class map for line-clamp (Tailwind v4 purges dynamic class names) */
const DESC_CLAMP: Record<number, string> = {
  1: "line-clamp-1",
  2: "line-clamp-2",
  3: "line-clamp-3",
  4: "line-clamp-4",
  5: "line-clamp-5",
  6: "line-clamp-6",
  7: "line-clamp-7",
  8: "line-clamp-8",
};

/** Split an array into chunks of `size` */
function chunk<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

/** Single page grid — shared by interactive and print modes */
function PageGrid({
  items,
  offset,
  gridClass,
  descClamp,
}: {
  items: InsightItem[];
  offset: number;
  gridClass: string;
  descClamp: number;
}) {
  return (
    <div className={gridClass}>
      {items.map((item, idx) => (
        <div key={offset + idx} className="insight-card reveal" style={{ animationDelay: `${idx * 80}ms` }}>
          <div className="flex items-start gap-3">
            <div className="insight-number">{String(offset + idx + 1).padStart(2, "0")}</div>
            <div className="min-w-0">
              <div className="insight-title">{item.title}</div>
              <div className={`insight-desc ${DESC_CLAMP[descClamp] ?? "line-clamp-3"}`}>{item.desc}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function InsightGrid({ items, descClamp, startIndex = 0, printMode }: InsightGridProps) {
  const [page, setPage] = useState(0);

  const pages = useMemo(() => chunk(items, MAX_PER_PAGE), [items]);
  const effectiveClamp = descClamp ?? getDefaultClamp(items.length);

  // ── Print mode: render every page block at once, each avoids page-break ──
  if (printMode) {
    if (pages.length <= 1) {
      return (
        <PageGrid
          items={pages[0] ?? []}
          offset={startIndex}
          gridClass={getGridClass((pages[0] ?? []).length)}
          descClamp={effectiveClamp}
        />
      );
    }

    return (
      <div className="flex flex-col gap-8">
        {pages.map((pageItems, i) => (
          <div key={i} style={{ pageBreakInside: "avoid" }}>
            <PageGrid
              items={pageItems}
              offset={startIndex + i * MAX_PER_PAGE}
              gridClass={getGridClass(pageItems.length)}
              descClamp={effectiveClamp}
            />
          </div>
        ))}
      </div>
    );
  }

  // ── Interactive mode: single page with pagination controls ──
  const currentItems = pages[page] ?? [];
  const totalPages = pages.length;
  const gridClass = getGridClass(currentItems.length);

  return (
    <div className="flex flex-col gap-4">
      <PageGrid
        items={currentItems}
        offset={startIndex + page * MAX_PER_PAGE}
        gridClass={gridClass}
        descClamp={effectiveClamp}
      />

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            className="rounded-full border border-border-strong px-3 py-1 text-xs font-bold text-text-secondary transition hover:border-accent hover:text-accent-strong disabled:opacity-30"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            ‹
          </button>
          <div className="flex gap-1.5">
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`h-2 w-2 rounded-full transition ${
                  i === page ? "bg-accent" : "bg-white/30 hover:bg-white/50"
                }`}
                onClick={() => setPage(i)}
                aria-label={`第 ${i + 1} 页`}
              />
            ))}
          </div>
          <button
            type="button"
            className="rounded-full border border-border-strong px-3 py-1 text-xs font-bold text-text-secondary transition hover:border-accent hover:text-accent-strong disabled:opacity-30"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page === totalPages - 1}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
