import { describe, expect, it } from "vitest";
import { calculateReportStats, normalizeReportStats } from "@/lib/report-stats";

const issues = [
  { waterVolumeStatus: "涉及，已量化", waterVolume: 12 },
  { waterVolumeStatus: "涉及，暂无法量化", waterVolume: null },
  { waterVolumeStatus: "不涉及水量影响", waterVolume: null },
];

describe("report stats", () => {
  it("calculates complete water status statistics", () => {
    expect(calculateReportStats(issues)).toEqual({
      totalIssues: 3,
      totalWaterVolume: 12,
      quantifiedIssues: 1,
      unquantifiedIssues: 1,
      noWaterImpact: 1,
    });
  });

  it("repairs incomplete legacy statistics from issue details", () => {
    expect(normalizeReportStats({
      totalIssues: 3,
      totalWaterVolume: 12,
    }, issues)).toEqual({
      totalIssues: 3,
      totalWaterVolume: 12,
      quantifiedIssues: 1,
      unquantifiedIssues: 1,
      noWaterImpact: 1,
    });
  });

  it("keeps categories exhaustive for unknown legacy statuses", () => {
    const stats = calculateReportStats([{ waterVolumeStatus: "", waterVolume: null }]);
    expect(stats.unquantifiedIssues).toBe(1);
    expect(stats.quantifiedIssues + stats.unquantifiedIssues + stats.noWaterImpact)
      .toBe(stats.totalIssues);
  });
});
