import { describe, it, expect } from "vitest";
import {
  checkForbiddenWording,
  checkCountConsistency,
  checkDuplicateContent,
  checkImprovementDepartmentNaming,
  runAllQualityChecks,
} from "@/lib/quality-checks";

describe("checkForbiddenWording", () => {
  it("passes clean text", () => {
    const results = checkForbiddenWording("建议加强数据核对流程，提升准确率。");
    expect(results.every((r) => r.passed)).toBe(true);
  });

  it("flags punishing language", () => {
    const results = checkForbiddenWording("建议严厉处理违规行为。");
    expect(results.some((r) => !r.passed && r.message.includes("惩罚性表述"))).toBe(true);
  });

  it("flags 必须 wording", () => {
    const results = checkForbiddenWording("各部门必须立即整改。");
    expect(results.some((r) => !r.passed && r.message.includes("语气过强"))).toBe(true);
  });

  it("flags absolute wording", () => {
    const results = checkForbiddenWording("所有客服区都存在此问题。");
    expect(results.some((r) => !r.passed && r.message.includes("绝对化表述"))).toBe(true);
  });

  it("flags department blame wording (质控)", () => {
    const results = checkForbiddenWording("质控部门在安装过程中存在疏忽。");
    expect(results.some((r) => !r.passed && r.message.includes("质控部门不承担"))).toBe(true);
  });

  it("returns passed result when no forbidden patterns", () => {
    const results = checkForbiddenWording("建议优化数据校对流程。");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].passed).toBe(true);
  });
});

describe("checkCountConsistency", () => {
  it("passes when counts match and reasonable", () => {
    const rootCauses = [{ title: "a", desc: "a" }, { title: "b", desc: "b" }, { title: "c", desc: "c" }];
    const improvements = [{ title: "a", desc: "a" }, { title: "b", desc: "b" }, { title: "c", desc: "c" }];
    const results = checkCountConsistency(rootCauses, improvements, 10);
    expect(results.every((r) => r.passed)).toBe(true);
  });

  it("flags count mismatch", () => {
    const results = checkCountConsistency([{ title: "a", desc: "a" }], [{ title: "b", desc: "b" }, { title: "c", desc: "c" }], 5);
    expect(results.some((r) => !r.passed && r.check === "count_consistency")).toBe(true);
  });

  it("flags too few root causes", () => {
    const results = checkCountConsistency([{ title: "a", desc: "a" }], [{ title: "b", desc: "b" }], 10);
    expect(results.some((r) => !r.passed && r.message.includes("不足以覆盖"))).toBe(true);
  });

  it("warns on too many root causes", () => {
    const items = Array.from({ length: 11 }, (_, i) => ({ title: `item ${i}`, desc: `desc ${i}` }));
    const results = checkCountConsistency(items, items, 20);
    expect(results.some((r) => !r.passed && r.severity === "warning" && r.message.includes("精简"))).toBe(true);
  });
});

describe("checkDuplicateContent", () => {
  it("passes unique content", () => {
    const items = [
      { title: "数据核对不准确", desc: "抄表数据与系统记录存在差异" },
      { title: "设备老化问题", desc: "部分计量设备超期服役" },
    ];
    const results = checkDuplicateContent(items, "共性问题");
    expect(results.every((r) => r.passed)).toBe(true);
  });

  it("flags very similar content", () => {
    const items = [
      { title: "数据核对不准确", desc: "抄表数据与系统记录存在差异需要核实" },
      { title: "数据核对不准确问题", desc: "抄表数据与系统记录差异需核实确认" },
    ];
    const results = checkDuplicateContent(items, "共性问题");
    expect(results.some((r) => !r.passed)).toBe(true);
  });
});

describe("checkImprovementDepartmentNaming", () => {
  it("rejects concrete department names in chapter 6", () => {
    const results = checkImprovementDepartmentNaming([
      { title: "跟踪验收进度", desc: "将清单推送至计量部门协调验收。" },
    ]);
    expect(results.some((result) => !result.passed)).toBe(true);
  });

  it("accepts neutral responsibility wording", () => {
    const results = checkImprovementDepartmentNaming([
      { title: "跟踪验收进度", desc: "将清单按职责转办，并持续记录反馈结果。" },
    ]);
    expect(results.every((result) => result.passed)).toBe(true);
  });
});

describe("runAllQualityChecks", () => {
  it("passes valid insights", () => {
    const report = runAllQualityChecks(
      {
        rootCauses: [
          { title: "数据核对不准确", desc: "部分抄表数据与系统记录不一致" },
          { title: "设备老化影响计量", desc: "老旧计量设备需逐步更换" },
          { title: "沟通流程不畅通", desc: "部门间信息传递存在滞后" },
        ],
        improvements: [
          { title: "加强数据核对机制", desc: "建立双人复核制度" },
          { title: "推进设备更新计划", desc: "制定计量设备更换时间表" },
          { title: "优化沟通流程", desc: "建立定期信息同步机制" },
        ],
      },
      { caseCount: 15 },
    );
    expect(report.passed).toBe(true);
  });

  it("fails on forbidden wording", () => {
    const report = runAllQualityChecks(
      {
        rootCauses: [{ title: "测试", desc: "严厉处理违规行为" }],
        improvements: [{ title: "测试", desc: "建议优化流程" }],
      },
      { caseCount: 1 },
    );
    expect(report.passed).toBe(false);
  });

  it("fails on count mismatch", () => {
    const report = runAllQualityChecks(
      {
        rootCauses: [{ title: "原因1", desc: "描述1" }],
        improvements: [{ title: "改进1", desc: "描述1" }, { title: "改进2", desc: "描述2" }],
      },
      { caseCount: 5 },
    );
    expect(report.passed).toBe(false);
  });

  it("returns summary text", () => {
    const report = runAllQualityChecks(
      {
        rootCauses: [{ title: "原因1", desc: "描述1" }, { title: "原因2", desc: "描述2" }],
        improvements: [{ title: "改进1", desc: "描述1" }, { title: "改进2", desc: "描述2" }],
      },
      { caseCount: 5 },
    );
    expect(report.summary).toBeTruthy();
    expect(typeof report.summary).toBe("string");
  });
});
