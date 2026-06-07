import { NextRequest, NextResponse } from "next/server";
import { getEntryVersion } from "@/lib/knowledge-base";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string; versionId: string }> },
) {
  try {
    const { versionId } = await params;
    const version = await getEntryVersion(versionId);
    if (!version) return NextResponse.json({ error: "版本不存在" }, { status: 404 });
    return NextResponse.json({ version });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
