const QUARTER_NAMES = ["", "一", "二", "三", "四"];

export function formatReportPeriod(period?: string | null): string {
  if (!period) return "";

  const normalized = period.trim();
  const match = normalized.match(/^(\d{4})\s*[-/]?\s*[Qq]\s*([1-4])$/);
  if (!match) return normalized;

  return `${match[1]}年第${QUARTER_NAMES[Number(match[2])]}季度`;
}
