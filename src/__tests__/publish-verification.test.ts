import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { runAcceptanceChecks } from "@/lib/publish-verification";

const tempDirs: string[] = [];

function createSnapshot(options: { includeMeta?: boolean; imageCount?: number; photoRefs?: number } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quarterly-report-"));
  tempDirs.push(dir);
  const imageCount = options.imageCount ?? 2;
  const photoRefs = options.photoRefs ?? 2;

  fs.mkdirSync(path.join(dir, "images"));
  for (let i = 0; i < imageCount; i++) {
    fs.writeFileSync(path.join(dir, "images", `${i}.png`), Buffer.from([1, 2, 3]));
  }
  fs.writeFileSync(path.join(dir, "report.pdf"), Buffer.from([1, 2, 3]));
  fs.writeFileSync(path.join(dir, "report.json"), JSON.stringify({
    includedIssues: [{ photos: Array.from({ length: photoRefs }, (_, i) => `/images/${i}.png`) }],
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

  it("fails when image files and references differ", async () => {
    const report = await runAcceptanceChecks(createSnapshot({ imageCount: 1, photoRefs: 2 }));
    expect(report.passed).toBe(false);
  });
});
