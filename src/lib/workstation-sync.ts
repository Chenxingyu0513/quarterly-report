import fs from "fs";
import path from "path";
import { exec } from "child_process";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const SYNC_PROGRESS_PATH = path.join(ROOT, "data", "sync-progress.json");

function writeSyncProgress(data: { running: boolean; phase?: string; caseCount?: number; error?: string }) {
  try {
    fs.mkdirSync(path.dirname(SYNC_PROGRESS_PATH), { recursive: true });
    fs.writeFileSync(SYNC_PROGRESS_PATH, JSON.stringify({ ...data, updatedAt: new Date().toISOString() }), "utf-8");
  } catch { /* non-critical */ }
}

export async function syncFeishuData(): Promise<{
  success: boolean;
  caseCount?: number;
  keyCases?: number;
  typicalCases?: number;
  error?: string;
}> {
  writeSyncProgress({ running: true, phase: "正在从飞书同步数据..." });
  return new Promise((resolve) => {
    const proc = exec(
      "node scripts/sync-feishu.mjs",
      { cwd: ROOT },
      (error: Error | null, stdout: string, stderr: string) => {
        writeSyncProgress({ running: false });
        if (error) {
          writeSyncProgress({ running: false, error: stderr || "同步失败" });
          resolve({
            success: false,
            error: stderr || "同步失败",
          });
        } else {
          const caseMatch = stdout.match(/总案例数：(\d+)/);
          const keyMatch = stdout.match(/重点案例数：(\d+)/);
          const typicalMatch = stdout.match(/典型案例数：(\d+)/);
          const count = caseMatch ? parseInt(caseMatch[1]) : 0;

          writeSyncProgress({ running: false, phase: "解析完成", caseCount: count });
          resolve({
            success: true,
            caseCount: count,
            keyCases: keyMatch ? parseInt(keyMatch[1]) : 0,
            typicalCases: typicalMatch ? parseInt(typicalMatch[1]) : 0,
          });
        }
      }
    );
    const interval = setInterval(() => {
      try {
        if (!proc.killed) {
          writeSyncProgress({ running: true, phase: "同步进行中..." });
        } else {
          clearInterval(interval);
        }
      } catch { clearInterval(interval); }
    }, 5000);
  });
}
