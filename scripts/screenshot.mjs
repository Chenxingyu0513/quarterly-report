/**
 * 生成演示稿截图
 *
 * 用法：npm run screenshot
 *
 * 通过键盘事件驱动 Presentation 组件的 React state 翻页，
 * 而非直接操作 DOM class（Presentation 只渲染当前页子节点）。
 */

import { chromium } from "playwright";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const SCREENSHOTS_DIR = path.join(ROOT, "docs", "qa", "screenshots");

const BASE_URL = "http://127.0.0.1:3000";

function countMatches(filePath, pattern) {
  const content = fs.readFileSync(filePath, "utf8");
  return (content.match(pattern) || []).length;
}

const qualityDataPath = path.join(ROOT, "src", "data", "quality-issues.ts");
const keyCaseCount = countMatches(qualityDataPath, /isKeyCase: true/g);
const typicalCount = countMatches(qualityDataPath, /isTypicalCase: true/g);
const typicalOverviewPageCount = Math.ceil(typicalCount / 6);
// Slide order: Cover(0), Agenda(1), Div01(2), Overview(3), Div02(4), ProblemType(5),
//   Div03(6), WaterVolume(7), KeyCases(8..8+key-1), Div04(8+key),
//   TypicalOverview(9+key..9+key+ov-1), TypicalDetail(9+key+ov..9+key+ov+typ-1),
//   Div05(9+key+ov+typ), RootCause(+1), Div06(+2), Improvement(+3), End(+4)
const typicalOverviewStartIndex = 8 + keyCaseCount + 1;
const typicalDetailStartIndex = typicalOverviewStartIndex + typicalOverviewPageCount;
const rootCauseSlideIndex = typicalDetailStartIndex + typicalCount + 1;
const improvementSlideIndex = rootCauseSlideIndex + 2;

// 截图配置：name / slideIndex (0-based) / description / expectText (用于验证页面内容)
const screenshots = [
  { name: "overview-page", slideIndex: 3, description: "第4页概览卡片", expectText: "本次汇报共挑选" },
  { name: "key-cases-overview", slideIndex: 7, description: "第8页重点案例概览", expectText: "重点案例概览" },
  ...Array.from({ length: typicalOverviewPageCount }, (_, index) => ({
    name: `typical-overview-page${index + 1}`,
    slideIndex: typicalOverviewStartIndex + index,
    description: `典型案例概览第${index + 1}页`,
    expectText: "典型案例概览",
  })),
  { name: "typical-detail-1", slideIndex: typicalDetailStartIndex, description: "典型案例详情#1", expectText: "TYPICAL CASE" },
  { name: "typical-detail-2", slideIndex: typicalDetailStartIndex + 1, description: "典型案例详情#2", expectText: "TYPICAL CASE" },
  { name: "typical-detail-last", slideIndex: typicalDetailStartIndex + typicalCount - 1, description: "典型案例详情末页", expectText: "TYPICAL CASE" },
  { name: "chapter5-content", slideIndex: rootCauseSlideIndex, description: "第五章共性问题归纳", expectText: "从案例中看到的共性问题" },
  { name: "chapter6-content", slideIndex: improvementSlideIndex, description: "第六章改进措施", expectText: "让抄表规范落到实处" },
];

/**
 * 使用键盘事件导航到指定幻灯片（0-based index）。
 * Presentation 组件监听 Home / ArrowRight / ArrowLeft 来更新 React state。
 */
async function gotoSlide(page, targetIndex) {
  // 先回到第一页
  await page.keyboard.press("Home");
  await page.waitForTimeout(400);

  // 按 ArrowRight 到目标页
  for (let i = 0; i < targetIndex; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(30);
  }

  // 等待 React 渲染 + 动画 + 图片加载
  await page.waitForTimeout(2000);
}

async function main() {
  if (!fs.existsSync(SCREENSHOTS_DIR)) {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  }

  console.log("正在启动浏览器...");
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();

  try {
    console.log(`正在加载页面: ${BASE_URL}/presentation`);
    await page.goto(`${BASE_URL}/presentation`, { waitUntil: "networkidle" });
    await page.waitForSelector("main.presentation", { timeout: 15000 });
    await page.waitForTimeout(1500);

    let allPassed = true;

    for (const config of screenshots) {
      console.log(`正在截图: ${config.description} (第${config.slideIndex + 1}页)`);

      await gotoSlide(page, config.slideIndex);

      // 验证页面内容：检查 body 中是否包含期望文字
      const bodyText = await page.evaluate(() => document.body.innerText);
      if (config.expectText && !bodyText.includes(config.expectText)) {
        console.error(`  ✗ 验证失败：页面中未找到 "${config.expectText}"，可能未正确翻页`);
        allPassed = false;
        continue;
      }

      // 验证 .slide.active 内有实际子内容
      const activeContent = await page.evaluate(() => {
        const active = document.querySelector("section.slide.active");
        if (!active) return { hasContent: false, childCount: 0 };
        return {
          hasContent: active.children.length > 0 && active.innerText.trim().length > 10,
          childCount: active.children.length,
          textLength: active.innerText.trim().length,
        };
      });

      if (!activeContent.hasContent) {
        console.error(`  ✗ 验证失败：当前页无实际内容（子元素${activeContent.childCount}个，文字${activeContent.textLength}字）`);
        allPassed = false;
        continue;
      }

      const screenshotPath = path.join(SCREENSHOTS_DIR, `${config.name}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: false });
      console.log(`  ✓ 已保存: ${screenshotPath}`);
    }

    if (!allPassed) {
      console.error("\n部分截图验证失败，请检查页面是否正常加载。");
      process.exit(1);
    }

    console.log("\n截图完成！所有验证通过。");
  } catch (error) {
    console.error("截图失败:", error.message);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

main();
