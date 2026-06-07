import { describe, it, expect } from "vitest";
import { parseQualityIssues } from "@/lib/workstation-data";

describe("parseQualityIssues", () => {
  const mockContent = `
export const qualityIssues: QualityIssue[] = [
  {
    id: 1,
    area: "城东客服区",
    registrationNumber: "REG001",
    customerName: "张三",
    problemType: "抄表异常",
    waterVolumeStatus: "偏高",
    waterVolume: 250,
    description: "连续三个月用水量异常偏高",
    photos: ["/api/feishu-media/photo-a", "/api/feishu-media/photo-b"],
    includedInReport: true,
    reportPeriod: "2026-Q1",
    isKeyCase: true,
    isTypicalCase: false,
    displayOrder: 1,
    reportChapter: "重点案例",
    reviewDate: "2026-03-15",
    handlingStatus: "已核实",
    installationAddress: "城东区解放路10号",
  },
  {
    id: 2,
    area: "城西客服区",
    registrationNumber: "REG002",
    customerName: "李四",
    problemType: "水量异常",
    waterVolumeStatus: "偏低",
    waterVolume: null,
    description: "用水量异常偏低，疑似表计故障",
    photos: [],
    includedInReport: false,
    reportPeriod: "2026-Q1",
    isKeyCase: false,
    isTypicalCase: true,
    displayOrder: null,
    reportChapter: "典型案例",
    reviewDate: "2026-03-20",
    handlingStatus: "待处理",
    installationAddress: "城西区建设路5号",
  },
];
`.trim();

  it("parses all issues", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues).toHaveLength(2);
  });

  it("extracts basic fields", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[0].id).toBe(1);
    expect(issues[0].area).toBe("城东客服区");
    expect(issues[0].customerName).toBe("张三");
    expect(issues[0].problemType).toBe("抄表异常");
  });

  it("extracts boolean flags", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[0].includedInReport).toBe(true);
    expect(issues[0].isKeyCase).toBe(true);
    expect(issues[0].isTypicalCase).toBe(false);
    expect(issues[1].includedInReport).toBe(false);
    expect(issues[1].isKeyCase).toBe(false);
    expect(issues[1].isTypicalCase).toBe(true);
  });

  it("extracts numeric fields", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[0].waterVolume).toBe(250);
    expect(issues[0].displayOrder).toBe(1);
  });

  it("handles null numeric fields", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[1].waterVolume).toBeNull();
    expect(issues[1].displayOrder).toBeNull();
  });

  it("extracts string fields", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[0].reportChapter).toBe("重点案例");
    expect(issues[0].reviewDate).toBe("2026-03-15");
    expect(issues[0].handlingStatus).toBe("已核实");
    expect(issues[1].installationAddress).toBe("城西区建设路5号");
  });

  it("returns empty array for content with no matches", () => {
    const issues = parseQualityIssues("export const foo = 'bar';");
    expect(issues).toHaveLength(0);
  });

  it("returns empty array for empty string", () => {
    const issues = parseQualityIssues("");
    expect(issues).toHaveLength(0);
  });

  it("extracts reportPeriod", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[0].reportPeriod).toBe("2026-Q1");
    expect(issues[1].reportPeriod).toBe("2026-Q1");
  });

  it("extracts photo arrays", () => {
    const issues = parseQualityIssues(mockContent);
    expect(issues[0].photos).toEqual([
      "/api/feishu-media/photo-a",
      "/api/feishu-media/photo-b",
    ]);
    expect(issues[1].photos).toEqual([]);
  });
});
