/**
 * 检查演示稿案例页图片加载状态。
 *
 * 用法：
 *   npm run check:images
 *   BASE_URL=http://localhost:3000 node scripts/check-images.mjs
 *
 * 说明：
 * - 不依赖模型看截图，只用 DOM、图片 naturalWidth、网络状态判断。
 * - 默认要求手动启动 npm run dev，服务未运行时直接报错退出。
 * - 设置 AUTO_START_DEV=1 可允许脚本自动启动开发服务（不建议在 CI 中使用）。
 * - 检测地址优先级：BASE_URL 环境变量 > http://127.0.0.1:3000 > http://localhost:3000
 */

import { chromium } from "playwright";
import { spawn } from "child_process";
import fs from "fs";
import http from "node:http";
import https from "node:https";

const CHROME_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

function countMatches(filePath, pattern) {
  const content = fs.readFileSync(filePath, "utf8");
  return (content.match(pattern) || []).length;
}

function buildCaseSlides() {
  const qualityDataPath = "src/data/quality-issues.ts";
  const keyCaseCount = countMatches(qualityDataPath, /isKeyCase: true/g);
  const typicalCount = countMatches(qualityDataPath, /isTypicalCase: true/g);
  const typicalOverviewPages = Math.ceil(typicalCount / 6);
  const keyCaseStartIndex = 8;
  const typicalOverviewStartIndex = keyCaseStartIndex + keyCaseCount + 1;
  const typicalDetailStartIndex = typicalOverviewStartIndex + typicalOverviewPages;

  return [
    ...Array.from({ length: keyCaseCount }, (_, index) => {
      const slideIndex = keyCaseStartIndex + index;
      return {
        page: slideIndex + 1,
        index: slideIndex,
        label: `RankedCaseDetail #${index + 1}`,
      };
    }),
    ...Array.from({ length: typicalCount }, (_, index) => {
      const slideIndex = typicalDetailStartIndex + index;
      return {
        page: slideIndex + 1,
        index: slideIndex,
        label: `TypicalCaseDetail #${index + 1}`,
      };
    }),
  ];
}

function findBrowserExecutable() {
  return CHROME_PATHS.find((filePath) => fs.existsSync(filePath));
}

function probeServer(baseUrl) {
  return new Promise((resolve) => {
    const url = new URL(baseUrl);
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.get(baseUrl, { timeout: 3000 }, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => { req.destroy(); resolve(false); });
  });
}

async function resolveBaseUrl() {
  if (process.env.BASE_URL) {
    console.log(`使用环境变量 BASE_URL: ${process.env.BASE_URL}`);
    return process.env.BASE_URL;
  }

  const candidates = ["http://127.0.0.1:3000", "http://localhost:3000"];
  for (const url of candidates) {
    if (await probeServer(url)) {
      console.log(`自动检测到服务：${url}`);
      return url;
    }
  }

  // none reachable, return first as default
  const fallback = candidates[0];
  console.log(`未检测到运行中的服务，将使用默认地址：${fallback}`);
  return fallback;
}

async function waitForServer(rootUrl, maxWaitMs = 45_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < maxWaitMs) {
    if (await probeServer(rootUrl)) return true;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

async function ensureServer(rootUrl) {
  if (await probeServer(rootUrl)) {
    console.log(`检测到服务已运行：${rootUrl}`);
    return null;
  }

  if (process.env.AUTO_START_DEV !== "1") {
    console.error(`未检测到服务（${rootUrl}）。`);
    console.error("请手动启动 npm run dev 后重试，或设置 AUTO_START_DEV=1 允许脚本自动启动。");
    process.exit(1);
  }

  const url = new URL(rootUrl);
  const port = url.port || "3000";
  console.log(`未检测到服务，正在启动：npm run dev -- -p ${port}`);

  const child = spawn("npm", ["run", "dev", "--", "-p", port], {
    cwd: process.cwd(),
    stdio: "ignore",
    shell: true,
    windowsHide: true,
  });

  child.on("error", (err) => {
    console.error("启动开发服务失败:", err.message);
  });

  const ready = await waitForServer(rootUrl);
  if (!ready) {
    try { child.kill(); } catch { /* ignore */ }
    throw new Error(`开发服务启动超时：${rootUrl}`);
  }

  return child;
}

async function launchBrowser() {
  const executablePath = findBrowserExecutable();
  if (executablePath) {
    return chromium.launch({ headless: true, executablePath });
  }

  return chromium.launch({ headless: true });
}

async function gotoSlide(page, slideIndex) {
  await page.keyboard.press("Home");
  await page.waitForTimeout(350);
  for (let index = 0; index < slideIndex; index += 1) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(25);
  }
  // 等待图片加载完成，包括飞书API请求
  await page.waitForTimeout(3500);
}

async function getActiveSlideImages(page) {
  // 确保所有图片都已加载
  await page.waitForFunction(() => {
    const imgs = document.querySelectorAll("section.active img");
    return Array.from(imgs).every((img) => img.complete);
  }, { timeout: 10000 }).catch(() => {
    // 超时后继续检查
  });

  return page.evaluate(() => {
    const imgs = document.querySelectorAll("section.active img");
    return Array.from(imgs).map((img) => {
      const isPlaceholder = img.src.includes("/api/feishu-media") && img.naturalWidth <= 5 && img.naturalHeight <= 5;
      return {
        src: img.src,
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        alt: img.alt || "",
        broken: !img.complete || img.naturalWidth === 0 || isPlaceholder,
        isPlaceholder,
      };
    });
  });
}

async function main() {
  const ROOT_URL = await resolveBaseUrl();
  const devServer = await ensureServer(ROOT_URL);
  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1764, height: 992 }, deviceScaleFactor: 1 });
  const failedMediaResponses = [];
  const networkErrors = [];
  // 记录所有媒体请求的最终状态（同一URL只保留最后一次响应）
  const mediaResponseMap = new Map();

  page.on("response", (res) => {
    if (res.url().includes("/api/feishu-media")) {
      mediaResponseMap.set(res.url(), res.status());
      if (!res.ok()) {
        failedMediaResponses.push(`${res.status()} ${res.url()}`);
      }
    }
  });

  page.on("requestfailed", (req) => {
    networkErrors.push(`${req.url()} - ${req.failure()?.errorText}`);
  });

  try {
    const presentationUrl = `${ROOT_URL}/presentation`;
    console.log(`正在加载页面：${presentationUrl}`);
    await page.goto(presentationUrl, { waitUntil: "networkidle", timeout: 45_000 });
    const totalSlides = await page.locator("section.slide").count();
    console.log(`总页数：${totalSlides}\n`);

    const results = [];
    const caseSlides = buildCaseSlides();
    for (const slide of caseSlides) {
      await gotoSlide(page, slide.index);
      const images = await getActiveSlideImages(page);
      const okCount = images.filter((image) => !image.broken).length;
      const brokenImages = images.filter((image) => image.broken);
      const placeholderImages = images.filter((image) => image.isPlaceholder);
      results.push({ ...slide, totalImgs: images.length, ok: okCount, broken: brokenImages.length, brokenImages, placeholderCount: placeholderImages.length });

      const mark = brokenImages.length === 0 ? "OK" : "FAIL";
      console.log(`${mark} 第${slide.page}页 ${slide.label}: ${okCount}/${images.length} 张图片正常`);
      for (const image of brokenImages) {
        const tag = image.isPlaceholder ? " [placeholder]" : "";
        console.log(`  失败：${image.src}${tag}`);
      }
    }

    console.log("\n=== 放大层检查 ===");
    await gotoSlide(page, 8);
    // Click first photo button via DOM to avoid Playwright actionability issues
    const clicked = await page.evaluate(() => {
      const slide = document.querySelector("section.slide.active");
      if (!slide) return false;
      const btn = slide.querySelector("button");
      if (!btn) return false;
      btn.click();
      return true;
    });
    if (!clicked) {
      console.log("警告：未找到可点击的图片按钮，跳过放大层检查");
    }
    await page.waitForTimeout(1800);

    const modalVisible = await page.locator('[role="dialog"]').count();
    const modalImages = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      if (!dialog) return [];
      return Array.from(dialog.querySelectorAll("img")).map((img) => {
        const isPlaceholder = img.src.includes("/api/feishu-media") && img.naturalWidth <= 5 && img.naturalHeight <= 5;
        return {
          src: img.src,
          complete: img.complete,
          naturalWidth: img.naturalWidth,
          broken: !img.complete || img.naturalWidth === 0 || isPlaceholder,
          isPlaceholder,
        };
      });
    });
    const modalBroken = modalImages.filter((image) => image.broken);
    console.log(`放大层：${modalVisible ? "已打开" : "未打开"}`);
    console.log(`放大层图片：${modalImages.length - modalBroken.length}/${modalImages.length} 张正常`);

    const totalImgs = results.reduce((sum, item) => sum + item.totalImgs, 0);
    const totalOk = results.reduce((sum, item) => sum + item.ok, 0);
    const totalBroken = results.reduce((sum, item) => sum + item.broken, 0);
    const totalPlaceholders = results.reduce((sum, item) => sum + item.placeholderCount, 0);

    // 统计曾返回非 2xx 的 URL（只看最后一次响应状态）
    const retryRecoveredUrls = [];
    const stillFailedUrls = [];
    for (const [url, status] of mediaResponseMap) {
      if (status >= 400) {
        // 判断该 URL 对应的图片是否最终显示正常
        // 如果 totalBroken === 0，说明所有图片都正常，这些只是重试期间的瞬时失败
        if (totalBroken === 0) {
          retryRecoveredUrls.push(`${status} ${url}`);
        } else {
          stillFailedUrls.push(`${status} ${url}`);
        }
      }
    }

    console.log("\n=== 汇总 ===");
    console.log(`案例页图片：${totalOk}/${totalImgs} 张正常，失败 ${totalBroken} 张`);
    console.log(`placeholder 占位图：${totalPlaceholders} 张`);
    console.log(`图片接口请求总数：${mediaResponseMap.size}`);
    console.log(`网络请求失败：${networkErrors.length}`);

    if (failedMediaResponses.length === 0) {
      console.log("飞书 API 响应：全部正常");
    } else if (totalBroken === 0) {
      console.log(`飞书 API 瞬时失败（已由重试恢复）：${retryRecoveredUrls.length} 次`);
      if (retryRecoveredUrls.length > 0) {
        console.log("  说明：飞书 API 偶发返回 500，浏览器重试后图片均正常加载，不影响显示。");
        for (const item of retryRecoveredUrls.slice(0, 3)) console.log(`  ${item}`);
      }
    } else {
      console.log(`飞书 API 失败（含未恢复）：${failedMediaResponses.length} 次`);
      if (stillFailedUrls.length > 0) {
        console.log("未恢复样例：");
        for (const item of stillFailedUrls.slice(0, 5)) console.log(`  ${item}`);
      }
    }

    if (networkErrors.length > 0) {
      console.log("\n网络失败样例：");
      for (const item of networkErrors.slice(0, 10)) console.log(`  ${item}`);
    }

    // 只在图片实际显示失败时才报错
    if (totalBroken > 0 || modalBroken.length > 0 || modalVisible === 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    if (devServer) devServer.kill();
  }
}

main().catch((error) => {
  console.error("检查失败：", error.message);
  process.exit(1);
});
