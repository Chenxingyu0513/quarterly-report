export interface InsightItem {
  title: string;
  desc: string;
}

export interface InsightsData {
  rootCauses: InsightItem[];
  improvements: InsightItem[];
}
