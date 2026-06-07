import crypto from "crypto";
import fs from "fs";
import path from "path";

const MAX_PDF_BYTES = 50 * 1024 * 1024;
const FORBIDDEN_IMPROVEMENT_PHRASES = ["计量部门"];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function photoFilename(photoUrl) {
  const pathname = String(photoUrl || "").split("?")[0];
  const filename = path.posix.basename(pathname.replaceAll("\\", "/"));
  if (!filename || filename === "." || filename === "..") {
    throw new Error(`无效图片引用: ${photoUrl}`);
  }
  return filename;
}

function normalizeStats(report) {
  const issues = Array.isArray(report.includedIssues) ? report.includedIssues : [];
  const stats = {
    totalIssues: issues.length,
    totalWaterVolume: 0,
    quantifiedIssues: 0,
    unquantifiedIssues: 0,
    noWaterImpact: 0,
  };

  for (const issue of issues) {
    if (typeof issue.waterVolume === "number" && Number.isFinite(issue.waterVolume)) {
      stats.totalWaterVolume += issue.waterVolume;
    }
    const status = typeof issue.waterVolumeStatus === "string" ? issue.waterVolumeStatus : "";
    if (status.includes("不涉及")) stats.noWaterImpact++;
    else if (status.includes("已量化")) stats.quantifiedIssues++;
    else stats.unquantifiedIssues++;
  }

  return stats;
}

function rewriteCasePhotos(cases, slug) {
  if (!Array.isArray(cases)) return [];
  return cases.map((item) => ({
    ...item,
    photos: Array.isArray(item.photos)
      ? item.photos.map((photo) => `/archive-data/${slug}/images/${photoFilename(photo)}`)
      : [],
  }));
}

function rewriteReport(report, slug, stats) {
  return {
    ...report,
    includedIssues: rewriteCasePhotos(report.includedIssues, slug),
    typicalCases: rewriteCasePhotos(report.typicalCases, slug),
    typicalCasePages: Array.isArray(report.typicalCasePages)
      ? report.typicalCasePages.map((page) => rewriteCasePhotos(page, slug))
      : [],
    stats: {
      ...(report.stats || {}),
      ...stats,
    },
  };
}

function validateSnapshot(sourceDir, slug) {
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug)) {
    throw new Error(`归档目录名不安全: ${slug}`);
  }

  for (const filename of ["meta.json", "report.json", "ai-insights.json", "report.pdf"]) {
    if (!fs.existsSync(path.join(sourceDir, filename))) {
      throw new Error(`${slug}/${filename} 缺失`);
    }
  }

  const imagesDir = path.join(sourceDir, "images");
  if (!fs.existsSync(imagesDir) || !fs.statSync(imagesDir).isDirectory()) {
    throw new Error(`${slug}/images 目录缺失`);
  }

  const meta = readJson(path.join(sourceDir, "meta.json"));
  const report = readJson(path.join(sourceDir, "report.json"));
  const aiInsights = readJson(path.join(sourceDir, "ai-insights.json"));
  const issues = Array.isArray(report.includedIssues) ? report.includedIssues : [];
  if (issues.length === 0) throw new Error(`${slug} 没有可发布案例`);

  const stats = normalizeStats(report);
  const categoryTotal =
    stats.quantifiedIssues + stats.unquantifiedIssues + stats.noWaterImpact;
  if (categoryTotal !== stats.totalIssues) {
    throw new Error(`${slug} 水量状态统计不完整`);
  }

  const improvements = Array.isArray(aiInsights.improvements) ? aiInsights.improvements : [];
  if (improvements.length === 0) throw new Error(`${slug} 第六章改进措施为空`);
  for (const item of improvements) {
    const text = `${item?.title || ""} ${item?.desc || ""}`;
    const forbidden = FORBIDDEN_IMPROVEMENT_PHRASES.find((phrase) => text.includes(phrase));
    if (forbidden) throw new Error(`${slug} 第六章仍包含禁用措辞“${forbidden}”`);
  }

  const references = [];
  for (const issue of issues) {
    for (const photo of Array.isArray(issue.photos) ? issue.photos : []) {
      references.push(photoFilename(photo));
    }
  }
  if (references.length === 0) throw new Error(`${slug} 没有图片引用`);

  const uniqueReferences = [...new Set(references)].sort();
  const imageFiles = fs.readdirSync(imagesDir)
    .filter((filename) => fs.statSync(path.join(imagesDir, filename)).isFile())
    .sort();
  const missing = uniqueReferences.filter((filename) => {
    const filePath = path.join(imagesDir, filename);
    return !fs.existsSync(filePath) || fs.statSync(filePath).size === 0;
  });
  const orphans = imageFiles.filter((filename) => !uniqueReferences.includes(filename));
  if (missing.length > 0) throw new Error(`${slug} 缺失 ${missing.length} 个图片文件`);
  if (orphans.length > 0) throw new Error(`${slug} 存在 ${orphans.length} 个孤立图片文件`);

  const pdfPath = path.join(sourceDir, "report.pdf");
  const pdfStat = fs.statSync(pdfPath);
  if (pdfStat.size === 0 || pdfStat.size > MAX_PDF_BYTES) {
    throw new Error(`${slug} PDF 体积不合格: ${formatBytes(pdfStat.size)}`);
  }
  const pdfHeader = fs.readFileSync(pdfPath).subarray(0, 5).toString("ascii");
  if (pdfHeader !== "%PDF-") throw new Error(`${slug} report.pdf 不是有效 PDF`);

  return {
    slug,
    meta,
    report: rewriteReport(report, slug, stats),
    aiInsights,
    stats,
    references,
    imageFiles: uniqueReferences,
    pdfBytes: pdfStat.size,
  };
}

function reportCard(item) {
  const stats = item.stats;
  const date = item.meta.publishedAt
    ? new Date(item.meta.publishedAt).toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "Asia/Shanghai",
      })
    : "";

  return `
    <article class="report-card">
      <div>
        <p class="eyebrow">${escapeHtml(item.meta.department || "质控部门")}</p>
        <h2><a href="/reports/${escapeHtml(item.slug)}/">${escapeHtml(item.meta.period || item.slug)}</a></h2>
        <p class="muted">${escapeHtml(date)}发布</p>
      </div>
      <dl class="mini-stats">
        <div><dt>案例</dt><dd>${stats.totalIssues}</dd></div>
        <div><dt>已量化</dt><dd>${stats.quantifiedIssues}</dd></div>
        <div><dt>涉及水量</dt><dd>${stats.totalWaterVolume.toLocaleString("zh-CN")} 吨</dd></div>
      </dl>
      <a class="text-link" href="/reports/${escapeHtml(item.slug)}/">查看归档 →</a>
    </article>`;
}

function documentShell({ title, description, body, bodyClass = "", canonicalPath = "/" }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow,noarchive">
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonicalPath)}">
  <link rel="stylesheet" href="/assets/archive.css">
  <title>${escapeHtml(title)}</title>
</head>
<body class="${escapeHtml(bodyClass)}">
${body}
<script src="/assets/archive.js" defer></script>
</body>
</html>`;
}

function renderIndex(reports) {
  const totalCases = reports.reduce((sum, item) => sum + item.stats.totalIssues, 0);
  const body = `
  <main class="site-shell">
    <header class="hero">
      <p class="eyebrow">QUALITY REPORT ARCHIVE</p>
      <h1>季度汇报归档</h1>
      <p class="lead">客服区抄收质量工作汇报的只读发布版本。内容由本地工作台生成并通过发布门禁后上线。</p>
      <dl class="hero-stats">
        <div><dt>已发布</dt><dd>${reports.length} 期</dd></div>
        <div><dt>累计案例</dt><dd>${totalCases} 例</dd></div>
        <div><dt>运行模式</dt><dd>只读归档</dd></div>
      </dl>
    </header>
    <section class="report-list" aria-label="已发布汇报">
      ${reports.map(reportCard).join("\n")}
    </section>
    <footer>静态归档站不包含登录、同步、AI 生成或数据写入能力。</footer>
  </main>`;

  return documentShell({
    title: "季度汇报归档",
    description: "客服区抄收质量工作季度汇报只读归档。",
    body,
    canonicalPath: "/reports/",
  });
}

function statCards(stats) {
  const cards = [
    ["案例总数", stats.totalIssues, "例"],
    ["涉及水量", stats.totalWaterVolume.toLocaleString("zh-CN"), "吨"],
    ["已量化", stats.quantifiedIssues, "例"],
    ["无法量化", stats.unquantifiedIssues, "例"],
    ["不涉及水量", stats.noWaterImpact, "例"],
  ];
  return cards.map(([label, value, unit]) => `
    <div class="stat-card"><span>${label}</span><strong>${value}</strong><small>${unit}</small></div>
  `).join("");
}

function insightList(items) {
  return (Array.isArray(items) ? items : []).map((item, index) => `
    <article class="insight-card">
      <span>${String(index + 1).padStart(2, "0")}</span>
      <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.desc)}</p></div>
    </article>
  `).join("");
}

function caseCards(cases) {
  return cases.map((item) => {
    const photos = (Array.isArray(item.photos) ? item.photos : []).map((photo, index) => `
      <a href="${escapeHtml(photo)}" target="_blank" rel="noreferrer">
        <img src="${escapeHtml(photo)}" alt="${escapeHtml(item.customerName || `案例 ${item.id}`)} 图片 ${index + 1}" loading="lazy">
      </a>
    `).join("");
    const water = typeof item.waterVolume === "number"
      ? `${item.waterVolume.toLocaleString("zh-CN")} 吨`
      : escapeHtml(item.waterVolumeStatus || "未量化");

    return `
      <article class="case-card" id="case-${escapeHtml(item.id)}">
        <header>
          <div>
            <p class="eyebrow">${escapeHtml(item.area || "")} · ${escapeHtml(item.problemType || "其他")}</p>
            <h3>${escapeHtml(item.customerName || `案例 ${item.id}`)}</h3>
          </div>
          <span class="case-id">#${escapeHtml(item.id)}</span>
        </header>
        <p class="case-desc">${escapeHtml(item.description || "")}</p>
        <dl class="case-meta">
          <div><dt>水量状态</dt><dd>${water}</dd></div>
          <div><dt>登记编号</dt><dd>${escapeHtml(item.registrationNumber || "-")}</dd></div>
          <div><dt>复核日期</dt><dd>${escapeHtml(item.reviewDate || "-")}</dd></div>
        </dl>
        <div class="photo-grid">${photos}</div>
      </article>`;
  }).join("\n");
}

function renderReport(item, printMode = false) {
  const report = item.report;
  const meta = item.meta;
  const keyCases = report.includedIssues.filter((issue) => issue.isKeyCase);
  const typicalCases = report.includedIssues.filter((issue) => issue.isTypicalCase);
  const title = `${meta.period || item.slug} 抄收质量汇报`;
  const pdfUrl = `/archive-data/${item.slug}/report.pdf`;
  const body = `
  <nav class="topbar ${printMode ? "print-hidden" : ""}">
    <a href="/reports/">← 返回归档</a>
    <div class="topbar-actions">
      <a href="${pdfUrl}" target="_blank" rel="noreferrer">在线查看 PDF</a>
      <a class="button" href="${pdfUrl}" download>下载 PDF</a>
      <a href="/reports/${item.slug}/print/">打印版</a>
    </div>
  </nav>
  <main class="report-shell">
    <header class="report-hero">
      <p class="eyebrow">${escapeHtml(meta.department || "质控部门")}</p>
      <h1>${escapeHtml(title)}</h1>
      <p class="lead">已发布内容为冻结快照，共 ${item.stats.totalIssues} 个案例、${item.imageFiles.length} 张归档图片，PDF ${formatBytes(item.pdfBytes)}。</p>
      <div class="stats-grid">${statCards(item.stats)}</div>
    </header>

    <section class="section-block">
      <div class="section-heading"><span>01</span><div><p>问题分布</p><h2>本季度工作概览</h2></div></div>
      <div class="type-grid">
        ${(report.problemTypeStats || []).map((type) => `
          <div><strong>${escapeHtml(type.name)}</strong><span>${type.count} 例 · ${type.percentage}%</span></div>
        `).join("")}
      </div>
    </section>

    <section class="section-block">
      <div class="section-heading"><span>02</span><div><p>重点案例</p><h2>重点案例复盘</h2></div></div>
      <div class="case-list">${caseCards(keyCases)}</div>
    </section>

    <section class="section-block">
      <div class="section-heading"><span>03</span><div><p>典型案例</p><h2>典型案例复盘</h2></div></div>
      <div class="case-list">${caseCards(typicalCases)}</div>
    </section>

    <section class="section-block">
      <div class="section-heading"><span>05</span><div><p>共性问题</p><h2>共性问题归纳</h2></div></div>
      <div class="insight-list">${insightList(item.aiInsights.rootCauses)}</div>
    </section>

    <section class="section-block">
      <div class="section-heading"><span>06</span><div><p>改进措施</p><h2>下一步改进措施</h2></div></div>
      <div class="insight-list">${insightList(item.aiInsights.improvements)}</div>
    </section>

    <section class="pdf-panel ${printMode ? "print-hidden" : ""}">
      <div><p class="eyebrow">FINAL PDF</p><h2>完整正式版 PDF</h2><p>PDF 保留原始演示稿版式，可在线打开或下载留档。</p></div>
      <a class="button" href="${pdfUrl}" target="_blank" rel="noreferrer">打开 PDF</a>
    </section>
    ${printMode ? '<button class="floating-print print-hidden" type="button" data-print>打印此页</button>' : ""}
  </main>`;

  return documentShell({
    title,
    description: `${title}，共 ${item.stats.totalIssues} 个案例。`,
    body,
    bodyClass: printMode ? "print-page" : "",
    canonicalPath: `/reports/${item.slug}/`,
  });
}

const ARCHIVE_CSS = `
:root{color-scheme:dark;--bg:#111214;--panel:#191b1f;--line:rgba(255,255,255,.1);--muted:#9ca3af;--accent:#f4b942;--max:1180px}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:#f7f7f4;font-family:Inter,"Noto Sans SC","Microsoft YaHei",sans-serif;line-height:1.65}
a{color:inherit}.site-shell,.report-shell{width:min(var(--max),calc(100% - 32px));margin:0 auto}.hero,.report-hero{padding:96px 0 56px;border-bottom:1px solid var(--line)}
.eyebrow{margin:0 0 10px;color:var(--accent);font-size:12px;font-weight:800;letter-spacing:.18em;text-transform:uppercase}.hero h1,.report-hero h1{margin:0;font-size:clamp(42px,7vw,82px);line-height:1.08;letter-spacing:-.04em}
.lead{max-width:780px;margin:24px 0 0;color:#c3c7cf;font-size:clamp(16px,2vw,20px)}.hero-stats,.mini-stats,.case-meta{display:flex;flex-wrap:wrap;gap:24px;margin:36px 0 0}
dl{padding:0}dt{color:var(--muted);font-size:12px}dd{margin:2px 0 0;font-weight:750}.hero-stats dd{font-size:22px}.report-list{display:grid;gap:16px;padding:40px 0 80px}
.report-card{display:grid;grid-template-columns:1.4fr 1fr auto;align-items:center;gap:28px;padding:28px;border:1px solid var(--line);border-radius:20px;background:linear-gradient(145deg,var(--panel),#15171a)}
.report-card h2{margin:0;font-size:28px}.report-card h2 a{text-decoration:none}.muted{margin:4px 0 0;color:var(--muted);font-size:13px}.mini-stats{margin:0}.text-link{color:#d8dbe1;text-decoration:none;font-weight:700}
footer{padding:24px 0 60px;border-top:1px solid var(--line);color:var(--muted);font-size:13px}.topbar{position:sticky;top:0;z-index:20;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:14px max(16px,calc((100vw - var(--max))/2));border-bottom:1px solid var(--line);background:rgba(17,18,20,.92);backdrop-filter:blur(18px);font-size:14px}
.topbar a{text-decoration:none}.topbar-actions{display:flex;align-items:center;gap:18px}.button{display:inline-flex;align-items:center;justify-content:center;padding:10px 16px;border-radius:10px;background:#f3f1eb;color:#111214!important;text-decoration:none!important;font-weight:800}
.stats-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:42px}.stat-card{padding:20px;border:1px solid var(--line);border-radius:16px;background:var(--panel)}.stat-card span,.stat-card small{display:block;color:var(--muted);font-size:12px}.stat-card strong{display:inline-block;margin:8px 5px 0 0;font-size:30px}
.section-block{padding:64px 0;border-bottom:1px solid var(--line)}.section-heading{display:flex;gap:18px;align-items:flex-start;margin-bottom:28px}.section-heading>span{display:grid;place-items:center;width:44px;height:44px;border:1px solid rgba(244,185,66,.4);border-radius:50%;color:var(--accent);font-weight:800}.section-heading p{margin:0;color:var(--muted);font-size:12px;letter-spacing:.16em;text-transform:uppercase}.section-heading h2{margin:2px 0 0;font-size:clamp(28px,4vw,46px);line-height:1.2}
.type-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.type-grid div{display:flex;justify-content:space-between;gap:12px;padding:18px;border-radius:14px;background:var(--panel)}.type-grid span{color:var(--muted);font-size:13px}
.case-list{display:grid;gap:18px}.case-card{padding:24px;border:1px solid var(--line);border-radius:18px;background:var(--panel)}.case-card header{display:flex;justify-content:space-between;gap:18px}.case-card h3{margin:0;font-size:23px}.case-id{color:#6b7280;font-size:26px;font-weight:800}.case-desc{margin:16px 0;color:#e0e2e7}.case-meta{margin:0 0 20px}.photo-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.photo-grid a{display:block;aspect-ratio:4/3;overflow:hidden;border-radius:12px;background:#0c0d0f}.photo-grid img{width:100%;height:100%;object-fit:cover;transition:transform .25s}.photo-grid a:hover img{transform:scale(1.03)}
.insight-list{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}.insight-card{display:flex;gap:16px;padding:22px;border-radius:16px;background:var(--panel)}.insight-card>span{color:var(--accent);font-size:12px;font-weight:800}.insight-card h3{margin:0 0 8px;font-size:19px}.insight-card p{margin:0;color:#c6cad2}
.pdf-panel{display:flex;justify-content:space-between;align-items:center;gap:24px;margin:56px 0;padding:28px;border:1px solid rgba(244,185,66,.28);border-radius:18px;background:linear-gradient(135deg,rgba(244,185,66,.1),rgba(255,255,255,.03))}.pdf-panel h2,.pdf-panel p{margin:0}.floating-print{position:fixed;right:24px;bottom:24px;padding:12px 18px;border:0;border-radius:12px;background:var(--accent);color:#111;font-weight:800;cursor:pointer}
@media(max-width:800px){.report-card{grid-template-columns:1fr}.stats-grid{grid-template-columns:repeat(2,1fr)}.type-grid,.insight-list{grid-template-columns:1fr}.photo-grid{grid-template-columns:repeat(2,1fr)}.topbar{align-items:flex-start}.topbar-actions{flex-wrap:wrap;justify-content:flex-end;gap:10px}.hero,.report-hero{padding-top:64px}}
@media print{body{background:#fff;color:#111}.report-shell{width:100%}.print-hidden{display:none!important}.report-hero,.section-block{padding:28px 0;border-color:#ddd}.case-card,.stat-card,.type-grid div,.insight-card{break-inside:avoid;background:#fff;border:1px solid #ddd}.photo-grid{grid-template-columns:repeat(4,1fr)}.eyebrow,.section-heading>span{color:#8a5a00}.lead,.muted,.case-meta dt,.stat-card span,.stat-card small,.insight-card p{color:#444}}
`;

const ARCHIVE_JS = `
document.querySelectorAll("[data-print]").forEach((button) => {
  button.addEventListener("click", () => window.print());
});
`;

function ensureSafeOutputDir(outputDir) {
  const resolved = path.resolve(outputDir);
  const parsed = path.parse(resolved);
  if (resolved === parsed.root || resolved.length <= parsed.root.length + 2) {
    throw new Error(`拒绝清理不安全的输出目录: ${resolved}`);
  }
  return resolved;
}

export function buildPublicArchive({
  rootDir = process.cwd(),
  sourceDir = path.join(rootDir, "data", "published-reports"),
  outputDir = path.join(rootDir, "public-archive-dist"),
} = {}) {
  if (!fs.existsSync(sourceDir)) throw new Error(`归档源目录不存在: ${sourceDir}`);

  const reportDirs = fs.readdirSync(sourceDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name);
  if (reportDirs.length === 0) throw new Error("没有可发布的正式归档");

  const reports = reportDirs.map((slug) =>
    validateSnapshot(path.join(sourceDir, slug), slug));
  reports.sort((a, b) =>
    String(b.meta.publishedAt || "").localeCompare(String(a.meta.publishedAt || "")));

  const safeOutputDir = ensureSafeOutputDir(outputDir);
  fs.rmSync(safeOutputDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(safeOutputDir, "assets"), { recursive: true });
  fs.mkdirSync(path.join(safeOutputDir, "reports"), { recursive: true });
  fs.mkdirSync(path.join(safeOutputDir, "archive-data"), { recursive: true });

  fs.writeFileSync(path.join(safeOutputDir, "assets", "archive.css"), ARCHIVE_CSS.trim());
  fs.writeFileSync(path.join(safeOutputDir, "assets", "archive.js"), ARCHIVE_JS.trim());

  const manifestFiles = [];
  for (const item of reports) {
    const source = path.join(sourceDir, item.slug);
    const assetDir = path.join(safeOutputDir, "archive-data", item.slug);
    const outputImagesDir = path.join(assetDir, "images");
    fs.mkdirSync(outputImagesDir, { recursive: true });

    fs.writeFileSync(path.join(assetDir, "meta.json"), JSON.stringify(item.meta, null, 2));
    fs.writeFileSync(path.join(assetDir, "report.json"), JSON.stringify(item.report, null, 2));
    fs.writeFileSync(path.join(assetDir, "ai-insights.json"), JSON.stringify(item.aiInsights, null, 2));
    fs.copyFileSync(path.join(source, "report.pdf"), path.join(assetDir, "report.pdf"));
    for (const filename of item.imageFiles) {
      fs.copyFileSync(
        path.join(source, "images", filename),
        path.join(outputImagesDir, filename),
      );
    }

    const reportPageDir = path.join(safeOutputDir, "reports", item.slug);
    const printPageDir = path.join(reportPageDir, "print");
    fs.mkdirSync(printPageDir, { recursive: true });
    fs.writeFileSync(path.join(reportPageDir, "index.html"), renderReport(item));
    fs.writeFileSync(path.join(printPageDir, "index.html"), renderReport(item, true));

    const copiedFiles = [
      "meta.json",
      "report.json",
      "ai-insights.json",
      "report.pdf",
      ...item.imageFiles.map((filename) => `images/${filename}`),
    ];
    for (const relativePath of copiedFiles) {
      const filePath = path.join(assetDir, relativePath);
      manifestFiles.push({
        path: `/archive-data/${item.slug}/${relativePath.replaceAll("\\", "/")}`,
        bytes: fs.statSync(filePath).size,
        sha256: sha256(filePath),
      });
    }
  }

  const index = {
    generatedAt: new Date().toISOString(),
    mode: "static-read-only",
    reports: reports.map((item) => ({
      slug: item.slug,
      period: item.meta.period || item.slug,
      department: item.meta.department || "",
      publishedAt: item.meta.publishedAt || "",
      stats: item.stats,
      assets: {
        imageReferences: item.references.length,
        uniqueImages: item.imageFiles.length,
        pdfBytes: item.pdfBytes,
      },
      urls: {
        report: `/reports/${item.slug}/`,
        print: `/reports/${item.slug}/print/`,
        pdf: `/archive-data/${item.slug}/report.pdf`,
      },
    })),
    files: manifestFiles,
  };

  const indexHtml = renderIndex(reports);
  fs.writeFileSync(path.join(safeOutputDir, "index.html"), indexHtml);
  fs.writeFileSync(path.join(safeOutputDir, "reports", "index.html"), indexHtml);
  fs.writeFileSync(
    path.join(safeOutputDir, "archive-data", "index.json"),
    JSON.stringify(index, null, 2),
  );
  fs.writeFileSync(
    path.join(safeOutputDir, "404.html"),
    documentShell({
      title: "页面未找到",
      description: "请求的归档页面不存在。",
      body: '<main class="site-shell hero"><p class="eyebrow">404</p><h1>页面未找到</h1><p class="lead"><a href="/reports/">返回汇报归档</a></p></main>',
    }),
  );

  const totalBytes = manifestFiles.reduce((sum, file) => sum + file.bytes, 0);
  return {
    outputDir: safeOutputDir,
    reportCount: reports.length,
    fileCount: manifestFiles.length,
    totalBytes,
    reports: index.reports,
  };
}
