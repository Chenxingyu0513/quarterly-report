import { NextResponse } from "next/server";
import { getCategories } from "@/lib/knowledge-base";

export async function GET() {
  try {
    const categories = await getCategories();
    return NextResponse.json({ categories });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "读取分类失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
