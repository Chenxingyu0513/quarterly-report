import { NextRequest, NextResponse } from "next/server";
import { saveSpecialWorkRoot, scanSpecialWorkFolders } from "@/lib/special-work";
import { validateJson, SpecialWorkPhotoBody } from "@/lib/validation";

export async function GET() {
  try {
    return NextResponse.json(scanSpecialWorkFolders());
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "读取专项目录失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, SpecialWorkPhotoBody);
    if (parsed.error) return parsed.error;
    saveSpecialWorkRoot(parsed.data.photoRoot);
    return NextResponse.json({ success: true, ...scanSpecialWorkFolders() });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "保存专项目录失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
