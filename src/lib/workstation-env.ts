import fs from "fs";
import path from "path";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const ENV_PATH = path.join(ROOT, ".env");

export function loadEnv(): Record<string, string> {
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error(".env 文件不存在。请创建 .env 并填写飞书 API 配置。");
  }
  const lines = fs.readFileSync(ENV_PATH, "utf-8").replace(/^﻿/, "").split("\n");
  const env: Record<string, string> = {};
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const match = line.match(/^([A-Z_]+)=(.+)$/);
    if (match) env[match[1]] = match[2].trim();
  }
  return env;
}

export function getEnvStatus(): { hasEnv: boolean; hasFeishu: boolean; hasDeepSeek: boolean } {
  const hasEnv = fs.existsSync(ENV_PATH);
  if (!hasEnv) return { hasEnv: false, hasFeishu: false, hasDeepSeek: false };

  const env = loadEnv();
  return {
    hasEnv: true,
    hasFeishu: !!(env.FEISHU_APP_ID && env.FEISHU_APP_SECRET && env.FEISHU_APP_TOKEN && env.FEISHU_TABLE_ID),
    hasDeepSeek: !!env.DEEPSEEK_API_KEY,
  };
}
