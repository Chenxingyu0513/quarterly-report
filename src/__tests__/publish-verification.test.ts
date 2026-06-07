import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { runAcceptanceChecks } from "@/lib/publish-verification";

const tempDirs: string[] = [];

function createSnapshot(options: { includeMeta?: boolean; imageCount?: number; photoRefs?: number; photos?: string[] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quarterly-report-"));
  tempDirs.push(dir);
  const imageCount = options.imageCount ?? (options.photos ? 1 : 2);
  const photoRefs = options.photoRefs ?? 2;

  fs.mkdirSync(path.join(dir, "images"));
  for (let i = 0; i < imageCount; i++) {
    fs.writeFileSync(path.join(dir, "images", `${i}.png`), Buffer.from([1, 2, 3]));
  }
  fs.writeFileSync(path.join(dir, "report.pdf"), Buffer.from([1, 2, 3]));
  const photos = options.photos || Array.from({ length: photoRefs }, (_, i) => `/images/${i}.png`);
  fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify({
    includedIssues: [{
      photos,
      waterVolumeStatus: "涉及，已量化",
      waterVolume: 12,
    }],
    stats: {
      totalIssues: 1,
      totalWaterVolume: 12,
      quantifiedIssues: 1,
      unquantifiedIssues: 0,
      noWaterImpact: 0,
    },
  }));
  fs.writeFileSync(path.join(dir, "ai-insights.json"), JSON.stringify({
    rootCauses: [{ title: "原因", desc: "描述" }],
    improvements: [{ title: "措施", desc: "描述" }],
  }));
  if (options.includeMeta !== false) {
    fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ stats: { total: 1 } }));
  }

  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("runAcceptanceChecks", () => {
  it("passes a complete snapshot", async () => {
    const report = await runAcceptanceChecks(createSnapshot());
    expect(report.passed).toBe(true);
  });

  it("fails when meta.json is missing", async () => {
    const report = await runAcceptanceChecks(createSnapshot({ includeMeta: false }));
    expect(report.passed).toBe(false);
  });

  it("fails when no images are published", async () => {
    const report = await runAcceptanceChecks(createSnapshot({ imageCount: 0, photoRefs: 0 }));
    expect(report.passed).toBe(false);
  });

  it("fails when image files and references differ (missing file)", async () => {
    const report = await runAcceptanceChecks(createSnapshot({ imageCount: 1, photoRefs: 2 }));
    expect(report.passed).toBe(false);
  });

  it("passes when two photo refs reference the same image file (dedup)", async () => {
    const dir = createSnapshot({ imageCount: 1, photos: ["/images/0.png", "/images/0.png"] });
    const report = await runAcceptanceChecks(dir);
    expect(report.passed).toBe(true);
    const dedupCheck = report.checks.find((c) => c.name === "image_reference_count");
    expect(dedupCheck).toBeDefined();
    expect(dedupCheck!.passed).toBe(true);
    expect(dedupCheck!.message).toContain("去重 1");
  });

  it("fails when referenced image file is missing (orphan would pass but ref missing)", async () => {
    // Test orphan case: more image files than referenced
    const dir2 = createSnapshot({ imageCount: 2, photos: ["/images/0.png"] });
    const report2 = await runAcceptanceChecks(dir2);
    expect(report2.passed).toBe(false);
    const orphanCheck = report2.checks.find((c) => c.name === "image_reference_count");
    expect(orphanCheck).toBeDefined();
    expect(orphanCheck!.passed).toBe(false);
    expect(orphanCheck!.message).toContain("孤立");
  });

  it("fails when water status statistics are missing", async () => {
    const dir = createSnapshot();
    const reportPath = path.join(dir, "report.json");
    const reportJson = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    delete reportJson.stats.quantifiedIssues;
    fs.writeFileSync(reportPath, JSON.stringify(reportJson));

    const report = await runAcceptanceChecks(dir);
    expect(report.passed).toBe(false);
    expect(report.checks.find((check) => check.name === "water_status_stats")?.passed).toBe(false);
  });
});
