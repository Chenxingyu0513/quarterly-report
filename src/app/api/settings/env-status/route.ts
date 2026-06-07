import { NextResponse } from "next/server";

const ALL_VARS = [
  "FEISHU_APP_ID", "FEISHU_APP_SECRET", "FEISHU_APP_TOKEN", "FEISHU_TABLE_ID",
  "DEEPSEEK_API_KEY",
  "DATABASE_URL",
  "ORACLE_USER", "ORACLE_PASSWORD", "ORACLE_DSN",
  "WORKSTATION_PASSWORD", "AUTH_SECRET",
  "PUBLISH_BASE_URL",
] as const;

export async function GET() {
  const vars = ALL_VARS.map((name) => ({
    name,
    configured: !!process.env[name],
  }));

  const total = vars.length;
  const configured = vars.filter((v) => v.configured).length;

  return NextResponse.json({ vars, total, configured });
}
