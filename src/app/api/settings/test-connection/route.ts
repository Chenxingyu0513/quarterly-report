import { NextRequest, NextResponse } from "next/server";
import { validateJson, TestConnectionBody } from "@/lib/validation";

async function testDeepSeek(): Promise<{ ok: boolean; message: string }> {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) return { ok: false, message: "未配置 DEEPSEEK_API_KEY" };
  try {
    const res = await fetch("https://api.deepseek.com/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, message: `HTTP ${res.status}${body ? `: ${body}` : ""}` };
    }
    const data = await res.json();
    const count = data?.data?.length ?? 0;
    return { ok: true, message: `连接成功，可用模型 ${count} 个` };
  } catch (error: unknown) {
    return { ok: false, message: error instanceof Error ? error.message : "请求超时或失败" };
  }
}

async function testFeishu(): Promise<{ ok: boolean; message: string }> {
  const appId = process.env.FEISHU_APP_ID;
  const appSecret = process.env.FEISHU_APP_SECRET;
  if (!appId || !appSecret) return { ok: false, message: "未配置 FEISHU_APP_ID 或 FEISHU_APP_SECRET" };
  try {
    const res = await fetch("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    if (data.code === 0 && data.tenant_access_token) {
      return { ok: true, message: "鉴权成功，tenant_access_token 已获取" };
    }
    return { ok: false, message: data.msg || `飞书返回错误: code=${data.code}` };
  } catch (error: unknown) {
    return { ok: false, message: error instanceof Error ? error.message : "请求超时或失败" };
  }
}

async function testOracle(): Promise<{ ok: boolean; message: string }> {
  const connStr = process.env.ORACLE_CONNECTION_STRING;
  if (!connStr) return { ok: false, message: "未配置 ORACLE_CONNECTION_STRING" };
  // Attempt to dynamically load oracledb — it may not be installed on this machine
  let mod: { getConnection?: (s: string) => Promise<unknown> };
  try {
    // Using Function constructor to bypass TS module resolution for optional dep
    mod = await new Function('return import("oracledb")')();
  } catch {
    return { ok: false, message: "oracledb 驱动未安装，无法测试 Oracle 连接" };
  }
  try {
    if (typeof mod?.getConnection !== "function") {
      return { ok: false, message: "oracledb 模块格式异常" };
    }
    const conn = await mod.getConnection(connStr) as { execute: (sql: string) => Promise<unknown>; close: () => Promise<void> };
    await conn.execute("SELECT 1 FROM DUAL");
    await conn.close();
    return { ok: true, message: "Oracle 连接成功" };
  } catch (error: unknown) {
    return { ok: false, message: error instanceof Error ? error.message : "连接失败" };
  }
}

async function testDatabase(): Promise<{ ok: boolean; message: string }> {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) return { ok: false, message: "未配置 DATABASE_URL" };
  try {
    const { getPrisma } = await import("@/lib/prisma");
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, message: "数据库连接正常，SELECT 1 成功" };
  } catch (error: unknown) {
    return { ok: false, message: error instanceof Error ? error.message : "连接失败" };
  }
}

const TESTERS: Record<string, () => Promise<{ ok: boolean; message: string }>> = {
  deepseek: testDeepSeek,
  feishu: testFeishu,
  oracle: testOracle,
  database: testDatabase,
};

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, TestConnectionBody);
    if (parsed.error) return parsed.error;
    const { type } = parsed.data;
    if (!TESTERS[type]) {
      return NextResponse.json({ error: `不支持的连接类型: ${type}` }, { status: 400 });
    }
    const result = await TESTERS[type]();
    return NextResponse.json({ success: true, type, ...result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "测试连接失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
