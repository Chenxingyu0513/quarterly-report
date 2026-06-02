/**
 * 生成季度汇报 PDF
 *
 * 用法：node scripts/generate-pdf.mjs
 * 输出：quarterly-report/artifacts/latest/客服区抄收质量工作汇总.pdf
 *
 * 默认要求手动启动 npm run dev，服务未运行时直接报错退出。
 * 设置 AUTO_START_DEV=1 可允许脚本自动启动开发服务（不建议在 CI 中使用）。
 *
 * 检测地址优先级：
 *   PRINT_URL > BASE_URL + /print > http://127.0.0.1:3000/print > http://localhost:3000/print
 * 健康检查地址：从 print URL 推导出根地址。
 */

import { chromium } from "playwright";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";
import http from "node:http";
import https from "node:https";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const OUTPUT_PATH = path.join(ROOT, "artifacts", "latest", "客服区抄收质量工作汇总.pdf");

function resolvePrintUrl() {
  if (process.env.PRINT_URL) return process.env.PRINT_URL;
  if (process.env.BASE_URL) return process.env.BASE_URL.replace(/\/$/, "") + "/print";
  return null;
}

function getHealthUrl(printUrl) {
  return printUrl.replace(/\/print\/?$/, "/");
}

function probeServer(healthUrl) {
  return new Promise((resolve) => {
    const url = new URL(healthUrl);
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.get(healthUrl, { timeout: 3000 }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => { req.destroy(); resolve(false); });
  });
}

async function waitForServer(healthUrl, maxWaitMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await probeServer(healthUrl)) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function main() {
  await fs.promises.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  // resolve print URL
  const envPrintUrl = resolvePrintUrl();
  let PRINT_URL;
  let healthUrl;

  if (envPrintUrl) {
    PRINT_URL = envPrintUrl;
    healthUrl = getHealthUrl(PRINT_URL);
    console.log(`使用环境变量指定的地址：${PRINT_URL}`);
  } else {
    // auto-detect: try 127.0.0.1 first, then localhost
    const candidates = [
      { print: "http://127.0.0.1:3000/print", health: "http://127.0.0.1:3000/" },
      { print: "http://localhost:3000/print", health: "http://localhost:3000/" },
    ];
    let found = false;
    for (const c of candidates) {
      if (await probeServer(c.health)) {
        PRINT_URL = c.print;
        healthUrl = c.health;
        console.log(`自动检测到服务：${PRINT_URL}`);
        found = true;
        break;
      }
    }
    if (!found) {
      PRINT_URL = candidates[0].print;
      healthUrl = candidates[0].health;
      console.log(`未检测到运行中的服务，将使用默认地址：${PRINT_URL}`);
    }
  }

  let devServer = null;

  if (await probeServer(healthUrl)) {
    console.log("检测到开发服务器已在运行");
  } else if (process.env.AUTO_START_DEV === "1") {
    console.log("正在启动开发服务器...");
    devServer = spawn("npm", ["run", "dev"], {
      cwd: ROOT,
      stdio: "ignore",
      shell: true,
      windowsHide: true,
    });

    devServer.on("error", (err) => {
      console.error("启动开发服务失败:", err.message);
    });

    console.log("等待服务器就绪...");
    const ready = await waitForServer(healthUrl);
    if (!ready) {
      try { devServer.kill(); } catch { /* ignore */ }
      console.error("错误：开发服务器启动超时");
      process.exit(1);
    }
    console.log("服务器已就绪");
  } else {
    console.error(`未检测到服务（${healthUrl}）。`);
    console.error("请手动启动 npm run dev 后重试，或设置 AUTO_START_DEV=1 允许脚本自动启动。");
    process.exit(1);
  }

  try {
    console.log("正在启动浏览器...");
    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage();

    console.log(`正在加载打印页面: ${PRINT_URL}`);
    await page.goto(PRINT_URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);

    console.log("正在生成 PDF...");
    await page.pdf({
      path: OUTPUT_PATH,
      format: "A4",
      landscape: true,
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });

    await browser.close();
    console.log(`PDF 已生成: ${OUTPUT_PATH}`);
  } finally {
    if (devServer) {
      console.log("正在关闭开发服务器...");
      try { devServer.kill(); } catch { /* ignore */ }
    }
  }
}

main().catch((err) => {
  console.error("生成 PDF 失败:", err.message);
  process.exit(1);
});
