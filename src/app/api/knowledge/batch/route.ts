import { NextRequest, NextResponse } from "next/server";
import { batchUpdateEntryStatus, batchDeleteEntries } from "@/lib/knowledge-base";
import { validateJson, KnowledgeBatchBody } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, KnowledgeBatchBody);
    if (parsed.error) return parsed.error;
    const { action, slugs, status } = parsed.data;

    if (action === "status") {
      if (!status) {
        return NextResponse.json({ error: "缺少 status 参数" }, { status: 400 });
      }
      const result = await batchUpdateEntryStatus(slugs, status);
      return NextResponse.json(result);
    }

    if (action === "delete") {
      const result = await batchDeleteEntries(slugs);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "未知操作: " + action }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "批量操作失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
