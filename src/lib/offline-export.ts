import "server-only";

import fs from "fs";
import path from "path";
import { ZipArchive } from "archiver";
import { chromium } from "playwright";
import { generateAuthCookieValue } from "@/lib/auth";

const PUBLISHED_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports");
const EXPORT_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "offline-exports");

function assertSlug(slug: string) {
  if (!/^[a-zA-Z0-9-]+$/.test(slug)) throw new Error("无效的汇报标识");
}

function portableFileName(slug: string) {
  const period = slug.toUpperCase().replace("-", "");
  return `抄表质控汇报-${period}-离线版.zip`;
}

async function zipDirectory(sourceDir: string, destination: string) {
  await new Promise<void>((resolve, reject) => {
    const output = fs.createWriteStream(destination);
    const archive = new ZipArchive({ zlib: { level: 9 } });
    output.on("close", resolve);
    output.on("error", reject);
    archive.on("error", reject);
    archive.pipe(output);
    archive.directory(sourceDir, false);
    void archive.finalize();
  });
}

export async function generateOfflinePackage(slug: string, baseUrl: string) {
  assertSlug(slug);
  const sourceDir = path.join(PUBLISHED_DIR, slug);
  const reportPath = path.join(sourceDir, "report.json");
  if (!fs.existsSync(reportPath)) throw new Error("未找到已发布汇报，请先完成发布");

  const packageDir = path.join(EXPORT_DIR, `.tmp-${slug}`);
  const assetsDir = path.join(packageDir, "assets");
  const imagesDir = path.join(assetsDir, "images");
  const zipName = portableFileName(slug);
  const zipPath = path.join(EXPORT_DIR, zipName);

  fs.rmSync(packageDir, { recursive: true, force: true });
  fs.mkdirSync(imagesDir, { recursive: true });
  fs.mkdirSync(EXPORT_DIR, { recursive: true });

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const context = await browser.newContext();
    const cookieValue = generateAuthCookieValue();
    if (cookieValue) {
      await context.addCookies([{
        name: "workstation-auth",
        value: cookieValue,
        domain: new URL(baseUrl).hostname,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
        secure: baseUrl.startsWith("https://"),
      }]);
    }

    const page = await context.newPage();
    await page.goto(`${baseUrl.replace(/\/$/, "")}/api/workstation/snapshot-print?slug=${encodeURIComponent(slug)}`, {
      waitUntil: "networkidle",
      timeout: 60_000,
    });
    await page.waitForSelector(".print-container .print-slide", { timeout: 30_000 });
    await page.waitForFunction(
      () => Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0),
      undefined,
      { timeout: 30_000 },
    ).catch(() => undefined);

    const rendered = await page.evaluate(() => {
      const css = Array.from(document.styleSheets).flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((rule) => rule.cssText);
        } catch {
          return [];
        }
      }).join("\n");
      const root = document.querySelector(".print-container");
      root?.querySelectorAll("script, style").forEach((node) => node.remove());
      return { css, body: root?.innerHTML || "" };
    });

    if (!rendered.body) throw new Error("无法生成离线页面内容");

    const html = buildOfflineHtml(
      rendered.css,
      rendered.body.replace(
        new RegExp(`/api/reports/${slug}/images/`, "g"),
        "assets/images/",
      ),
    );
    fs.writeFileSync(path.join(packageDir, "index.html"), html, "utf8");
  } finally {
    await browser.close();
  }

  const sourceImages = path.join(sourceDir, "images");
  if (fs.existsSync(sourceImages)) {
    fs.cpSync(sourceImages, imagesDir, { recursive: true });
  }
  const sourcePdf = path.join(sourceDir, "report.pdf");
  if (fs.existsSync(sourcePdf)) {
    fs.copyFileSync(sourcePdf, path.join(packageDir, "report.pdf"));
  }
  fs.writeFileSync(
    path.join(packageDir, "使用说明.txt"),
    [
      "抄表质控汇报离线演示包",
      "",
      "1. 解压整个 ZIP 文件，不要只单独复制 index.html。",
      "2. 使用 Chrome 或 Edge 双击打开 index.html。",
      "3. 使用方向键、空格、PageUp/PageDown 翻页，按 F11 可进入浏览器全屏。",
      "4. report.pdf 为兼容性备用文件。",
      "5. 本包包含真实客户信息和现场照片，请仅在受控内部电脑和存储设备中使用。",
    ].join("\r\n"),
    "utf8",
  );

  fs.rmSync(zipPath, { force: true });
  await zipDirectory(packageDir, zipPath);
  fs.rmSync(packageDir, { recursive: true, force: true });

  return {
    fileName: zipName,
    size: fs.statSync(zipPath).size,
    downloadUrl: `/api/offline-export/${encodeURIComponent(zipName)}`,
  };
}

export function getOfflineExportPath(fileName: string) {
  const decoded = decodeURIComponent(fileName);
  if (decoded !== path.basename(decoded) || !decoded.endsWith("-离线版.zip")) return null;
  const target = path.join(EXPORT_DIR, decoded);
  return fs.existsSync(target) ? target : null;
}

function buildOfflineHtml(css: string, body: string) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>抄表质控汇报 - 离线演示</title>
<style>
${css}
html,body{margin:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#0c0d10}
.print-container{position:relative!important;width:100%!important;height:100%!important;overflow:hidden!important}
.print-slide{position:absolute!important;left:50%!important;top:50%!important;display:none!important;width:1600px!important;height:900px!important;box-sizing:border-box!important;overflow:hidden!important;transform:scale(var(--offline-scale,1)) translate(-50%,-50%)!important;transform-origin:top left!important}
.print-slide.offline-active{display:flex!important;flex-direction:column!important;justify-content:center!important}
.print-slide .slide-shell{width:min(100%,1440px)!important;margin:auto!important}
.print-slide button:has(>img),.print-slide button:has(img){cursor:zoom-in!important}
.offline-nav{position:fixed;left:50%;bottom:18px;z-index:9999;display:flex;align-items:center;gap:10px;transform:translateX(-50%);padding:8px 12px;border:1px solid rgba(255,255,255,.12);border-radius:999px;background:rgba(12,13,16,.88);color:#eef0f4;font:600 13px Arial,sans-serif;backdrop-filter:blur(12px)}
.offline-nav button{width:34px;height:34px;border:1px solid rgba(201,169,110,.3);border-radius:999px;background:rgba(201,169,110,.12);color:#dfc595;cursor:pointer}
.offline-nav button:disabled{opacity:.3;cursor:default}
.offline-lightbox{position:fixed;inset:0;z-index:10000;display:none;place-items:center;padding:36px;background:rgba(0,0,0,.88);backdrop-filter:blur(14px)}
.offline-lightbox.open{display:grid}
.offline-lightbox-card{position:relative;display:grid;width:min(92vw,1400px);height:min(88vh,900px);place-items:center}
.offline-lightbox img{max-width:100%;max-height:100%;object-fit:contain;border-radius:18px;box-shadow:0 30px 80px rgba(0,0,0,.55)}
.offline-lightbox button{position:absolute;z-index:2;display:grid;width:48px;height:48px;place-items:center;border:1px solid rgba(255,255,255,.2);border-radius:999px;background:rgba(15,16,20,.8);color:#fff;font-size:28px;cursor:pointer}
.offline-lightbox-close{right:0;top:0}.offline-lightbox-prev{left:0;top:50%;transform:translateY(-50%)}.offline-lightbox-next{right:0;top:50%;transform:translateY(-50%)}
.offline-lightbox-caption{position:absolute;left:50%;bottom:0;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:rgba(15,16,20,.78);color:#eef0f4;font:600 13px Arial,sans-serif;white-space:nowrap}
@media print{.offline-nav,.offline-lightbox{display:none!important}.print-slide{position:relative!important;left:auto!important;top:auto!important;display:block!important;width:100%!important;height:auto!important;transform:none!important;page-break-after:always}}
</style>
</head>
<body>
<div class="print-container">${body}</div>
<nav class="offline-nav" aria-label="离线演示翻页">
  <button id="offline-prev" aria-label="上一页">‹</button>
  <span id="offline-counter"></span>
  <button id="offline-next" aria-label="下一页">›</button>
</nav>
<div class="offline-lightbox" id="offline-lightbox" role="dialog" aria-modal="true" aria-label="现场照片大图">
  <div class="offline-lightbox-card">
    <button class="offline-lightbox-close" aria-label="关闭大图">×</button>
    <button class="offline-lightbox-prev" aria-label="上一张照片">‹</button>
    <img id="offline-lightbox-image" alt="">
    <button class="offline-lightbox-next" aria-label="下一张照片">›</button>
    <div class="offline-lightbox-caption" id="offline-lightbox-caption"></div>
  </div>
</div>
<script>
(()=>{const slides=[...document.querySelectorAll('.print-slide')];let current=0;
const counter=document.getElementById('offline-counter'),prev=document.getElementById('offline-prev'),next=document.getElementById('offline-next');
function fit(){document.documentElement.style.setProperty('--offline-scale',Math.min(innerWidth/1600,innerHeight/900))}
function show(index){current=Math.max(0,Math.min(index,slides.length-1));slides.forEach((slide,i)=>slide.classList.toggle('offline-active',i===current));counter.textContent=(current+1)+' / '+slides.length;prev.disabled=current===0;next.disabled=current===slides.length-1;window.scrollTo(0,0)}
prev.onclick=()=>show(current-1);next.onclick=()=>show(current+1);
const lightbox=document.getElementById('offline-lightbox'),lightboxImage=document.getElementById('offline-lightbox-image'),caption=document.getElementById('offline-lightbox-caption');
let gallery=[],photoIndex=0;
function photoButtons(slide){return [...slide.querySelectorAll('button')].filter(button=>button.querySelector('img'))}
function renderPhoto(){const image=gallery[photoIndex];if(!image)return;lightboxImage.src=image.src;lightboxImage.alt=image.alt||'现场照片';caption.textContent=(image.alt||'现场照片')+' · '+(photoIndex+1)+' / '+gallery.length;lightbox.querySelector('.offline-lightbox-prev').style.display=gallery.length>1?'grid':'none';lightbox.querySelector('.offline-lightbox-next').style.display=gallery.length>1?'grid':'none'}
function openPhoto(button){const slide=button.closest('.print-slide');const buttons=photoButtons(slide);gallery=buttons.map(item=>item.querySelector('img')).filter(Boolean);photoIndex=Math.max(0,buttons.indexOf(button));renderPhoto();lightbox.classList.add('open')}
function closePhoto(){lightbox.classList.remove('open');lightboxImage.removeAttribute('src')}
function movePhoto(delta){photoIndex=(photoIndex+delta+gallery.length)%gallery.length;renderPhoto()}
document.addEventListener('click',event=>{const button=event.target.closest('button');if(button&&button.querySelector('img')&&button.closest('.print-slide')){event.preventDefault();openPhoto(button)}});
lightbox.addEventListener('click',event=>{if(event.target===lightbox)closePhoto()});
lightbox.querySelector('.offline-lightbox-close').onclick=closePhoto;lightbox.querySelector('.offline-lightbox-prev').onclick=()=>movePhoto(-1);lightbox.querySelector('.offline-lightbox-next').onclick=()=>movePhoto(1);
addEventListener('resize',fit);
addEventListener('keydown',event=>{if(lightbox.classList.contains('open')){if(event.key==='Escape')closePhoto();if(event.key==='ArrowLeft')movePhoto(-1);if(event.key==='ArrowRight')movePhoto(1);event.preventDefault();return}if(['ArrowRight',' ','Enter','PageDown'].includes(event.key)){event.preventDefault();show(current+1)}if(['ArrowLeft','Backspace','PageUp'].includes(event.key)){event.preventDefault();show(current-1)}if(event.key==='Home')show(0);if(event.key==='End')show(slides.length-1)});
fit();show(0)})();
</script>
</body>
</html>`;
}
