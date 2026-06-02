/**
 * Workstation shared library
 * Reusable functions for the report preparation workflow
 */

import fs from "fs";
import path from "path";
import { exec } from "child_process";
import {
  getTenantToken,
  clearCachedToken,
  getDownloadUrl,
  fetchWithRetry,
  parsePhotoUrl,
  extFromContentType,
} from "./feishu";

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, ".env");
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const AI_DRAFT_PATH = path.join(ROOT, "src", "data", "ai-insights-draft.ts");
const AI_INSIGHTS_PATH = path.join(ROOT, "src", "data", "ai-insights.ts");
const REPORT_META_PATH = path.join(ROOT, "src", "data", "report-meta.ts");
const CUSTOMER_MASTER_PATH = path.join(ROOT, "data", "customer-master.csv");
const PUBLISHED_DIR = path.join(ROOT, "data", "published-reports");

// ── Environment ──────────────────────────────────────────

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

// ── Data Status ──────────────────────────────────────────

export interface DataStatus {
  hasQualityIssues: boolean;
  hasReportMeta: boolean;
  hasAiInsights: boolean;
  hasAiDraft: boolean;
  hasCustomerMaster: boolean;
  reportPeriod?: string;
  generatedAt?: string;
  caseCount?: number;
}

export function getDataStatus(): DataStatus {
  const status: DataStatus = {
    hasQualityIssues: fs.existsSync(OUTPUT_PATH),
    hasReportMeta: fs.existsSync(REPORT_META_PATH),
    hasAiInsights: fs.existsSync(AI_INSIGHTS_PATH),
    hasAiDraft: fs.existsSync(AI_DRAFT_PATH),
    hasCustomerMaster: fs.existsSync(CUSTOMER_MASTER_PATH),
  };

  if (status.hasReportMeta) {
    const content = fs.readFileSync(REPORT_META_PATH, "utf-8");
    const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
    const dateMatch = content.match(/generatedAt:\s*"([^"]*)"/);
    if (periodMatch) status.reportPeriod = periodMatch[1];
    if (dateMatch) status.generatedAt = dateMatch[1];
  }

  if (status.hasQualityIssues) {
    const content = fs.readFileSync(OUTPUT_PATH, "utf-8");
    const matches = content.match(/id: \d+/g);
    status.caseCount = matches ? matches.length : 0;
  }

  return status;
}

// ── Feishu Sync ──────────────────────────────────────────

export async function syncFeishuData(): Promise<{
  success: boolean;
  caseCount?: number;
  keyCases?: number;
  typicalCases?: number;
  error?: string;
}> {
  return new Promise((resolve) => {
    exec(
      "node scripts/sync-feishu.mjs",
      { cwd: ROOT },
      (error: Error | null, stdout: string, stderr: string) => {
        if (error) {
          resolve({
            success: false,
            error: stderr || "同步失败",
          });
        } else {
          const caseMatch = stdout.match(/总案例数：(\d+)/);
          const keyMatch = stdout.match(/重点案例数：(\d+)/);
          const typicalMatch = stdout.match(/典型案例数：(\d+)/);

          resolve({
            success: true,
            caseCount: caseMatch ? parseInt(caseMatch[1]) : 0,
            keyCases: keyMatch ? parseInt(keyMatch[1]) : 0,
            typicalCases: typicalMatch ? parseInt(typicalMatch[1]) : 0,
          });
        }
      }
    );
  });
}

// ── Customer Master ──────────────────────────────────────

export function loadCustomerMaster(): Map<string, { customerName: string; area: string; installationAddress: string }> {
  const map = new Map();
  if (!fs.existsSync(CUSTOMER_MASTER_PATH)) {
    return map;
  }

  const content = fs.readFileSync(CUSTOMER_MASTER_PATH, "utf-8");
  const lines = content.split("\n").filter((line) => line.trim());
  if (lines.length < 2) return map;

  const header = parseCsvLine(lines[0]);
  const regIdx = header.indexOf("注册号");
  const nameIdx = header.indexOf("户名");
  const areaIdx = header.indexOf("客服区");
  const addrIdx = header.indexOf("装表位置");

  if (regIdx === -1) return map;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const regNo = (cols[regIdx] || "").trim();
    if (!regNo) continue;
    map.set(regNo, {
      customerName: nameIdx >= 0 ? (cols[nameIdx] || "").trim() : "",
      area: areaIdx >= 0 ? (cols[areaIdx] || "").trim() : "",
      installationAddress: addrIdx >= 0 ? (cols[addrIdx] || "").trim() : "",
    });
  }

  return map;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

// ── Report Meta ──────────────────────────────────────────

function isValidChinese(s: string): boolean {
  return s.length > 0 && !s.includes("�");
}

export function getReportMeta(): { reportPeriod?: string; reportDepartment?: string; generatedAt?: string } {
  if (!fs.existsSync(REPORT_META_PATH)) return {};
  const content = fs.readFileSync(REPORT_META_PATH, "utf-8");
  const meta: { reportPeriod?: string; reportDepartment?: string; generatedAt?: string } = {};
  const periodMatch = content.match(/reportPeriod:\s*"([^"]*)"/);
  const deptMatch = content.match(/reportDepartment:\s*"([^"]*)"/);
  const dateMatch = content.match(/generatedAt:\s*"([^"]*)"/);
  if (periodMatch && isValidChinese(periodMatch[1])) meta.reportPeriod = periodMatch[1];
  if (deptMatch && isValidChinese(deptMatch[1])) meta.reportDepartment = deptMatch[1];
  if (dateMatch) meta.generatedAt = dateMatch[1];
  return meta;
}

// ── AI Draft ─────────────────────────────────────────────

export async function generateAiDraft(): Promise<{
  success: boolean;
  rootCauses?: number;
  improvements?: number;
  caseCount?: number;
  keyCases?: number;
  typicalCases?: number;
  error?: string;
}> {
  try {
    const env = loadEnv();
    const deepseekKey = env.DEEPSEEK_API_KEY;

    if (!deepseekKey) {
      return { success: false, error: "未配置 DEEPSEEK_API_KEY" };
    }

    if (!fs.existsSync(OUTPUT_PATH)) {
      return { success: false, error: "请先完成数据准备" };
    }

    const reportMeta = getReportMeta();
    if (!reportMeta.reportPeriod) {
      return { success: false, error: "未找到汇报期次信息" };
    }

    const { generateInsights, generateDraftTs } = await import("../../scripts/lib/deepseek.mjs");

    const content = fs.readFileSync(OUTPUT_PATH, "utf-8");
    const allCases = parseQualityIssues(content);
    const cases = allCases.filter((c) => c.includedInReport === true);

    if (cases.length === 0) {
      return { success: false, error: "没有纳入汇报的案例，请先在案例选择中保存" };
    }

    const insights = await generateInsights(deepseekKey, cases);
    const draftTs = generateDraftTs(insights, reportMeta.reportPeriod);
    fs.writeFileSync(AI_DRAFT_PATH, draftTs, "utf-8");

    return {
      success: true,
      rootCauses: insights.rootCauses.length,
      improvements: insights.improvements.length,
      caseCount: cases.length,
      keyCases: cases.filter((c) => c.isKeyCase === true).length,
      typicalCases: cases.filter((c) => c.isTypicalCase === true).length,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: message };
  }
}

function parseQualityIssues(content: string): Record<string, unknown>[] {
  const issues: Record<string, unknown>[] = [];
  const regex = /\{\s*id:\s*(\d+)[^}]*\}/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const objStr = match[0];
    const issue: Record<string, unknown> = {};

    const extract = (key: string) => {
      const m = objStr.match(new RegExp(`${key}:\\s*"([^"]*)"`));
      return m ? m[1] : "";
    };

    const extractNum = (key: string) => {
      const m = objStr.match(new RegExp(`${key}:\\s*(\\d+|null)`));
      return m ? (m[1] === "null" ? null : Number(m[1])) : null;
    };

    const extractBool = (key: string) => {
      return objStr.includes(`${key}: true`);
    };

    const extractPhotos = (): string[] => {
      const m = objStr.match(/photos:\s*\[([^\]]*)\]/);
      if (!m) return [];
      return m[1]
        .split(",")
        .map((s) => s.trim().replace(/^"|"$/g, ""))
        .filter(Boolean);
    };

    issue.id = Number(match[1]);
    issue.area = extract("area");
    issue.registrationNumber = extract("registrationNumber");
    issue.customerName = extract("customerName");
    issue.problemType = extract("problemType");
    issue.waterVolumeStatus = extract("waterVolumeStatus");
    issue.waterVolume = extractNum("waterVolume");
    issue.description = extract("description");
    issue.photos = extractPhotos();
    issue.includedInReport = extractBool("includedInReport");
    issue.reportPeriod = extract("reportPeriod");
    issue.isKeyCase = extractBool("isKeyCase");
    issue.isTypicalCase = extractBool("isTypicalCase");
    issue.displayOrder = extractNum("displayOrder");
    issue.reportChapter = extract("reportChapter");
    issue.reviewDate = extract("reviewDate");
    issue.handlingStatus = extract("handlingStatus");
    issue.installationAddress = extract("installationAddress");

    issues.push(issue);
  }

  return issues;
}

// ── Case Inclusion Update ─────────────────────────────────

export function updateCaseInclusion(changes: { id: number; included: boolean }[]): number {
  if (!fs.existsSync(OUTPUT_PATH)) {
    throw new Error("quality-issues.ts not found");
  }

  let content = fs.readFileSync(OUTPUT_PATH, "utf-8");
  let updated = 0;

  for (const change of changes) {
    const lineRegex = new RegExp(
      `(^.*\\bid:\\s*${change.id}\\b.*includedInReport:\\s*)(true|false)(.*$)`,
      "m"
    );
    if (lineRegex.test(content)) {
      content = content.replace(lineRegex, `$1${change.included}$3`);
      updated++;
    }
  }

  fs.writeFileSync(OUTPUT_PATH, content, "utf-8");
  return updated;
}

// ── Publish Report ───────────────────────────────────────

export interface PublishVerification {
  pageAccessible: boolean;
  pdfExists: boolean;
  imageCount: number;
  totalImages: number;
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
  error?: string;
}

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
): Promise<Record<string, unknown>[]> {
  fs.mkdirSync(imagesDir, { recursive: true });

  const updatedCases: Record<string, unknown>[] = includedCases.map((c) => {
    const photos = c.photos as string[] | undefined;
    if (!photos || photos.length === 0) return { ...c, photos: [] };
    return { ...c, photos: [...photos] };
  });

  let token: string | null = null;

  for (let ci = 0; ci < updatedCases.length; ci++) {
    const c = updatedCases[ci];
    const photos = c.photos as string[];
    if (!photos || photos.length === 0) continue;

    const newPhotos: string[] = [];

    for (let pi = 0; pi < photos.length; pi++) {
      const photoUrl = photos[pi];
      const parsed = parsePhotoUrl(photoUrl);
      if (!parsed) {
        // Not a feishu URL, keep as-is
        newPhotos.push(photoUrl);
        continue;
      }

      // Get token lazily
      if (!token) {
        try {
          token = await getTenantToken();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          throw new Error(`飞书 token 获取失败: ${msg}`);
        }
      }

      // Get download URL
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

      // Download image
      const res = await fetchWithRetry(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`图片下载失败 (${parsed.mediaId}): HTTP ${res.status}`);
      }

      const contentType = res.headers.get("content-type") || "image/jpeg";
      const ext = extFromContentType(contentType);
      const caseId = c.id as number;
      const filename = `${caseId}-${pi}.${ext}`;
      const filePath = path.join(imagesDir, filename);

      const arrayBuffer = await res.arrayBuffer();
      fs.writeFileSync(filePath, Buffer.from(arrayBuffer));

      newPhotos.push(`/api/reports/${slug}/images/${filename}`);
    }

    c.photos = newPhotos;
  }

  return updatedCases;
}

// ── PDF Generation from Snapshot ─────────────────────────

function getBaseUrl(): string {
  const url = process.env.PUBLISH_BASE_URL;
  if (url) return url;
  if (process.env.NODE_ENV === "production") {
    throw new Error("PUBLISH_BASE_URL 未配置。生产环境必须显式设置此变量。");
  }
  return "http://127.0.0.1:3000";
}

async function generatePdfFromSnapshot(slug: string, tmpDir: string): Promise<void> {
  const { chromium } = await import("playwright");
  const { generateAuthCookieValue } = await import("./auth");

  const baseUrl = getBaseUrl();
  const healthUrl = baseUrl.replace(/\/$/, "") + "/";

  // Health check using fetch (works with both HTTP and HTTPS)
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

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const context = await browser.newContext();

    // Inject auth cookie so Playwright can access internal routes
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

    // Step 1: Wait for all <img> elements to have naturalWidth > 0 (loaded with valid data)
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
      // Some images may have timed out — log which ones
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

    // Step 2: Force-decode all images and verify dimensions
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

    // Step 3: Extra settle time for layout and rendering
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
}

// ── Atomic Switch ────────────────────────────────────────

function atomicSwitch(slug: string, tmpDir: string): { finalDir: string; backupDir: string | null } {
  const finalDir = path.join(PUBLISHED_DIR, slug);
  const backupDir = path.join(PUBLISHED_DIR, `.bak-${slug}`);

  // Clean any leftover backup from a previous failed publish
  if (fs.existsSync(backupDir)) {
    fs.rmSync(backupDir, { recursive: true, force: true });
  }

  // If final dir exists, move to backup
  if (fs.existsSync(finalDir)) {
    fs.renameSync(finalDir, backupDir);
  }

  // Move tmp to final
  fs.renameSync(tmpDir, finalDir);

  return { finalDir, backupDir: fs.existsSync(backupDir) ? backupDir : null };
}

function rollbackSwitch(slug: string, backupDir: string | null) {
  const finalDir = path.join(PUBLISHED_DIR, slug);

  // If final dir exists (partial rename succeeded), remove it
  if (fs.existsSync(finalDir)) {
    fs.rmSync(finalDir, { recursive: true, force: true });
  }

  // Restore backup if exists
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

  const pageAccessible = fs.existsSync(metaPath);
  const pdfExists = fs.existsSync(pdfPath);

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

  const passed = pageAccessible && pdfExists && imageCount === totalImages;

  return { pageAccessible, pdfExists, imageCount, totalImages, passed };
}

// ── Last Publish Info ────────────────────────────────────

export interface LastPublishInfo {
  hasPublished: boolean;
  period?: string;
  slug?: string;
  publishedAt?: string;
  caseCount?: number;
  reportUrl?: string;
}

export function getLastPublishInfo(): LastPublishInfo {
  if (!fs.existsSync(PUBLISHED_DIR)) return { hasPublished: false };

  const dirs = fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."));

  if (dirs.length === 0) return { hasPublished: false };

  // Find most recent by meta.json publishedAt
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

export interface RollbackResult {
  success: boolean;
  slug?: string;
  restoredFrom?: string;
  error?: string;
}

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
    // Remove current published version
    if (fs.existsSync(finalDir)) {
      fs.rmSync(finalDir, { recursive: true, force: true });
    }
    // Restore backup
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

export async function publishReport(): Promise<PublishResult> {
  // 1. Validate prerequisites
  if (!fs.existsSync(OUTPUT_PATH)) {
    return { success: false, error: "请先完成数据同步" };
  }
  if (!fs.existsSync(AI_INSIGHTS_PATH)) {
    return { success: false, error: "请先确认 AI 内容" };
  }

  const reportMeta = getReportMeta();
  if (!reportMeta.reportPeriod) {
    return { success: false, error: "未找到汇报期次" };
  }

  const period = reportMeta.reportPeriod;
  const slug = periodToSlug(period);
  const isRepublish = fs.existsSync(path.join(PUBLISHED_DIR, slug));
  const tmpDir = path.join(PUBLISHED_DIR, `.tmp-${slug}`);
  const imagesDir = path.join(tmpDir, "images");

  // Clean up any leftover tmp dir
  cleanupDir(tmpDir);

  try {
    // 2. Prepare data
    const issuesContent = fs.readFileSync(OUTPUT_PATH, "utf-8");
    const allCases = parseQualityIssues(issuesContent);
    const includedCases = allCases.filter((c) => c.includedInReport === true);
    const keyCasesList = includedCases.filter((c) => c.isKeyCase === true);
    const typicalCasesList = sortTypicalCases(
      includedCases.filter((c) => c.isTypicalCase === true),
    );

    const totalWaterVolume = includedCases.reduce(
      (sum, c) => sum + (typeof c.waterVolume === "number" ? c.waterVolume : 0),
      0,
    );

    // Compute problemTypeStats
    const typeMap: Record<string, number> = {};
    for (const c of includedCases) {
      const pt = (c.problemType as string) || "其他";
      typeMap[pt] = (typeMap[pt] || 0) + 1;
    }
    const problemTypeStats = Object.entries(typeMap)
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / includedCases.length) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    // Paginate typical cases
    const CASES_PER_PAGE = 6;
    const typicalCasePages: Record<string, unknown>[][] = [];
    for (let i = 0; i < typicalCasesList.length; i += CASES_PER_PAGE) {
      typicalCasePages.push(typicalCasesList.slice(i, i + CASES_PER_PAGE));
    }

    // 3. Download images to tmp dir
    const casesWithLocalImages = await snapshotImages(includedCases, imagesDir, slug);

    // Also update typicalCasesList and typicalCasePages with local image paths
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

    // 4. Write JSON files to tmp dir
    fs.mkdirSync(tmpDir, { recursive: true });

    const publishedAt = new Date().toISOString();

    const reportJson = {
      reportMeta: {
        reportPeriod: period,
        reportDepartment: reportMeta.reportDepartment || "客服区",
      },
      includedIssues: casesWithLocalImages,
      keyCases: keyCasesList.map((c) => c.id),
      typicalCases: updatedTypicalCases,
      typicalCasePages: updatedTypicalCasePages,
      CASES_PER_PAGE,
      stats: {
        totalIssues: includedCases.length,
        totalWaterVolume,
        quantifiedIssues: includedCases.filter((c) =>
          (c.waterVolumeStatus as string).includes("已量化"),
        ).length,
        unquantifiedIssues: includedCases.filter((c) =>
          (c.waterVolumeStatus as string).includes("暂无法量化"),
        ).length,
        noWaterImpact: includedCases.filter((c) =>
          (c.waterVolumeStatus as string).includes("不涉及"),
        ).length,
      },
      problemTypeStats,
    };

    const aiContent = fs.readFileSync(AI_INSIGHTS_PATH, "utf-8");
    const confirmedAtMatch = aiContent.match(/confirmedAt:\s*"([^"]*)"/);
    const rootCauses = parseInsightItems(aiContent, "rootCauses");
    const improvements = parseInsightItems(aiContent, "improvements");

    const aiInsightsJson = {
      rootCauses,
      improvements,
      confirmedAt: confirmedAtMatch ? confirmedAtMatch[1] : undefined,
    };

    const metaJson = {
      period,
      slug,
      department: reportMeta.reportDepartment || "客服区",
      publishedAt,
      stats: {
        total: includedCases.length,
        keyCases: keyCasesList.length,
        typicalCases: updatedTypicalCases.length,
        totalWaterVolume,
      },
    };

    fs.writeFileSync(
      path.join(tmpDir, "report.json"),
      JSON.stringify(reportJson, null, 2),
      "utf-8",
    );
    fs.writeFileSync(
      path.join(tmpDir, "ai-insights.json"),
      JSON.stringify(aiInsightsJson, null, 2),
      "utf-8",
    );
    fs.writeFileSync(
      path.join(tmpDir, "meta.json"),
      JSON.stringify(metaJson, null, 2),
      "utf-8",
    );

    // 5. Generate PDF from snapshot
    await generatePdfFromSnapshot(slug, tmpDir);

    // 6. Atomic switch (backup preserved for rollback)
    atomicSwitch(slug, tmpDir);

    // 7. Post-publish verification
    const verification = verifyPublish(slug);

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
    };
  } catch (err: unknown) {
    // Rollback on any failure
    const message = err instanceof Error ? err.message : "Unknown error";

    // Check if we need to restore backup
    const backupDir = path.join(PUBLISHED_DIR, `.bak-${slug}`);
    if (fs.existsSync(backupDir)) {
      rollbackSwitch(slug, backupDir);
    }

    // Clean up tmp dir
    cleanupDir(tmpDir);

    return { success: false, error: `发布失败: ${message}` };
  }
}

function parseInsightItems(
  content: string,
  key: string,
): { title: string; desc: string }[] {
  const items: { title: string; desc: string }[] = [];
  const blockMatch = content.match(
    new RegExp(`export const ${key} = \\[([\\s\\S]*?)\\];`),
  );
  if (!blockMatch) return items;
  const itemRegex = /\{\s*title:\s*"([^"]*)"\s*,\s*desc:\s*"([^"]*)"\s*\}/g;
  let m;
  while ((m = itemRegex.exec(blockMatch[1])) !== null) {
    items.push({ title: m[1], desc: m[2] });
  }
  return items;
}

// ── Image Check (stub - actual check needs Playwright) ───

export async function runImageCheck(): Promise<{
  success: boolean;
  totalImages?: number;
  okImages?: number;
  brokenImages?: number;
  error?: string;
}> {
  return {
    success: true,
    totalImages: 0,
    okImages: 0,
    brokenImages: 0,
  };
}

// ── PDF Generation (stub) ────────────────────────────────

export async function generatePdf(): Promise<{
  success: boolean;
  filePath?: string;
  error?: string;
}> {
  return {
    success: true,
    filePath: "artifacts/latest/客服区抄收质量工作汇总.pdf",
  };
}
