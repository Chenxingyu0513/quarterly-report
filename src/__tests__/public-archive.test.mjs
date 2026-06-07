import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { buildPublicArchive } from "../../scripts/lib/public-archive.mjs";

const tempDirs = [];

function fixture() {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "public-archive-"));
  tempDirs.push(rootDir);
  const sourceDir = path.join(rootDir, "data", "published-reports", "2026-q1");
  fs.mkdirSync(path.join(sourceDir, "images"), { recursive: true });
  fs.writeFileSync(path.join(sourceDir, "images", "1-0.jpg"), Buffer.from([1, 2, 3]));
  fs.writeFileSync(path.join(sourceDir, "report.pdf"), Buffer.from("%PDF-1.4\nfixture"));
  fs.writeFileSync(path.join(sourceDir, "meta.json"), JSON.stringify({
    period: "2026年第一季度",
    slug: "2026-q1",
    department: "质控部门",
    publishedAt: "2026-06-07T12:00:00.000Z",
  }));
  fs.writeFileSync(path.join(sourceDir, "report.json"), JSON.stringify({
    reportMeta: { reportPeriod: "2026年第一季度", reportDepartment: "质控部门" },
    includedIssues: [{
      id: 1,
      customerName: "示例客户",
      waterVolumeStatus: "涉及，已量化",
      waterVolume: 12,
      isKeyCase: true,
      isTypicalCase: false,
      photos: ["/api/reports/2026-q1/images/1-0.jpg"],
    }],
    typicalCases: [],
    typicalCasePages: [],
    problemTypeStats: [{ name: "错抄/误读", count: 1, percentage: 100 }],
    stats: { totalIssues: 1, totalWaterVolume: 12 },
  }));
  fs.writeFileSync(path.join(sourceDir, "ai-insights.json"), JSON.stringify({
    rootCauses: [{ title: "原因", desc: "描述" }],
    improvements: [{ title: "改进", desc: "强化复核闭环" }],
  }));
  return {
    rootDir,
    sourceDir: path.join(rootDir, "data", "published-reports"),
    reportDir: sourceDir,
    outputDir: path.join(rootDir, "dist"),
  };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("public archive builder", () => {
  it("builds a static read-only archive and rewrites image URLs", () => {
    const dirs = fixture();
    const result = buildPublicArchive(dirs);
    expect(result.reportCount).toBe(1);
    expect(fs.existsSync(path.join(dirs.outputDir, "reports", "2026-q1", "index.html"))).toBe(true);
    expect(fs.existsSync(path.join(dirs.outputDir, "archive-data", "2026-q1", "report.pdf"))).toBe(true);

    const report = JSON.parse(fs.readFileSync(
      path.join(dirs.outputDir, "archive-data", "2026-q1", "report.json"),
      "utf8",
    ));
    expect(report.includedIssues[0].photos[0])
      .toBe("/archive-data/2026-q1/images/1-0.jpg");
    expect(report.stats).toMatchObject({
      quantifiedIssues: 1,
      unquantifiedIssues: 0,
      noWaterImpact: 0,
    });

    const html = fs.readFileSync(
      path.join(dirs.outputDir, "reports", "2026-q1", "index.html"),
      "utf8",
    );
    expect(html).not.toContain("/api/");
    expect(html).not.toContain("WORKSTATION_PASSWORD");
  });

  it("rejects forbidden wording in chapter six", () => {
    const dirs = fixture();
    const aiPath = path.join(dirs.reportDir, "ai-insights.json");
    const ai = JSON.parse(fs.readFileSync(aiPath, "utf8"));
    ai.improvements[0].desc = "推送至计量部门处理";
    fs.writeFileSync(aiPath, JSON.stringify(ai));
    expect(() => buildPublicArchive(dirs)).toThrow("禁用措辞");
  });

  it("rejects missing image files", () => {
    const dirs = fixture();
    fs.rmSync(path.join(dirs.reportDir, "images", "1-0.jpg"));
    expect(() => buildPublicArchive(dirs)).toThrow("缺失 1 个图片文件");
  });
});
