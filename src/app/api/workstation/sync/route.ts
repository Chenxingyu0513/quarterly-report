import { NextResponse } from "next/server";
import { syncFeishuData } from "@/lib/workstation";

export async function POST() {
  try {
    const result = await syncFeishuData();
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
