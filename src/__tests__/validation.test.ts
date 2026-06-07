import { describe, it, expect } from "vitest";
import { LoginBody, AiInsightsBody, CaseSelection, WorkstationCasesBody, RollbackBody, SettingsBody } from "@/lib/validation";

describe("LoginBody", () => {
  it("accepts valid password", () => {
    expect(LoginBody.safeParse({ password: "my-password" }).success).toBe(true);
  });

  it("rejects empty password", () => {
    const result = LoginBody.safeParse({ password: "" });
    expect(result.success).toBe(false);
  });

  it("rejects missing password", () => {
    const result = LoginBody.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe("AiInsightsBody", () => {
  const validPayload = {
    rootCauses: [{ title: "原因1", desc: "描述1" }],
    improvements: [{ title: "改进1", desc: "描述1" }],
  };

  it("accepts valid payload", () => {
    expect(AiInsightsBody.safeParse(validPayload).success).toBe(true);
  });

  it("accepts payload with optional fields", () => {
    expect(AiInsightsBody.safeParse({ ...validPayload, reportPeriod: "2026-Q1", action: "confirm" }).success).toBe(true);
  });

  it("rejects empty rootCauses", () => {
    const result = AiInsightsBody.safeParse({ ...validPayload, rootCauses: [] });
    expect(result.success).toBe(false);
  });

  it("rejects empty improvements", () => {
    const result = AiInsightsBody.safeParse({ ...validPayload, improvements: [] });
    expect(result.success).toBe(false);
  });

  it("rejects missing title in rootCause", () => {
    const result = AiInsightsBody.safeParse({ rootCauses: [{ desc: "no title" }], improvements: [{ title: "t", desc: "d" }] });
    expect(result.success).toBe(false);
  });

  it("rejects invalid action", () => {
    const result = AiInsightsBody.safeParse({ ...validPayload, action: "invalid" });
    expect(result.success).toBe(false);
  });
});

describe("CaseSelection", () => {
  it("accepts valid selection with number id", () => {
    expect(CaseSelection.safeParse({ id: 123, isIncluded: true, isKeyCase: false, isTypical: true }).success).toBe(true);
  });

  it("accepts valid selection with string id", () => {
    expect(CaseSelection.safeParse({ id: "abc", isIncluded: true, isKeyCase: false, isTypical: false }).success).toBe(true);
  });

  it("rejects missing isKeyCase", () => {
    const result = CaseSelection.safeParse({ id: 1, isIncluded: true, isTypical: false });
    expect(result.success).toBe(false);
  });
});

describe("WorkstationCasesBody", () => {
  it("accepts valid body", () => {
    expect(WorkstationCasesBody.safeParse({ reportPeriod: "2026-Q1", selectedCases: [{ id: 1, isIncluded: true, isKeyCase: false, isTypical: true }] }).success).toBe(true);
  });

  it("rejects empty selectedCases", () => {
    const result = WorkstationCasesBody.safeParse({ reportPeriod: "2026-Q1", selectedCases: [] });
    expect(result.success).toBe(false);
  });

  it("rejects missing reportPeriod", () => {
    const result = WorkstationCasesBody.safeParse({ selectedCases: [{ id: 1, isIncluded: true, isKeyCase: false, isTypical: true }] });
    expect(result.success).toBe(false);
  });
});

describe("RollbackBody", () => {
  it("accepts valid slug", () => {
    expect(RollbackBody.safeParse({ slug: "2026-q1" }).success).toBe(true);
  });

  it("rejects empty slug", () => {
    const result = RollbackBody.safeParse({ slug: "" });
    expect(result.success).toBe(false);
  });
});

describe("SettingsBody", () => {
  it("accepts valid settings", () => {
    expect(SettingsBody.safeParse({ defaultReportDepartment: "质控部", specialWorkPhotoRoot: "/photos", interfaceDensity: "comfortable", reduceMotion: false }).success).toBe(true);
  });

  it("rejects invalid interfaceDensity", () => {
    const result = SettingsBody.safeParse({ defaultReportDepartment: "质控部", specialWorkPhotoRoot: "/photos", interfaceDensity: "ultra", reduceMotion: false });
    expect(result.success).toBe(false);
  });

  it("rejects empty department", () => {
    const result = SettingsBody.safeParse({ defaultReportDepartment: "", specialWorkPhotoRoot: "/photos", interfaceDensity: "compact", reduceMotion: true });
    expect(result.success).toBe(false);
  });
});
