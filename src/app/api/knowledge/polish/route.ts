import { NextRequest, NextResponse } from "next/server";
import { loadEnv } from "@/lib/workstation";
import { validateJson, KnowledgePolishBody } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, KnowledgePolishBody);
    if (parsed.error) return parsed.error;
    const { text } = parsed.data;

    const apiKey = loadEnv().DEEPSEEK_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "未配置 DEEPSEEK_API_KEY" }, { status: 400 });
    }

    const { polishText } = await import("../../../../../scripts/lib/deepseek.mjs");
    const polished = await polishText(apiKey, text);

    return NextResponse.json({ success: true, polished });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "润色失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
