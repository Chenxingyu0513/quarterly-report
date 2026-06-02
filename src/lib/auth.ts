/**
 * Shared auth utilities for cookie generation and verification.
 * Used by both the login API route and the publish workflow (Playwright cookie injection).
 */

import { createHmac, createHash } from "crypto";

export function generateAuthCookieValue(): string | null {
  const password = process.env.WORKSTATION_PASSWORD;
  if (!password) return null;

  let authSecret = process.env.AUTH_SECRET;
  if (!authSecret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET 未配置。生产环境必须显式设置此变量，不可降级到 WORKSTATION_PASSWORD。");
    }
    authSecret = password;
  }
  const timestamp = Date.now().toString();
  const passwordHash = createHash("sha256").update(password).digest("hex").slice(0, 16);
  const signature = createHmac("sha256", authSecret)
    .update(`${timestamp}|${passwordHash}`)
    .digest("hex");

  return `${timestamp}|${signature}`;
}
