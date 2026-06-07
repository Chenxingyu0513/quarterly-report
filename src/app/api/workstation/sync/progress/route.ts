import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const SYNC_PROGRESS_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "sync-progress.json");

export async function GET() {
  try {
    if (!fs.existsSync(SYNC_PROGRESS_PATH)) {
      return NextResponse.json({ running: false });
    }
    const content = fs.readFileSync(SYNC_PROGRESS_PATH, "utf-8");
    const data = JSON.parse(content);
    // Consider sync stale after 60 seconds without update
    const stale = Date.now() - new Date(data.updatedAt).getTime() > 60000;
    return NextResponse.json({ ...data, running: !stale && data.running });
  } catch {
    return NextResponse.json({ running: false });
  }
}
