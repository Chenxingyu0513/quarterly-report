import { NextRequest, NextResponse } from "next/server";
import { rollbackEntry } from "@/lib/knowledge-base";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    const { versionId } = body;

    if (!versionId || typeof versionId !== "string") {
      return NextResponse.json({ error: "缺少 versionId 参数" }, { status: 400 });
    }

    const entry = await rollbackEntry(slug, versionId);
    return NextResponse.json({
      success: true,
      entry: {
        slug: entry.slug,
        name: entry.name,
        version: entry.version,
        content: entry.content,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
