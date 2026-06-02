import { NextRequest, NextResponse } from "next/server";
import { rollbackPublish } from "@/lib/workstation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { slug } = body;

    if (!slug || typeof slug !== "string") {
      return NextResponse.json(
        { success: false, error: "缺少 slug 参数" },
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }

    const result = rollbackPublish(slug);

    return NextResponse.json(result, {
      status: result.success ? 200 : 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
