import { NextRequest, NextResponse } from "next/server";
import { generateAuthCookieValue } from "@/lib/auth";
import { validateJson, LoginBody } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, LoginBody);
    if (parsed.error) return parsed.error;
    const { password } = parsed.data;

    const expectedPassword = process.env.WORKSTATION_PASSWORD;

    if (!expectedPassword) {
      if (process.env.NODE_ENV === "development") {
        return NextResponse.json({ success: true });
      }
      return NextResponse.json(
        { success: false, error: "服务器未配置口令" },
        { status: 500 },
      );
    }

    if (!password || password !== expectedPassword) {
      return NextResponse.json(
        { success: false, error: "口令错误" },
        { status: 401 },
      );
    }

    const cookieValue = generateAuthCookieValue();
    if (!cookieValue) {
      return NextResponse.json(
        { success: false, error: "服务器未配置口令" },
        { status: 500 },
      );
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set("workstation-auth", cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 86400,
      path: "/",
      secure: process.env.NODE_ENV === "production",
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
