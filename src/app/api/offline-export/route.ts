import { NextRequest, NextResponse } from "next/server";
import { generateOfflinePackage } from "@/lib/offline-export";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { slug?: unknown };
    if (typeof body.slug !== "string") {
      return NextResponse.json({ error: "缺少汇报标识" }, { status: 400 });
    }
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const protocol = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "");
    const baseUrl = host ? `${protocol}://${host}` : request.nextUrl.origin;
    const result = await generateOfflinePackage(body.slug, baseUrl);
    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "离线包生成失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
