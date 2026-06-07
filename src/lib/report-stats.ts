export interface ReportIssueForStats {
  waterVolumeStatus?: unknown;
  waterVolume?: unknown;
}

export interface NormalizedReportStats {
  totalIssues: number;
  totalWaterVolume: number;
  quantifiedIssues: number;
  unquantifiedIssues: number;
  noWaterImpact: number;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function calculateReportStats(
  issues: ReportIssueForStats[],
): NormalizedReportStats {
  let totalWaterVolume = 0;
  let quantifiedIssues = 0;
  let unquantifiedIssues = 0;
  let noWaterImpact = 0;

  for (const issue of issues) {
    const status = typeof issue.waterVolumeStatus === "string"
      ? issue.waterVolumeStatus
      : "";
    const waterVolume = finiteNumber(issue.waterVolume);

    if (waterVolume !== null) totalWaterVolume += waterVolume;

    if (status.includes("不涉及")) {
      noWaterImpact++;
    } else if (status.includes("已量化")) {
      quantifiedIssues++;
    } else {
      // 历史数据中的“暂无法量化”及未知空值均归入无法量化，保证分类完备。
      unquantifiedIssues++;
    }
  }

  return {
    totalIssues: issues.length,
    totalWaterVolume,
    quantifiedIssues,
    unquantifiedIssues,
    noWaterImpact,
  };
}

export function normalizeReportStats(
  stats: Partial<NormalizedReportStats> | null | undefined,
  issues: ReportIssueForStats[],
): NormalizedReportStats {
  if (issues.length > 0) {
    return calculateReportStats(issues);
  }

  return {
    totalIssues: finiteNumber(stats?.totalIssues) ?? 0,
    totalWaterVolume: finiteNumber(stats?.totalWaterVolume) ?? 0,
    quantifiedIssues: finiteNumber(stats?.quantifiedIssues) ?? 0,
    unquantifiedIssues: finiteNumber(stats?.unquantifiedIssues) ?? 0,
    noWaterImpact: finiteNumber(stats?.noWaterImpact) ?? 0,
  };
}
