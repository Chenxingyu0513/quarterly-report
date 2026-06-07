import { NextRequest, NextResponse } from "next/server";
import { getAuditLog } from "@/lib/audit-log";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(parseInt(searchParams.get("limit") || "100", 10), 200);
  const offset = Math.max(parseInt(searchParams.get("offset") || "0", 10), 0);
  return NextResponse.json(getAuditLog(limit, offset));
}
