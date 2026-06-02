import { qualityIssues } from "./quality-issues";

export const includedIssues = qualityIssues.filter((issue) => issue.includedInReport);

export const stats = {
  totalIssues: includedIssues.length,
  totalWaterVolume: includedIssues.reduce((sum, issue) => sum + (issue.waterVolume || 0), 0),
  quantifiedIssues: includedIssues.filter((issue) => issue.waterVolumeStatus.includes("已量化")).length,
  unquantifiedIssues: includedIssues.filter((issue) => issue.waterVolumeStatus.includes("暂无法量化")).length,
  noWaterImpact: includedIssues.filter((issue) => issue.waterVolumeStatus.includes("不涉及")).length,
};

export const problemTypeStats = Object.values(
  includedIssues.reduce<Record<string, { name: string; count: number; percentage: number }>>((acc, issue) => {
    acc[issue.problemType] ||= { name: issue.problemType, count: 0, percentage: 0 };
    acc[issue.problemType].count += 1;
    return acc;
  }, {}),
).map((item) => ({
  ...item,
  percentage: Math.round((item.count / includedIssues.length) * 100),
}));
