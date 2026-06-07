import { NextRequest, NextResponse } from "next/server";
import { updateEntryStatus } from "@/lib/knowledge-base";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const body = await request.json();
    const { status, reviewedBy } = body;

    if (!status || !["draft", "review", "published", "retired"].includes(status)) {
      return NextResponse.json({ error: "状态值无效，允许: draft, review, published, retired" }, { status: 400 });
    }

    const entry = await updateEntryStatus(slug, status, reviewedBy);
    return NextResponse.json({ entry });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "更新状态失败";
    const statusCode = message.includes("不存在") ? 404 : 500;
    return NextResponse.json({ error: message }, { status: statusCode });
  }
}
