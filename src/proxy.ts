import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PREFIXES = [
  "/reports",
  "/login",
  "/api/auth",
  "/api/reports",
  "/api/health",
];

const STATIC_PREFIXES = [
  "/_next",
  "/favicon",
];

const STATIC_EXTENSIONS = [
  ".ico",
  ".png",
  ".svg",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".css",
  ".js",
];

function isPublicRoute(pathname: string): boolean {
  for (const prefix of STATIC_PREFIXES) {
    if (pathname.startsWith(prefix)) return true;
  }
  for (const ext of STATIC_EXTENSIONS) {
    if (pathname.endsWith(ext)) return true;
  }
  for (const prefix of PUBLIC_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(prefix + "/") || pathname.startsWith(prefix + "?")) {
      return true;
    }
  }
  return false;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const keyData = new TextEncoder().encode(key);
  const msgData = new TextEncoder().encode(message);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, msgData);
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyCookie(cookieValue: string, authSecret: string, passwordHash: string): Promise<boolean> {
  const parts = cookieValue.split("|");
  if (parts.length !== 2) return false;

  const [timestamp, signature] = parts;
  const expected = await hmacSha256Hex(authSecret, `${timestamp}|${passwordHash}`);

  // Constant-time comparison to prevent timing attacks
  if (signature.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < signature.length; i++) {
    diff |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (diff !== 0) return false;

  const ts = parseInt(timestamp, 10);
  if (isNaN(ts)) return false;
  const age = Date.now() - ts;
  if (age > 24 * 60 * 60 * 1000) return false;

  return true;
}

const isPublicArchive = !!process.env.VERCEL;

// 公开归档模式下禁用的页面路由 → 重定向到 /reports
const ARCHIVE_BLOCKED_PAGES: Record<string, string> = {
  "/": "/reports",
  "/ai-review": "/reports",
  "/presentation": "/reports",
  "/case-management": "/reports",
  "/report-workbench": "/reports",
  "/special-work": "/reports",
  "/knowledge": "/reports",
  "/settings": "/reports",
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDev = process.env.NODE_ENV === "development";
  const password = process.env.WORKSTATION_PASSWORD;

  // ── 公开归档模式：仅保留 /reports 和 /reports/[slug] ──
  if (isPublicArchive) {
    // 禁用工作台页面 → 重定向到 /reports
    if (ARCHIVE_BLOCKED_PAGES[pathname]) {
      return NextResponse.redirect(new URL(ARCHIVE_BLOCKED_PAGES[pathname], request.url));
    }

    // 禁用打印页 → 重定向到 /reports/[slug]
    const printMatch = pathname.match(/^\/reports\/([^/]+)\/print$/);
    if (printMatch) {
      return NextResponse.redirect(new URL(`/reports/${printMatch[1]}`, request.url));
    }

    // 禁用所有 API → 返回 404
    if (pathname.startsWith("/api/")) {
      return new NextResponse(
        JSON.stringify({ error: "Not available" }),
        { status: 404, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }

    // 允许 /reports 和 /reports/[slug]
    if (pathname === "/reports" || pathname.startsWith("/reports/")) {
      return NextResponse.next();
    }

    // 其他路径 → 重定向到 /reports
    return NextResponse.redirect(new URL("/reports", request.url));
  }

  // ── 非公开归档模式：正常认证逻辑 ──

  // Public routes — always accessible
  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  // No password configured
  if (!password) {
    if (isDev) {
      return NextResponse.next();
    }
    return new NextResponse(
      JSON.stringify({ error: "WORKSTATION_PASSWORD 未配置，内部路由不可访问" }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }

  // Check auth cookie
  let authSecret = process.env.AUTH_SECRET;
  if (!authSecret) {
    if (!isDev) {
      return new NextResponse(
        JSON.stringify({ error: "AUTH_SECRET 未配置，生产环境不可降级" }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
      );
    }
    authSecret = password;
  }
  const passwordHash = (await sha256Hex(password)).slice(0, 16);
  const cookie = request.cookies.get("workstation-auth");
  const cookieValue = cookie?.value;

  if (cookieValue && await verifyCookie(cookieValue, authSecret, passwordHash)) {
    return NextResponse.next();
  }

  // Not authenticated — redirect to login
  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/" && !pathname.startsWith("//") && !pathname.includes("://")) {
    loginUrl.searchParams.set("from", pathname);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|css|js|woff|woff2|ttf|eot)$).*)",
  ],
};
