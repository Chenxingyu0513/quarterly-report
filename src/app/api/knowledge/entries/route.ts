import { NextRequest, NextResponse } from "next/server";
import { getEntries, createEntry } from "@/lib/knowledge-base";
import { validateJson, KnowledgeEntryBody } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const entries = await getEntries({
      categorySlug: params.category,
      status: params.status,
      search: params.search,
      riskLevel: params.riskLevel,
    });
    return NextResponse.json({ entries });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "读取条目失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, KnowledgeEntryBody);
    if (parsed.error) return parsed.error;
    const { categorySlug, slug, name, content, aliases, riskLevel, createdBy } = parsed.data;

    const entry = await createEntry({ categorySlug, slug, name, content, aliases, riskLevel, createdBy });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "创建条目失败";
    const status = message.includes("已存在") || message.includes("不存在") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
