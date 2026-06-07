import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

export async function GET() {
  const checks: Record<string, string> = {};
  let allOk = true;

  // Database check
  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch {
    checks.database = "error";
    allOk = false;
  }

  // Filesystem check
  try {
    const fs = await import("fs");
    const dataDir = /* turbopackIgnore: true */ process.cwd() + "/data";
    const exists = fs.existsSync(dataDir);
    checks.filesystem = exists ? "ok" : "missing_data_dir";
    if (!exists) allOk = false;
  } catch {
    checks.filesystem = "error";
    allOk = false;
  }

  return NextResponse.json({
    status: allOk ? "healthy" : "degraded",
    timestamp: new Date().toISOString(),
    checks,
  });
}
