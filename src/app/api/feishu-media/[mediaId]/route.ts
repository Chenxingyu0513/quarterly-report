import { NextRequest } from "next/server";
import { getTenantToken, clearCachedToken, getDownloadUrl, fetchWithRetry } from "@/lib/feishu";

const PLACEHOLDER_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

function placeholderResponse(message: string) {
  return new Response(PLACEHOLDER_PNG, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "X-Placeholder": "true",
      "X-Error-Message": message,
    },
  });
}

export async function GET(request: NextRequest, context: { params: Promise<{ mediaId: string }> }) {
  const { mediaId } = await context.params;
  const { searchParams } = request.nextUrl;
  const tableId = searchParams.get("tableId") || process.env.FEISHU_TABLE_ID || undefined;
  const rev = searchParams.get("rev") || undefined;

  try {
    let token = await getTenantToken();

    let downloadUrl: string;
    try {
      downloadUrl = await getDownloadUrl(mediaId, token, tableId, rev);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (errMsg.includes("token 过期")) {
        clearCachedToken();
        token = await getTenantToken();
        downloadUrl = await getDownloadUrl(mediaId, token, tableId, rev);
      } else {
        throw err;
      }
    }

    const res = await fetchWithRetry(downloadUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      let errorMsg = `HTTP ${res.status}`;
      try {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("json")) {
          const errData = await res.json();
          errorMsg = `code=${errData.code} msg=${errData.msg}`;
        }
      } catch {}
      console.error(`[feishu-media] ${mediaId} 飞书返回错误: ${errorMsg}`);
      return placeholderResponse(errorMsg);
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await res.arrayBuffer();

    if (contentType.includes("json")) {
      try {
        const text = new TextDecoder().decode(arrayBuffer.slice(0, 512));
        const errData = JSON.parse(text);
        if (errData.code && errData.code !== 0) {
          return placeholderResponse(`飞书错误: ${errData.msg}`);
        }
      } catch {}
    }

    return new Response(arrayBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "图片代理异常";
    console.error(`[feishu-media] ${mediaId} 异常: ${message}`);
    return placeholderResponse(message);
  }
}
