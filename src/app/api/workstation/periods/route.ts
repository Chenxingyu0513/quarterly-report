import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const RUNTIME_QUALITY_PATH = path.join(ROOT, "data", "runtime", "quality-issues.json");

export async function GET() {
  try {
    // Prefer runtime JSON
    if (fs.existsSync(RUNTIME_QUALITY_PATH)) {
      const cases: Array<{ reportPeriod?: string }> =
        JSON.parse(fs.readFileSync(RUNTIME_QUALITY_PATH, "utf-8"));
      const periods = new Set<string>();
      for (const c of cases) {
        if (c.reportPeriod) periods.add(c.reportPeriod);
      }
      return NextResponse.json({ periods: [...periods].sort() });
    }

    if (!fs.existsSync(OUTPUT_PATH)) {
      return NextResponse.json({ periods: [], error: "请先完成数据同步" });
    }

    const content = fs.readFileSync(OUTPUT_PATH, "utf-8");
    const periodMatches = content.matchAll(/reportPeriod:\s*"([^"]*)"/g);
    const periods = new Set<string>();

    for (const match of periodMatches) {
      if (match[1]) periods.add(match[1]);
    }

    return NextResponse.json({
      periods: [...periods].sort(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
