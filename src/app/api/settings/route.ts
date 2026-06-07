import { NextRequest, NextResponse } from "next/server";
import {
  getConnectionStatus,
  getLocalSettings,
  saveLocalSettings,
} from "@/lib/local-settings";
import { validateJson, SettingsBody } from "@/lib/validation";

export async function GET() {
  return NextResponse.json({
    settings: getLocalSettings(),
    connections: getConnectionStatus(),
  });
}

export async function PUT(request: NextRequest) {
  try {
    const parsed = await validateJson(request, SettingsBody);
    if (parsed.error) return parsed.error;
    return NextResponse.json({
      success: true,
      settings: saveLocalSettings(parsed.data),
      connections: getConnectionStatus(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "保存设置失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
