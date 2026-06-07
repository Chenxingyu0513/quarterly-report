import { describe, expect, it } from "vitest";
import { formatReportPeriod } from "@/lib/report-period";

describe("formatReportPeriod", () => {
  it("converts common quarter slugs to Chinese", () => {
    expect(formatReportPeriod("2026-q1")).toBe("2026年第一季度");
    expect(formatReportPeriod("2020-Q1")).toBe("2020年第一季度");
    expect(formatReportPeriod("2026Q4")).toBe("2026年第四季度");
  });

  it("keeps an existing Chinese period unchanged", () => {
    expect(formatReportPeriod("2026年第一季度")).toBe("2026年第一季度");
  });
});
