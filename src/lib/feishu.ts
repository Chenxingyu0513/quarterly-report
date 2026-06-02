// Shared feishu API utilities for tenant token management and media download.

let cachedToken: { value: string; expiresAt: number } | null = null;

export async function getTenantToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }

  const appId = process.env.FEISHU_APP_ID;
  const appSecret = process.env.FEISHU_APP_SECRET;

  if (!appId || !appSecret) {
    throw new Error("缺少飞书 API 配置");
  }

  const res = await fetch("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
    cache: "no-store",
  });

  const data = await res.json();
  if (data.code !== 0) {
    throw new Error(`获取飞书 token 失败: code=${data.code} msg=${data.msg}`);
  }

  cachedToken = {
    value: data.tenant_access_token as string,
    expiresAt: Date.now() + Math.max((data.expire || 7200) - 120, 300) * 1000,
  };

  return cachedToken.value;
}

export function clearCachedToken(): void {
  cachedToken = null;
}

export async function getDownloadUrl(fileToken: string, token: string, tableId?: string, rev?: string): Promise<string> {
  let url = `https://open.feishu.cn/open-apis/drive/v1/medias/batch_get_tmp_download_url?file_tokens=${fileToken}`;
  if (tableId) {
    const extra: Record<string, unknown> = { bitablePerm: { tableId } };
    if (rev) (extra.bitablePerm as Record<string, unknown>).rev = Number(rev);
    url += `&extra=${encodeURIComponent(JSON.stringify(extra))}`;
  }

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }

      const data = await res.json();
      if (data.code === 0 && data.data?.tmp_download_urls?.[0]?.tmp_download_url) {
        return data.data.tmp_download_urls[0].tmp_download_url;
      }

      if (data.code === 99991663 || data.code === 99991664) {
        throw new Error(`token 过期: code=${data.code}`);
      }

      lastError = new Error(`batch_get_tmp_download_url 失败: code=${data.code} msg=${data.msg}`);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (lastError.message.includes("token 过期")) {
        throw lastError;
      }
    }

    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }

  throw lastError || new Error("getDownloadUrl 多次重试失败");
}

export async function fetchWithRetry(url: string, init: RequestInit, retries = 3): Promise<Response> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok) return res;
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        return res;
      }
      lastError = new Error(`HTTP ${res.status}`);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError || new Error("fetch 多次重试失败");
}

export function parsePhotoUrl(photoUrl: string): { mediaId: string; tableId?: string; rev?: string } | null {
  // Photo URLs look like: /api/feishu-media/SoWBbDjPKo3UbBxfPkscecHQnRh?tableId=tblaGM7Jq8ag59kJ&rev=242
  const match = photoUrl.match(/^\/api\/feishu-media\/([^?]+)/);
  if (!match) return null;

  const mediaId = match[1];
  const params = new URLSearchParams(photoUrl.split("?")[1] || "");
  const tableId = params.get("tableId") || undefined;
  const rev = params.get("rev") || undefined;

  return { mediaId, tableId, rev };
}

const EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
};

export function extFromContentType(contentType: string): string {
  const mime = contentType.split(";")[0].trim().toLowerCase();
  return EXT_MAP[mime] || "jpg";
}
