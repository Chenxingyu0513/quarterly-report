import "server-only";
import fs from "fs";
import path from "path";

const STATUS_PATH = path.join(process.cwd(), "data", "runtime", "publish-status.json");

export interface PublishStatusEntry {
  slug: string;
  period: string;
  success: boolean;
  failedStage?: string;
  error?: string;
  timestamp: string;
  previousVersionRestored?: boolean;
}

export function savePublishStatus(entry: PublishStatusEntry): void {
  const dir = path.dirname(STATUS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATUS_PATH, JSON.stringify(entry, null, 2), "utf-8");
}

export function getPublishStatus(): PublishStatusEntry | null {
  try {
    if (!fs.existsSync(STATUS_PATH)) return null;
    return JSON.parse(fs.readFileSync(STATUS_PATH, "utf-8"));
  } catch {
    return null;
  }
}

export function clearPublishStatus(): void {
  try {
    if (fs.existsSync(STATUS_PATH)) fs.unlinkSync(STATUS_PATH);
  } catch { /* ignore */ }
}

const PUBLISHED_DIR = path.join(process.cwd(), "data", "published-reports");
const SYNC_PROGRESS_PATH = path.join(process.cwd(), "data", "sync-progress.json");

export function cleanupStaleTemp(maxAgeHours = 24): { tmpCleaned: number; bakCleaned: number } {
  const cutoff = Date.now() - maxAgeHours * 60 * 60 * 1000;
  let tmpCleaned = 0;
  let bakCleaned = 0;

  try {
    if (!fs.existsSync(PUBLISHED_DIR)) return { tmpCleaned, bakCleaned };

    const entries = fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const isTmp = entry.name.startsWith(".tmp-");
      const isBak = entry.name.startsWith(".bak-");
      if (!isTmp && !isBak) continue;

      const dirPath = path.join(PUBLISHED_DIR, entry.name);
      try {
        const stat = fs.statSync(dirPath);
        if (stat.mtimeMs < cutoff) {
          fs.rmSync(dirPath, { recursive: true, force: true });
          if (isTmp) tmpCleaned++;
          else bakCleaned++;
        }
      } catch { /* skip unreadable entries */ }
    }
  } catch { /* ignore */ }

  return { tmpCleaned, bakCleaned };
}

export function cleanupStaleSyncProgress(maxAgeHours = 1): boolean {
  try {
    if (!fs.existsSync(SYNC_PROGRESS_PATH)) return false;
    const stat = fs.statSync(SYNC_PROGRESS_PATH);
    if (Date.now() - stat.mtimeMs > maxAgeHours * 60 * 60 * 1000) {
      fs.unlinkSync(SYNC_PROGRESS_PATH);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
