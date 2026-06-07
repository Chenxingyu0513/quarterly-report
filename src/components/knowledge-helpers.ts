// ── Helpers ───────────────────────────────────────────────────

export const ICON_MAP: Record<string, string> = {
  book: "\u{1F4D6}", building: "\u{1F3E2}", clipboard: "\u{1F4CB}", flag: "\u{1F3F3}",
  exclamation: "⚠", droplet: "\u{1F4A7}", calculator: "\u{1F5A9}",
  ruler: "\u{1F4CF}", pen: "✏", chart: "\u{1F4CA}",
};

export const STATUS_UI: Record<string, { label: string; class: string }> = {
  draft: { label: "草稿", class: "bg-yellow-500/20 text-yellow-400" },
  review: { label: "待审核", class: "bg-blue-500/20 text-blue-400" },
  published: { label: "已发布", class: "bg-emerald-500/20 text-emerald-400" },
  retired: { label: "已停用", class: "bg-gray-500/20 text-gray-400" },
};

export const RISK_UI: Record<string, { label: string; class: string }> = {
  high: { label: "高风险", class: "bg-red-500/20 text-red-400" },
  medium: { label: "中风险", class: "bg-orange-500/20 text-orange-400" },
  low: { label: "低风险", class: "bg-sky-500/20 text-sky-400" },
};
