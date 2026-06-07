import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getReportMeta, parseQualityIssues } from "./workstation-data";
import { getPrisma } from "./prisma";
import { getWorkstationDataSource } from "./workstation-cases";
import { formatReportPeriod } from "./report-period";
import { optimizeImage, reoptimizeImagesInDir } from "./image-optimize";
import { calculateReportStats } from "./report-stats";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const AI_INSIGHTS_PATH = path.join(ROOT, "src", "data", "ai-insights.ts");
const PUBLISHED_DIR = path.join(ROOT, "data", "published-reports");
const PDF_IMAGE_BUDGET_BYTES = 28 * 1024 * 1024;

// ── Types ────────────────────────────────────────────────

export interface PublishVerification {
  pageAccessible: boolean;
  pdfExists: boolean;
  imageCount: number;
  totalImages: number;
  expectedImages: number;
  dedupCount: number;
  missingCount: number;
  orphanCount: number;
  passed: boolean;
}

export interface PublishResult {
  success: boolean;
  period?: string;
  slug?: string;
  path?: string;
  caseCount?: number;
  keyCases?: number;
  typicalCases?: number;
  totalWaterVolume?: number;
  publishedAt?: string;
  pdfUrl?: string;
  reportUrl?: string;
  verification?: PublishVerification;
  isRepublish?: boolean;
  imageStats?: { total: number; dedup: number };
  failedStage?: "prerequisites" | "snapshot" | "pdf" | "switch" | "verification";
  error?: string;
}

export interface LastPublishInfo {
  hasPublished: boolean;
  period?: string;
  slug?: string;
  publishedAt?: string;
  caseCount?: number;
  reportUrl?: string;
}

export interface RollbackResult {
  success: boolean;
  slug?: string;
  restoredFrom?: string;
  error?: string;
}

// ── Helpers ──────────────────────────────────────────────

function periodToSlug(period: string): string {
  const yearMatch = period.match(/(\d{4})年/);
  const quarterMatch = period.match(/第([一二三四])季度/);
  if (!yearMatch || !quarterMatch) return period.replace(/\s+/g, "-");
  const year = yearMatch[1];
  const quarterMap: Record<string, string> = { 一: "1", 二: "2", 三: "3", 四: "4" };
  return `${year}-q${quarterMap[quarterMatch[1]] || "?"}`;
}

const PROBLEM_TYPE_ORDER = [
  "水量异常不解码",
  "翻拍",
  "随意估数",
  "错抄/误读",
  "长期不开账",
  "有表未验",
  "合规性排查",
  "其他",
];

function sortTypicalCases(cases: Record<string, unknown>[]) {
  const getIdx = (pt: string) => {
    const idx = PROBLEM_TYPE_ORDER.indexOf(pt);
    return idx >= 0 ? idx : PROBLEM_TYPE_ORDER.length;
  };
  return [...cases].sort((a, b) => {
    const ao = (a.displayOrder as number) || 999;
    const bo = (b.displayOrder as number) || 999;
    if (ao !== bo) return ao - bo;
    const ati = getIdx(a.problemType as string);
    const bti = getIdx(b.problemType as string);
    if (ati !== bti) return ati - bti;
    const ar = a.reviewDate as string;
    const br = b.reviewDate as string;
    if (ar && br) return String(br).localeCompare(String(ar));
    if (ar) return -1;
    if (br) return 1;
    return ((b.waterVolume as number) || 0) - ((a.waterVolume as number) || 0);
  });
}

function cleanupDir(dir: string) {
  try {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch { /* ignore cleanup errors */ }
}

// ── Image Snapshot ───────────────────────────────────────

async function snapshotImages(
  includedCases: Record<string, unknown>[],
  imagesDir: string,
  slug: string,
): Promise<{ cases: Record<string, unknown>[]; dedupCount: number; totalPhotos: number }> {
  fs.mkdirSync(imagesDir, { recursive: true });

  const updatedCases: Record<string, unknown>[] = includedCases.map((c) => {
    const photos = c.photos as string[] | undefined;
    if (!photos || photos.length === 0) return { ...c, photos: [] };
    return { ...c, photos: [...photos] };
  });

  // Hash → filePath map for dedup across cases
  const hashDedupMap = new Map<string, string>();
  let dedupCount = 0;
  let totalPhotos = 0;
  let token: string | null = null;

  for (let ci = 0; ci < updatedCases.length; ci++) {
    const c = updatedCases[ci];
    const photos = c.photos as string[];
    if (!photos || photos.length === 0) continue;

    const newPhotos: string[] = [];

    for (let pi = 0; pi < photos.length; pi++) {
      const photoUrl = photos[pi];
      const { parsePhotoUrl } = await import("./feishu");
      const parsed = parsePhotoUrl(photoUrl);
      if (!parsed) {
        newPhotos.push(photoUrl);
        continue;
      }

      totalPhotos++;

      const { getTenantToken, clearCachedToken, getDownloadUrl, fetchWithRetry, extFromContentType } = await import("./feishu");

      if (!token) {
        try {
          token = await getTenantToken();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          throw new Error(`飞书 token 获取失败: ${msg}`);
        }
      }

      let downloadUrl: string;
      try {
        downloadUrl = await getDownloadUrl(parsed.mediaId, token, parsed.tableId, parsed.rev);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        if (errMsg.includes("token 过期")) {
          clearCachedToken();
          token = await getTenantToken();
          downloadUrl = await getDownloadUrl(parsed.mediaId, token, parsed.tableId, parsed.rev);
        } else {
          throw new Error(`获取图片下载 URL 失败 (${parsed.mediaId}): ${errMsg}`);
        }
      }

      const res = await fetchWithRetry(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`图片下载失败 (${parsed.mediaId}): HTTP ${res.status}`);
      }

      const rawBuffer = Buffer.from(await res.arrayBuffer());

      // Compute hash for dedup
      const hash = crypto.createHash("sha256").update(rawBuffer).digest("hex");

      const contentType = res.headers.get("content-type") || "image/jpeg";
      const sourceExt = extFromContentType(contentType);
      const caseId = c.id as number;
      const sourceFilename = `${caseId}-${pi}.${sourceExt}`;
      const filename = `${caseId}-${pi}.jpg`;
      const filePath = path.join(imagesDir, filename);

      // Check for duplicate: reuse existing image URL (prevents duplicate embedding in PDF)
      const existingPath = hashDedupMap.get(hash);
      if (existingPath) {
        const existingFilename = path.basename(existingPath);
        newPhotos.push(`/api/reports/${slug}/images/${existingFilename}`);
        dedupCount++;
        continue;
      }

      const optimized = await optimizeImage(rawBuffer, sourceFilename);
      fs.writeFileSync(filePath, optimized);

      // Store optimized file hash for future dedup
      const optHash = crypto.createHash("sha256").update(optimized).digest("hex");
      hashDedupMap.set(hash, filePath);
      hashDedupMap.set(optHash, filePath);

      newPhotos.push(`/api/reports/${slug}/images/${filename}`);
    }

    c.photos = newPhotos;
  }

  return { cases: updatedCases, dedupCount, totalPhotos };
}

function getDirectoryBytes(dir: string): number {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir).reduce((total, filename) => {
    const stat = fs.statSync(path.join(dir, filename));
    return total + (stat.isFile() ? stat.size : 0);
  }, 0);
}

// ── PDF Generation from Snapshot ─────────────────────────

function getBaseUrl(requestBaseUrl?: string): string {
  const configuredUrl = process.env.PUBLISH_BASE_URL;
  const requestUrl = requestBaseUrl ? new URL(requestBaseUrl) : null;
  const isLoopbackRequest =
    requestUrl?.hostname === "localhost" ||
    requestUrl?.hostname === "127.0.0.1" ||
    requestUrl?.hostname === "[::1]" ||
    requestUrl?.hostname === "::1";
  const candidate =
    isLoopbackRequest || process.env.NODE_ENV !== "production"
      ? requestBaseUrl || configuredUrl
      : configuredUrl;
  if (candidate) {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("发布访问地址必须使用 HTTP 或 HTTPS");
    }
    return parsed.origin;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("PUBLISH_BASE_URL 未配置。生产环境必须显式设置此变量。");
  }
  throw new Error("无法识别当前工作台地址，请刷新页面后重试或设置 PUBLISH_BASE_URL");
}

async function generatePdfFromSnapshot(
  slug: string,
  tmpDir: string,
  requestBaseUrl?: string,
): Promise<void> {
  const { chromium } = await import("playwright");
  const { generateAuthCookieValue } = await import("./auth");

  const baseUrl = getBaseUrl(requestBaseUrl);
  const healthUrl = baseUrl.replace(/\/$/, "") + "/";

  let isAlive = false;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(healthUrl, { signal: controller.signal });
    clearTimeout(timeout);
    isAlive = res.ok;
  } catch {
    isAlive = false;
  }

  if (!isAlive) {
    throw new Error(`服务未运行 (${healthUrl})，请先启动 npm run dev 或设置 PUBLISH_BASE_URL`);
  }

  const printUrl = `${baseUrl.replace(/\/$/, "")}/api/workstation/snapshot-print?slug=${encodeURIComponent(slug)}`;
  const pdfPath = path.join(tmpDir, "report.pdf");

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();

    const cookieValue = generateAuthCookieValue();
    if (cookieValue) {
      const isSecure = baseUrl.startsWith("https://");
      await context.addCookies([{
        name: "workstation-auth",
        value: cookieValue,
        domain: new URL(baseUrl).hostname,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
        secure: isSecure,
      }]);
    }

    const page = await context.newPage();
    await page.goto(printUrl, { waitUntil: "networkidle" });

    try {
      await page.waitForFunction(
        () => {
          const imgs = Array.from(document.querySelectorAll("img"));
          if (imgs.length === 0) return true;
          return imgs.every((img) => img.complete && img.naturalWidth > 0);
        },
        { timeout: 20000 },
      );
    } catch {
      const stuck = await page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((img) => !(img.complete && img.naturalWidth > 0))
          .map((img) => ({ src: img.src, complete: img.complete, w: img.naturalWidth, h: img.naturalHeight })),
      );
      if (stuck.length > 0) {
        console.warn(`[PDF] ${stuck.length} images did not load within 20s:`);
        for (const img of stuck) {
          console.warn(`  - ${img.src} (complete=${img.complete}, ${img.w}x${img.h})`);
        }
      }
    }

    const imgResults = await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll("img"));
      const results: Array<{ src: string; ok: boolean; w: number; h: number; visible: boolean }> = [];

      await Promise.allSettled(
        imgs.map(async (img) => {
          const src = img.src || "(no src)";
          const rect = img.getBoundingClientRect();
          const visible = rect.width > 0 && rect.height > 0;

          try {
            await img.decode();
          } catch {
            // decode failed — image data may be broken
          }

          results.push({
            src,
            ok: img.naturalWidth > 0 && img.naturalHeight > 0,
            w: img.naturalWidth,
            h: img.naturalHeight,
            visible,
          });
        }),
      );

      return results;
    });

    const total = imgResults.length;
    const loaded = imgResults.filter((r) => r.ok).length;
    const visible = imgResults.filter((r) => r.visible).length;
    const failed = imgResults.filter((r) => !r.ok);

    console.log(`[PDF] Images: ${loaded}/${total} loaded, ${visible}/${total} visible`);
    if (failed.length > 0) {
      console.warn("[PDF] Failed images:");
      for (const img of failed) {
        console.warn(`  - ${img.src} (${img.w}x${img.h}, visible=${img.visible})`);
      }
    }

    await page.waitForTimeout(2000);

    await page.pdf({
      path: pdfPath,
      format: "A4",
      landscape: true,
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
  } finally {
    await browser.close();
  }

  if (!fs.existsSync(pdfPath)) {
    throw new Error("PDF 文件未生成");
  }

  const pdfSizeMB = fs.statSync(pdfPath).size / (1024 * 1024);
  console.log(`[PDF] 生成完成，体积 ${pdfSizeMB.toFixed(1)} MB`);

  if (pdfSizeMB > 50) {
    console.warn(`[PDF] 体积超标 (${pdfSizeMB.toFixed(1)} MB > 50 MB)，降质重试...`);
    const imagesDir = path.join(tmpDir, "images");
    const reoptResult = await reoptimizeImagesInDir(imagesDir, {
      maxDimension: 1000,
      jpegQuality: 60,
    });
    console.log(`[PDF] 已重新优化 ${reoptResult.count} 张图片 (共 ${(reoptResult.totalBytes / (1024 * 1024)).toFixed(1)} MB)`);

    const browser2 = await chromium.launch();
    try {
      const context2 = await browser2.newContext();
      const cookieValue2 = generateAuthCookieValue();
      if (cookieValue2) {
        const isSecure2 = baseUrl.startsWith("https://");
        await context2.addCookies([{
          name: "workstation-auth",
          value: cookieValue2,
          domain: new URL(baseUrl).hostname,
          path: "/",
          httpOnly: true,
          sameSite: "Lax" as const,
          secure: isSecure2,
        }]);
      }
      const page2 = await context2.newPage();
      await page2.goto(printUrl, { waitUntil: "networkidle" });
      await page2.waitForTimeout(2000);

      await page2.pdf({
        path: pdfPath,
        format: "A4",
        landscape: true,
        printBackground: true,
        margin: { top: "0", right: "0", bottom: "0", left: "0" },
      });
    } finally {
      await browser2.close();
    }

    const retrySizeMB = fs.statSync(pdfPath).size / (1024 * 1024);
    console.log(`[PDF] 降质后体积 ${retrySizeMB.toFixed(1)} MB`);
    if (retrySizeMB > 50) {
      throw new Error(`PDF 体积仍超标: ${retrySizeMB.toFixed(1)} MB > 50 MB，请检查图片源文件`);
    }
  } else if (pdfSizeMB > 30) {
    console.warn(`[PDF] 体积偏大 (${pdfSizeMB.toFixed(1)} MB)，建议后续进一步压缩`);
  }
}

// ── Atomic Switch ────────────────────────────────────────

function atomicSwitch(slug: string, tmpDir: string): { finalDir: string; backupDir: string | null } {
  const finalDir = path.join(PUBLISHED_DIR, slug);
  const backupDir = path.join(PUBLISHED_DIR, `.bak-${slug}`);

  if (fs.existsSync(backupDir)) {
    fs.rmSync(backupDir, { recursive: true, force: true });
  }

  if (fs.existsSync(finalDir)) {
    fs.renameSync(finalDir, backupDir);
  }

  fs.renameSync(tmpDir, finalDir);

  return { finalDir, backupDir: fs.existsSync(backupDir) ? backupDir : null };
}

function rollbackSwitch(slug: string, backupDir: string | null) {
  const finalDir = path.join(PUBLISHED_DIR, slug);

  if (fs.existsSync(finalDir)) {
    fs.rmSync(finalDir, { recursive: true, force: true });
  }

  if (backupDir && fs.existsSync(backupDir)) {
    fs.renameSync(backupDir, finalDir);
  }
}

// ── Post-publish Verification ────────────────────────────

function verifyPublish(slug: string): PublishVerification {
  const baseDir = path.join(PUBLISHED_DIR, slug);
  const metaPath = path.join(baseDir, "meta.json");
  const pdfPath = path.join(baseDir, "report.pdf");
  const imagesDir = path.join(baseDir, "images");
  const reportPath = path.join(baseDir, "report.json");

  const pageAccessible = fs.existsSync(metaPath);
  const pdfExists = fs.existsSync(pdfPath);
  let expectedImages = 0;

  if (fs.existsSync(reportPath)) {
    try {
      const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
      expectedImages = (report.includedIssues || []).reduce(
        (sum: number, issue: { photos?: unknown[] }) =>
          sum + (Array.isArray(issue.photos) ? issue.photos.length : 0),
        0,
      );
    } catch {
      expectedImages = -1;
    }
  }

  let totalImages = 0;
  let imageCount = 0;
  if (fs.existsSync(imagesDir)) {
    const files = fs.readdirSync(imagesDir);
    totalImages = files.length;
    imageCount = files.filter((f) => {
      const stat = fs.statSync(path.join(imagesDir, f));
      return stat.isFile() && stat.size > 0;
    }).length;
  }

  // Extract unique referenced filenames from all photo URLs
  const uniqueRefs = new Set<string>();
  if (expectedImages > 0 && fs.existsSync(reportPath)) {
    const report = JSON.parse(fs.readFileSync(reportPath, "utf-8"));
    for (const issue of report.includedIssues || []) {
      for (const photoUrl of (Array.isArray(issue.photos) ? issue.photos : [])) {
        const match = /[^/]+$/.exec(String(photoUrl));
        if (match) uniqueRefs.add(match[0]);
      }
    }
  }
  const uniqueCount = uniqueRefs.size;
  const dedupCount = Math.max(0, expectedImages - uniqueCount);

  let missingCount = 0;
  let orphanCount = 0;
  if (uniqueCount > 0 && fs.existsSync(imagesDir)) {
    const files = fs.readdirSync(imagesDir).filter((f) => {
      const stat = fs.statSync(path.join(imagesDir, f));
      return stat.isFile() && stat.size > 0;
    });
    const fileSet = new Set(files.map((f) => path.basename(f)));
    for (const ref of uniqueRefs) {
      if (!fileSet.has(ref)) missingCount++;
    }
    orphanCount = files.filter((f) => !uniqueRefs.has(path.basename(f))).length;
  }

  const passed =
    pageAccessible &&
    pdfExists &&
    expectedImages > 0 &&
    imageCount === totalImages &&
    missingCount === 0 &&
    orphanCount === 0;

  return {
    pageAccessible,
    pdfExists,
    imageCount,
    totalImages,
    expectedImages,
    dedupCount,
    missingCount,
    orphanCount,
    passed,
  };
}

// ── Last Publish Info ────────────────────────────────────

export function getLastPublishInfo(): LastPublishInfo {
  if (!fs.existsSync(PUBLISHED_DIR)) return { hasPublished: false };

  const dirs = fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."));

  if (dirs.length === 0) return { hasPublished: false };

  let latest: { dir: string; publishedAt: string } | null = null;
  for (const dir of dirs) {
    const metaPath = path.join(PUBLISHED_DIR, dir.name, "meta.json");
    if (!fs.existsSync(metaPath)) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
      if (!latest || (meta.publishedAt && meta.publishedAt > latest.publishedAt)) {
        latest = { dir: dir.name, publishedAt: meta.publishedAt || "" };
      }
    } catch { /* skip */ }
  }

  if (!latest) return { hasPublished: false };

  const metaPath = path.join(PUBLISHED_DIR, latest.dir, "meta.json");
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
    return {
      hasPublished: true,
      period: meta.period,
      slug: latest.dir,
      publishedAt: meta.publishedAt,
      caseCount: meta.stats?.total,
      reportUrl: `/reports/${latest.dir}`,
    };
  } catch {
    return { hasPublished: false };
  }
}

export function getPublishedCount(): number {
  if (!fs.existsSync(PUBLISHED_DIR)) return 0;
  return fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".")).length;
}

// ── Rollback ─────────────────────────────────────────────

export function rollbackPublish(slug: string): RollbackResult {
  if (!/^[a-zA-Z0-9-]+$/.test(slug)) {
    return { success: false, error: "无效的 slug" };
  }

  const backupDir = path.join(PUBLISHED_DIR, `.bak-${slug}`);
  const finalDir = path.join(PUBLISHED_DIR, slug);

  if (!fs.existsSync(backupDir)) {
    return { success: false, error: `未找到备份 .bak-${slug}，无法回滚` };
  }

  try {
    if (fs.existsSync(finalDir)) {
      fs.rmSync(finalDir, { recursive: true, force: true });
    }
    fs.renameSync(backupDir, finalDir);
    return { success: true, slug, restoredFrom: `.bak-${slug}` };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: `回滚失败: ${message}` };
  }
}

export function hasBackup(slug: string): boolean {
  return fs.existsSync(path.join(PUBLISHED_DIR, `.bak-${slug}`));
}

// ── Main Publish Function ────────────────────────────────

export async function publishReport(requestBaseUrl?: string): Promise<PublishResult> {
  const hasQualityData = fs.existsSync(OUTPUT_PATH) || fs.existsSync(path.join(ROOT, "data", "runtime", "quality-issues.json"));
  if (!hasQualityData) {
    return { success: false, error: "请先完成数据同步" };
  }
  const hasAiData = fs.existsSync(AI_INSIGHTS_PATH) || fs.existsSync(path.join(ROOT, "data", "runtime", "ai-insights.json"));
  if (!hasAiData) {
    return { success: false, error: "请先确认 AI 内容" };
  }

  const reportMeta = getReportMeta();
  if (!reportMeta.reportPeriod) {
    return { success: false, error: "未找到汇报期次" };
  }

  const period = reportMeta.reportPeriod;
  const displayPeriod = formatReportPeriod(period);
  const slug = periodToSlug(period);
  const isRepublish = fs.existsSync(path.join(PUBLISHED_DIR, slug));
  const tmpDir = path.join(PUBLISHED_DIR, `.tmp-${slug}`);
  const imagesDir = path.join(tmpDir, "images");
  let stage: PublishResult["failedStage"] = "snapshot";
  let switchResult: { finalDir: string; backupDir: string | null } | null = null;

  cleanupDir(tmpDir);

  try {
    // 2. Prepare data — prefer runtime JSON
    const runtimeQualityPath = path.join(ROOT, "data", "runtime", "quality-issues.json");
    let allCases: Record<string, unknown>[];
    if (fs.existsSync(runtimeQualityPath)) {
      allCases = JSON.parse(fs.readFileSync(runtimeQualityPath, "utf-8"));
    } else {
      const issuesContent = fs.readFileSync(OUTPUT_PATH, "utf-8");
      allCases = parseQualityIssues(issuesContent);
    }

    // Postgres mode: override selection states from database
    if (getWorkstationDataSource() === "postgres") {
      try {
        const prisma = getPrisma();
        const periodRecord = await prisma.reportPeriod.findUnique({ where: { period } });
        if (periodRecord) {
          const selectionStates = await prisma.caseSelectionState.findMany({
            where: { reportPeriodId: periodRecord.id },
          });
          const selectionMap = new Map(selectionStates.map((s) => [s.caseId, s]));
          for (const c of allCases) {
            const sel = selectionMap.get(String(c.id));
            if (sel) {
              c.includedInReport = sel.isIncluded;
              c.isKeyCase = sel.isKeyCase;
              c.isTypical = sel.isTypical;
            }
          }
        }
      } catch (e) {
        console.error("数据库案例选择状态读取失败，回退到文件数据:", e);
      }
    }

    const includedCases = allCases.filter((c) => c.includedInReport === true);
    const keyCasesList = includedCases.filter((c) => c.isKeyCase === true);
    const typicalCasesList = sortTypicalCases(
      includedCases.filter((c) => c.isTypicalCase === true),
    );

    const reportStats = calculateReportStats(includedCases);
    const totalWaterVolume = reportStats.totalWaterVolume;

    const typeMap: Record<string, number> = {};
    for (const c of includedCases) {
      const pt = (c.problemType as string) || "其他";
      typeMap[pt] = (typeMap[pt] || 0) + 1;
    }
    const problemTypeStats = Object.entries(typeMap)
      .map(([name, count]) => ({ name, count, percentage: Math.round((count / includedCases.length) * 100) }))
      .sort((a, b) => b.count - a.count);

    const CASES_PER_PAGE = 6;
    const typicalCasePages: Record<string, unknown>[][] = [];
    for (let i = 0; i < typicalCasesList.length; i += CASES_PER_PAGE) {
      typicalCasePages.push(typicalCasesList.slice(i, i + CASES_PER_PAGE));
    }

    // 3. Download images
    stage = "snapshot";
    const snapshotResult = await snapshotImages(includedCases, imagesDir, slug);
    const casesWithLocalImages = snapshotResult.cases;

    const initialImageBytes = getDirectoryBytes(imagesDir);
    if (initialImageBytes > PDF_IMAGE_BUDGET_BYTES) {
      const budgetResult = await reoptimizeImagesInDir(imagesDir, {
        maxDimension: 1000,
        jpegQuality: 60,
      });
      console.log(
        `[PDF] 图片预处理：${budgetResult.count} 张，` +
        `${(initialImageBytes / (1024 * 1024)).toFixed(1)} MB -> ` +
        `${(budgetResult.totalBytes / (1024 * 1024)).toFixed(1)} MB`,
      );
    }

    const caseImageMap = new Map<number, string[]>();
    for (const c of casesWithLocalImages) {
      caseImageMap.set(c.id as number, c.photos as string[]);
    }
    const updatedTypicalCases = typicalCasesList.map((c) => ({
      ...c,
      photos: caseImageMap.get(c.id as number) || c.photos,
    }));
    const updatedTypicalCasePages = typicalCasePages.map((page) =>
      page.map((c) => ({
        ...c,
        photos: caseImageMap.get(c.id as number) || c.photos,
      })),
    );

    // 4. Write JSON files
    fs.mkdirSync(tmpDir, { recursive: true });

    const publishedAt = new Date().toISOString();

    const reportJson = {
      reportMeta: {
        reportPeriod: displayPeriod,
        reportDepartment: reportMeta.reportDepartment || "客服区",
      },
      includedIssues: casesWithLocalImages,
      keyCases: keyCasesList.map((c) => c.id),
      typicalCases: updatedTypicalCases,
      typicalCasePages: updatedTypicalCasePages,
      CASES_PER_PAGE,
      stats: {
        ...reportStats,
        keyCaseCount: keyCasesList.length,
        typicalCaseCount: updatedTypicalCases.length,
      },
      problemTypeStats,
    };

    fs.writeFileSync(path.join(tmpDir, "report.json"), JSON.stringify(reportJson, null, 2), "utf-8");

    fs.writeFileSync(path.join(tmpDir, "meta.json"), JSON.stringify({
      period: displayPeriod,
      slug,
      department: reportMeta.reportDepartment || "客服区",
      publishedAt,
      stats: {
        total: includedCases.length,
        keyCases: keyCasesList.length,
        typicalCases: updatedTypicalCases.length,
        totalWaterVolume,
      },
    }, null, 2), "utf-8");

    // Read AI insights — prefer runtime JSON
    const runtimeAiPath = path.join(ROOT, "data", "runtime", "ai-insights.json");
    let aiRootCauses: Array<{ title: string; desc: string }> = [];
    let aiImprovements: Array<{ title: string; desc: string }> = [];
    if (fs.existsSync(runtimeAiPath)) {
      try {
        const aiJson = JSON.parse(fs.readFileSync(runtimeAiPath, "utf-8"));
        aiRootCauses = aiJson.rootCauses || [];
        aiImprovements = aiJson.improvements || [];
      } catch { /* fall through */ }
    }
    if (aiRootCauses.length === 0 && fs.existsSync(AI_INSIGHTS_PATH)) {
      const aiContent = fs.readFileSync(AI_INSIGHTS_PATH, "utf-8");
      const rootCausesMatch = aiContent.match(/export const rootCauses\s*=\s*\[([\s\S]*?)\];/);
      const improvementsMatch = aiContent.match(/export const improvements\s*=\s*\[([\s\S]*?)\];/);
      if (rootCausesMatch) {
        aiRootCauses = parseInsightsArray(rootCausesMatch[1]);
        aiImprovements = improvementsMatch ? parseInsightsArray(improvementsMatch[1]) : [];
      }
    }

    if (aiRootCauses.length > 0) {
      fs.writeFileSync(path.join(tmpDir, "ai-insights.json"), JSON.stringify({
        rootCauses: aiRootCauses,
        improvements: aiImprovements,
      }, null, 2), "utf-8");
    }

    // 5. Generate PDF
    stage = "pdf";
    await generatePdfFromSnapshot(slug, tmpDir, requestBaseUrl);

    // 6. Atomic switch
    stage = "switch";
    switchResult = atomicSwitch(slug, tmpDir);

    // 7. Verify
    stage = "verification";
    const verification = verifyPublish(slug);
    if (!verification.passed) {
      throw new Error(
        `发布快照不完整：meta=${verification.pageAccessible ? "正常" : "缺失"}，` +
        `PDF=${verification.pdfExists ? "正常" : "缺失"}，` +
        `图片=${verification.imageCount}/${verification.expectedImages}，` +
        `去重=${verification.dedupCount}，缺失=${verification.missingCount}，孤立=${verification.orphanCount}`,
      );
    }

    return {
      success: true,
      period,
      slug,
      path: path.join(PUBLISHED_DIR, slug),
      caseCount: includedCases.length,
      keyCases: keyCasesList.length,
      typicalCases: updatedTypicalCases.length,
      totalWaterVolume,
      publishedAt,
      pdfUrl: `/api/reports/${slug}/pdf`,
      reportUrl: `/reports/${slug}`,
      verification,
      isRepublish,
      imageStats: {
        total: snapshotResult.totalPhotos,
        dedup: snapshotResult.dedupCount,
      },
    };
  } catch (err: unknown) {
    // Cleanup temp dir on failure
    cleanupDir(tmpDir);

    // Rollback atomic switch if we already switched
    if (switchResult) {
      rollbackSwitch(slug, switchResult.backupDir);
    }

    const message = err instanceof Error ? err.message : "Unknown error";
    return {
      success: false,
      error: `[${stage}] ${message}`,
      failedStage: stage,
    };
  }
}

function parseInsightsArray(content: string): Array<{ title: string; desc: string }> {
  const result: Array<{ title: string; desc: string }> = [];
  const items = content.matchAll(/\{\s*title:\s*"([^"]*)"\s*,\s*desc:\s*"([^"]*)"\s*\}/g);
  for (const match of items) {
    result.push({ title: match[1], desc: match[2] });
  }
  return result;
}

// ── Image Check ──────────────────────────────────────────

export async function runImageCheck(): Promise<{
  ok: boolean;
  total: number;
  checked: number;
  warnings: string[];
}> {
  const issuesContent = fs.readFileSync(OUTPUT_PATH, "utf-8");
  const allCases = parseQualityIssues(issuesContent);
  const cases = allCases.filter((c) => c.includedInReport === true);

  const warnings: string[] = [];
  let checked = 0;

  const { getTenantToken } = await import("./feishu");
  let token: string | null = null;

  for (const c of cases) {
    const photos = c.photos as string[] | undefined;
    if (!photos || photos.length === 0) continue;

    for (const photoUrl of photos) {
      checked++;
      const { parsePhotoUrl, fetchWithRetry } = await import("./feishu");
      const parsed = parsePhotoUrl(photoUrl);
      if (!parsed) continue;

      if (!token) {
        try {
          token = await getTenantToken();
        } catch {
          warnings.push(`[${c.id}] Token 获取失败`);
          continue;
        }
      }

      try {
        const { getDownloadUrl } = await import("./feishu");
        const downloadUrl = await getDownloadUrl(parsed.mediaId, token, parsed.tableId, parsed.rev);
        const res = await fetchWithRetry(downloadUrl, {
          headers: { Authorization: `Bearer ${token}` },
          method: "HEAD",
        });

        if (!res.ok) {
          warnings.push(`[${c.id}] ${photoUrl.slice(0, 40)}... HTTP ${res.status}`);
        }
      } catch {
        warnings.push(`[${c.id}] ${photoUrl.slice(0, 40)}... 检查失败`);
      }
    }
  }

  return { ok: warnings.length === 0, total: cases.length, checked, warnings };
}

// ── Generate PDF ─────────────────────────────────────────

export async function generatePdf(): Promise<{
  success: boolean;
  error?: string;
  pdfUrl?: string;
}> {
  const reportMeta = getReportMeta();
  if (!reportMeta.reportPeriod) {
    return { success: false, error: "未找到汇报期次" };
  }
  const period = reportMeta.reportPeriod;
  const slug = periodToSlug(period);
  const publishDir = path.join(PUBLISHED_DIR, slug);

  if (!fs.existsSync(publishDir)) {
    return { success: false, error: "请先发布汇报" };
  }

  const tmpDir = path.join(PUBLISHED_DIR, `.tmp-${slug}`);
  cleanupDir(tmpDir);
  fs.mkdirSync(tmpDir, { recursive: true });

  // Copy images from published dir so reoptimization can work if PDF exceeds budget
  const srcImagesDir = path.join(publishDir, "images");
  const tmpImagesDir = path.join(tmpDir, "images");
  if (fs.existsSync(srcImagesDir)) {
    fs.mkdirSync(tmpImagesDir, { recursive: true });
    for (const f of fs.readdirSync(srcImagesDir)) {
      fs.copyFileSync(path.join(srcImagesDir, f), path.join(tmpImagesDir, f));
    }
  }

  // Copy JSON files so loadSnapshot() finds the tmp dir and adds ?snapshot=1 to images
  for (const jsonFile of ["report.json", "ai-insights.json", "meta.json"]) {
    const srcFile = path.join(publishDir, jsonFile);
    const dstFile = path.join(tmpDir, jsonFile);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, dstFile);
    }
  }

  try {
    await generatePdfFromSnapshot(slug, tmpDir, undefined);

    const pdfPath = path.join(publishDir, "report.pdf");
    const newPdfPath = path.join(tmpDir, "report.pdf");
    fs.copyFileSync(newPdfPath, pdfPath);

    cleanupDir(tmpDir);

    return { success: true, pdfUrl: `/api/reports/${slug}/pdf` };
  } catch (err: unknown) {
    cleanupDir(tmpDir);
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: message };
  }
}
