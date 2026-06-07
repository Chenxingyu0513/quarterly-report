import { NextRequest, NextResponse } from "next/server";
import { getEntry, updateEntry, deleteEntry } from "@/lib/knowledge-base";
import { validateJson, KnowledgeUpdateBody } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const entry = await getEntry(slug);
    if (!entry) {
      return NextResponse.json({ error: "条目不存在" }, { status: 404 });
    }
    return NextResponse.json({ entry });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "读取条目失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const parsed = await validateJson(request, KnowledgeUpdateBody);
    if (parsed.error) return parsed.error;
    const { name, content, aliases, riskLevel, structuredData, changeReason, createdBy } = parsed.data;

    const entry = await updateEntry(slug, { name, content, aliases, riskLevel, structuredData, changeReason, createdBy });
    return NextResponse.json({ entry });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "更新条目失败";
    const status = message.includes("不存在") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const result = await deleteEntry(slug);
    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "删除条目失败";
    const status = message.includes("不存在") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
