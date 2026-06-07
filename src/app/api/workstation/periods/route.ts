import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const OUTPUT_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "src", "data", "quality-issues.ts");

export async function GET() {
  try {
    if (!fs.existsSync(OUTPUT_PATH)) {
      return NextResponse.json({ periods: [], error: "请先完成数据同步" });
    }

    const content = fs.readFileSync(OUTPUT_PATH, "utf-8");

    // Extract report periods from the quality issues file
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
