import "server-only";
import fs from "fs";
import path from "path";

const AUDIT_LOG_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "audit-log.json");
const MAX_ENTRIES = 500;

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  operator: string;
  details: string;
  result: "success" | "error";
  errorMessage?: string;
  reportPeriod?: string;
}

function readLog(): AuditEntry[] {
  try {
    if (!fs.existsSync(AUDIT_LOG_PATH)) return [];
    return JSON.parse(fs.readFileSync(AUDIT_LOG_PATH, "utf-8"));
  } catch {
    return [];
  }
}

function writeLog(entries: AuditEntry[]): void {
  const dir = path.dirname(AUDIT_LOG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(AUDIT_LOG_PATH, JSON.stringify(entries, null, 2), "utf-8");
}

export function getAuditLog(limit = 100, offset = 0): { entries: AuditEntry[]; total: number } {
  const all = readLog();
  return {
    total: all.length,
    entries: all.slice(offset, offset + limit),
  };
}

export function addAuditLog(entry: Omit<AuditEntry, "id" | "timestamp">): AuditEntry {
  const log = readLog();
  const newEntry: AuditEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
  };
  log.unshift(newEntry);
  // Keep only MAX_ENTRIES most recent
  if (log.length > MAX_ENTRIES) log.length = MAX_ENTRIES;
  writeLog(log);
  return newEntry;
}
