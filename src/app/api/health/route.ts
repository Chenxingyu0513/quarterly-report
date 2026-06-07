import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import fs from "fs";
import path from "path";
import os from "os";

const DATA_DIR = path.join(process.cwd(), "data");
const PUBLISHED_DIR = path.join(DATA_DIR, "published-reports");
const BACKUPS_DIR = path.join(DATA_DIR, "backups");

export async function GET() {
  const checks: Record<string, string> = {};
  let allOk = true;

  // Database connectivity
  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch {
    checks.database = "error";
    allOk = false;
  }

  // Data directory exists
  try {
    if (!fs.existsSync(DATA_DIR)) {
      checks.data_dir = "missing";
      allOk = false;
    } else {
      checks.data_dir = "ok";
    }
  } catch {
    checks.data_dir = "error";
    allOk = false;
  }

  // Disk writable
  try {
    const tmpFile = path.join(DATA_DIR, ".health-check-write-test");
    fs.writeFileSync(tmpFile, String(Date.now()), "utf-8");
    fs.unlinkSync(tmpFile);
    checks.disk_writable = "ok";
  } catch {
    checks.disk_writable = "error";
    allOk = false;
  }

  // Archive directory
  try {
    if (!fs.existsSync(PUBLISHED_DIR)) {
      checks.archive_dir = "empty";
    } else {
      const dirs = fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("."));
      checks.archive_dir = `${dirs.length} versions`;
    }
  } catch {
    checks.archive_dir = "error";
    allOk = false;
  }

  // Backups directory
  try {
    if (!fs.existsSync(BACKUPS_DIR)) {
      checks.backups_dir = "missing";
    } else {
      const files = fs.readdirSync(BACKUPS_DIR).filter((f) => !f.startsWith("."));
      checks.backups_dir = `${files.length} files`;
    }
  } catch {
    checks.backups_dir = "error";
  }

  // Memory
  try {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const pct = Math.round((freeMem / totalMem) * 100);
    checks.memory = `${pct}% free`;
  } catch {
    checks.memory = "unknown";
  }

  return NextResponse.json(
    {
      status: allOk ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      checks,
    },
    {
      status: allOk ? 200 : 503,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    },
  );
}
