import { NextRequest, NextResponse } from "next/server";
import { generateAuthCookieValue } from "@/lib/auth";
import { validateJson, LoginBody } from "@/lib/validation";

// In-memory rate limit store (per-IP failure counter with lockout expiry)
const rateStore = new Map<string, { failures: number; lockUntil: number }>();
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const STORE_CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 hour
let lastCleanup = Date.now();

function cleanupRateStore() {
  const now = Date.now();
  if (now - lastCleanup < STORE_CLEANUP_INTERVAL) return;
  lastCleanup = now;
  for (const [key, entry] of rateStore) {
    if (now > entry.lockUntil) rateStore.delete(key);
  }
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, LoginBody);
    if (parsed.error) return parsed.error;
    const { password } = parsed.data;

    cleanupRateStore();
    const ip = getClientIp(request);

    // Check rate limit
    const rateEntry = rateStore.get(ip);
    if (rateEntry && Date.now() < rateEntry.lockUntil) {
      const remainingSec = Math.ceil((rateEntry.lockUntil - Date.now()) / 1000);
      return NextResponse.json(
        { success: false, error: `登录尝试过多，请 ${remainingSec} 秒后重试` },
        { status: 429 },
      );
    }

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
      // Record failure
      const current = rateStore.get(ip) || { failures: 0, lockUntil: 0 };
      current.failures += 1;
      if (current.failures >= MAX_FAILURES) {
        current.lockUntil = Date.now() + LOCKOUT_MS;
      }
      rateStore.set(ip, current);

      return NextResponse.json(
        { success: false, error: "口令错误" },
        { status: 401 },
      );
    }

    // Successful login — clear rate limit
    rateStore.delete(ip);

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
      sameSite: "strict",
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
