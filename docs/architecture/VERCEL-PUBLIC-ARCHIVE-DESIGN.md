# Vercel 公开归档站模式设计

> 日期：2026-06-02
> 状态：历史设计基线，已于 2026-06-07 完成并优化
>
> 当前实现不再使用 Git LFS，也不由 Next.js Serverless 提供归档页面。
> 现有 2026 年第一季度资产已优化到约 25.64 MB，由
> `scripts/prepare-public-archive.mjs` 生成纯静态站点。执行与部署说明见
> `docs/plans/CC-PREPRODUCTION-AND-GO-LIVE-PLAN-2026-06-07.md` 和
> `docs/deployment/VERCEL-DEPLOY.md`。下文保留为早期决策记录。

---

## 一、为什么不直接把完整工作台部署到 Vercel

### 结论摘要

完整工作台依赖本地文件写入、Playwright（PDF 截图）、飞书同步、Oracle/内网能力，这些均不兼容 Vercel Serverless 平台。因此当前只适合把"只读公开归档"部署到 Vercel，不适合把完整工作台直接搬上去。

### 工作台的运行时特征

| 能力 | 用途 | Vercel 兼容性 |
|------|------|--------------|
| 文件系统写入 | 发布快照到 `data/published-reports/` | 不可用（Serverless 只读） |
| Playwright | PDF 截图生成 | 不可用（Vercel 无 Chromium） |
| 飞书 API 同步 | 拉取案例数据 | 可用但不应暴露（密钥安全） |
| DeepSeek API | AI 草稿生成 | 可用但不应暴露（密钥安全） |
| Oracle 客户端 | 历史数据导出 | 不可用（需内网） |

核心矛盾：**工作台是一个需要写文件系统、跑浏览器的本地工具，而 Vercel 是一个只读的 Serverless 平台。**

### 两种部署模式对比

| 维度 | 完整工作台部署 | 公开归档站模式 |
|------|--------------|--------------|
| 部署目标 | Railway（付费，持久化 Volume） | Vercel（免费层即可） |
| 内容生成 | 云端运行 | 本地运行 |
| 文件写入 | Volume 持久化 | 不需要（静态快照） |
| PDF 生成 | Playwright 在容器内运行 | 本地生成后提交 |
| 适用场景 | 多人协作、随时发布 | 单人本地生成，公网查阅 |

---

## 二、当前推荐路线总览

### 阶段划分

| 阶段 | 目标 | 图片/PDF 方案 | 成本 |
|------|------|-------------|------|
| **短期（当前）** | 用免费方式把公开页跑通 | 仅 JSON 上站，图片/PDF 暂不提供或用 Git LFS 过渡 | 免费 |
| **中期** | 完整归档展示 | PDF/图片迁移到对象存储 | 对象存储低成本 |
| **长期** | 正式数据层 + 资产层 | 工作台本地或正式后端 + Postgres + 对象存储 + Vercel 纯展示 | 按需 |

### 当前推荐实施

**短期先做：**
1. Git 提交 JSON 快照（meta.json、report.json、ai-insights.json）
2. Vercel 部署公开归档页（仅靠 JSON 即可渲染文本和结构）
3. 图片/PDF 采用过渡处理（第一版可不上）
4. 目标：尽快用免费方式把公开页跑通

---

## 三、Vercel 公开归档站模式的数据流

### 发布流程

```
本地工作台                          GitHub                    Vercel
─────────                          ──────                    ──────
1. 同步飞书数据
2. 选择案例
3. AI 生成草稿
4. 确认内容
5. 发布快照 ──────────────────────→ git push ──────────────→ 自动部署
   写入 data/published-reports/
   ├── [slug]/meta.json            (1KB JSON 提交)
   ├── [slug]/report.json          (52KB JSON 提交)
   └── [slug]/ai-insights.json     (4KB JSON 提交)
```

### 访问流程（短期：仅 JSON）

```
用户浏览器 ──→ Vercel CDN
                ├── /reports           → 归档首页（SSR，读 JSON）
                ├── /reports/[slug]    → 汇报详情（SSR，读 JSON + 渲染组件）
                └── /reports/[slug]/print → 打印页
```

### 本地与云端的数据边界

```
本地 data/published-reports/
├── 2026-q1/
│   ├── meta.json          ← 提交到 Git（1KB）
│   ├── report.json        ← 提交到 Git（52KB）
│   ├── ai-insights.json   ← 提交到 Git（4KB）
│   ├── images/            ← 不提交（91MB，见三种方案）
│   └── report.pdf         ← 不提交（135MB，见三种方案）
└── .bak-2026-q1/          ← 不提交（备份，仅本地保留）
```

---

## 四、本地工作台和 Vercel 公开站的职责边界

### 本地工作台负责

| 职责 | 说明 |
|------|------|
| 数据同步 | 从飞书拉取案例数据 |
| 案例筛选 | 工作台中选择本期案例 |
| AI 草稿 | 调用 DeepSeek 生成第 5/6 章 |
| 内容确认 | 人工审核 AI 内容 |
| 发布操作 | 将草稿冻结为快照 |
| PDF 生成 | Playwright 生成 PDF（本地） |
| 截图生成 | 验收截图（本地） |
| 密钥管理 | 飞书/DeepSeek API 密钥 |

### Vercel 公开站负责

| 职责 | 说明 |
|------|------|
| 归档首页 | 展示所有已发布期次列表 |
| 汇报详情 | 渲染完整汇报内容（演示稿形式） |
| 打印页 | 打印友好的单页版本 |
| 公网访问 | 无需 VPN/内网即可查阅 |

### 不在 Vercel 上的功能

| 功能 | 原因 |
|------|------|
| 工作台主页面 (`/`) | 依赖文件系统写入和外部 API |
| AI 确认页 (`/ai-review`) | 依赖 DeepSeek API 和本地草稿 |
| 演示预览 (`/presentation`) | 依赖本地运行时数据 |
| 飞书同步 API | 依赖飞书 API 密钥 |
| PDF 生成 API | 依赖 Playwright |
| 所有 `/api/workstation/*` | 工作台内部 API |

---

## 五、需要改动哪些文件

### 5.1 第一阶段最小改造（仅 JSON 上站）

| 文件 | 改动 |
|------|------|
| `.gitignore` | 放开 JSON 快照，继续忽略 PDF 和大图片 |
| `src/middleware.ts` | 新增：Vercel 环境下禁用工作台路由和内部 API |
| `src/app/page.tsx` | Vercel 环境下显示"请使用本地工作台"提示 |
| `src/app/ai-review/page.tsx` | 同上 |
| `src/app/presentation/page.tsx` | 同上 |

### 5.2 第二阶段（图片/PDF 上站，按所选方案）

| 文件 | 改动 |
|------|------|
| `src/lib/archive-config.ts` | 新增：归档站配置（资源基础路径、环境检测） |
| `scripts/publish-to-vercel.mjs` | 新增：发布辅助脚本（复制图片/PDF 到 public/） |
| `src/app/reports/[period]/page.tsx` | 图片路径从 API 路由改为静态路径 |
| `src/app/reports/[period]/print/page.tsx` | 同上 |
| `src/app/api/reports/[slug]/pdf/route.ts` | Vercel 环境下重定向到静态文件或外部 URL |
| `src/app/api/reports/[slug]/images/[filename]/route.ts` | Vercel 环境下返回 404 |

### 5.3 不需要改动的文件

| 文件 | 原因 |
|------|------|
| `src/components/ReportPresentation.tsx` | 纯渲染组件，不涉及文件路径 |
| `src/components/InsightGrid.tsx` | 同上 |
| `src/components/PrintButton.tsx` | 同上 |
| 所有演示稿 slide 组件 | 纯渲染，不涉及文件系统 |

---

## 六、.gitignore 需要如何调整

### 当前状态

```gitignore
# 当前 .gitignore 中的相关规则：
*.pdf                          # 全局忽略 PDF
data/customer-master.csv       # 忽略客户主数据
```

`data/published-reports/` 目录本身**没有被忽略**。但因为 `*.pdf` 全局规则，其中的 PDF 文件不会被提交。

### 需要的改动

```gitignore
# === 新增：归档快照规则 ===

# 允许提交归档快照的 JSON 文件（这些是公开归档站的核心数据）
# data/published-reports/ 目录不在 gitignore 中，JSON 文件已可提交

# 继续忽略 PDF（太大，超过 GitHub 100MB 限制）
*.pdf

# 忽略归档快照中的图片目录（91MB，用替代方案）
data/published-reports/*/images/

# 忽略备份目录
data/published-reports/.bak-*/

# 忽略发布临时目录
data/published-reports/.tmp-*/
```

### 改动后的效果

| 文件类型 | 是否提交 | 原因 |
|---------|---------|------|
| `meta.json` | 是 | 1KB，归档首页需要 |
| `report.json` | 是 | 52KB，汇报详情需要 |
| `ai-insights.json` | 是 | 4KB，AI 洞察需要 |
| `report.pdf` | 否 | 135MB，超过 GitHub 100MB 限制 |
| `images/*.png/jpg` | 否 | 91MB，用替代方案 |
| `.bak-*` | 否 | 本地备份 |

---

## 七、图片/PDF 的三种访问方案

### 方案 A：仅 JSON 上站（短期最小方案）

**模式：** 公开页只展示文本和结构，图片/PDF 暂不提供。

```
公开页能力：
  ✅ 归档首页（期次列表）
  ✅ 汇报详情（文字内容、统计数据、图表）
  ✅ AI 洞察（第 5/6 章文字）
  ❌ 案例图片（report.json 中有引用但无法加载）
  ❌ PDF 下载
```

**实现：**
- 无需额外配置
- 仅提交 JSON 到 Git
- Vercel 自动部署
- 图片位置显示占位符或隐藏

**适用场景：** 第一版上线，验证公开页渲染效果。

**推荐度：⭐⭐⭐⭐⭐** — 零成本、零配置、最快跑通。

---

### 方案 B：JSON + 静态图片/PDF（短期过渡方案）

**模式：** 发布时将图片和 PDF 复制到 `public/archive-data/`，通过 Git LFS 跟踪。

```
发布时：
  data/published-reports/2026-q1/images/  →  public/archive-data/2026-q1/images/
  data/published-reports/2026-q1/report.pdf  →  public/archive-data/2026-q1/report.pdf

访问时：
  /archive-data/2026-q1/images/1-0.png    → Vercel CDN 直接返回
  /archive-data/2026-q1/report.pdf        → Vercel CDN 直接返回
```

**Git LFS 配置：**
```bash
git lfs install
git lfs track "public/archive-data/**/*.pdf"
git lfs track "public/archive-data/**/*.png"
git lfs track "public/archive-data/**/*.jpg"
```

Vercel 原生支持 Git LFS，部署时自动拉取 LFS 文件。

**现实约束：**

| 指标 | 2026-q1 实际数据 |
|------|-----------------|
| 主归档目录 | ~225MB |
| 其中 PDF | 135MB |
| 其中图片 | 91MB（72 个文件） |
| 本地备份目录 | ~63MB（不上云） |
| Git LFS 免费额度 | 1GB 存储 + 1GB/月带宽 |
| 一年后（4 期） | ~920MB，接近免费额度上限 |

**结论：** Git LFS 是阶段性过渡方案，适合 1~2 期试运行。单期 225MB 的体量已足以说明 Git LFS 不是长期优雅方案。

**推荐度：⭐⭐⭐** — 能用，但不应作为长期策略。

---

### 方案 C：JSON + 对象存储（中期/长期方案）

**模式：** JSON 留在 Git，图片/PDF 迁移到对象存储（阿里云 OSS、腾讯云 COS、Cloudflare R2 等）。

```
Git 仓库：
  data/published-reports/[slug]/*.json   → 仅 JSON（~57KB/期）

对象存储：
  [slug]/images/*.png                    → 图片
  [slug]/report.pdf                      → PDF

页面渲染：
  图片 src = https://assets.example.com/[slug]/images/[file]
  PDF 链接 = https://assets.example.com/[slug]/report.pdf
```

**优点：**
- Git 仓库最干净（每期仅增加 ~57KB）
- 无 LFS 成本和限制
- 资产可独立管理和版本控制
- 可通过 CDN 加速全球访问

**缺点：**
- 需要额外的云存储服务（但费用很低）
- 需要在 `meta.json` 中记录资产 URL 或配置全局 base URL
- 国内云存储可能需要备案

**适用场景：** 多期归档（3 期以上）的正式方案。

**推荐度：⭐⭐⭐⭐** — 长期最优雅，但当前 1 期不需要。

---

### 三种方案对比

| 维度 | A: 仅 JSON | B: JSON + Git LFS | C: JSON + 对象存储 |
|------|-----------|-------------------|-------------------|
| 实施成本 | 零 | 低 | 中 |
| 运维成本 | 零 | 低 | 低~中 |
| 公开页完整度 | 文字+结构 | 完整 | 完整 |
| 仓库膨胀 | 无 | 严重（~230MB/期） | 无 |
| LFS 依赖 | 无 | 有（1GB 免费额度） | 无 |
| 适合期数 | 不限 | 1~2 期 | 3 期以上 |
| 推荐阶段 | 短期（当前） | 短期过渡 | 中期/长期 |

---

## 八、Vercel 环境变量边界

### 原则：公开站只保留公开站必需变量

Vercel 公开归档站是一个纯展示层，不涉及任何需要认证的操作。因此：

| 变量 | 是否需要 | 原因 |
|------|---------|------|
| `WORKSTATION_PASSWORD` | **不需要** | 工作台登录保护，Vercel 上无工作台 |
| `AUTH_SECRET` | **不需要** | NextAuth 会话密钥，Vercel 上无登录功能 |
| `FEISHU_APP_ID` | **不需要** | 飞书同步，仅本地使用 |
| `FEISHU_APP_SECRET` | **不需要** | 飞书同步，仅本地使用 |
| `DEEPSEEK_API_KEY` | **不需要** | AI 草稿生成，仅本地使用 |
| `ORACLE_*` | **不需要** | 数据导出，仅本地使用 |
| `PUBLISH_BASE_URL` | **不需要** | 发布链接生成，仅本地使用 |

### Vercel 实际需要的环境变量

**无。** 公开归档站不需要任何环境变量。

理由：
- 归档数据来自 Git 仓库中的 JSON 文件（静态数据）
- 无数据库连接
- 无外部 API 调用
- 无认证/登录功能
- `process.env.VERCEL` 是 Vercel 自动注入的，用于环境检测

### 如果后续需要环境变量

仅在以下场景才需要在 Vercel 配置环境变量：
- 引入对象存储访问密钥（方案 C）
- 添加访问统计服务
- 添加自定义域名配置

---

## 九、内部路由如何禁用

### 需要禁用的路由

| 路由 | 原因 |
|------|------|
| `/` (工作台主页) | 依赖文件系统写入和外部 API |
| `/ai-review` | 依赖 DeepSeek API 和本地草稿 |
| `/presentation` | 依赖本地运行时数据 |
| `/api/feishu-sync` | 依赖飞书 API |
| `/api/feishu-media/*` | 依赖飞书 API |
| `/api/workstation/*` | 工作台内部 API |
| `/api/reports/[slug]/pdf` | PDF 改走静态文件（如有） |
| `/api/reports/[slug]/images/*` | 图片改走静态文件（如有） |

### 禁用策略

#### 策略 1：环境变量条件渲染（页面级）

在页面组件中检测 `VERCEL` 环境变量，显示提示页而非工作台：

```typescript
// src/app/page.tsx
export default function HomePage() {
  if (process.env.VERCEL) {
    return (
      <div className="...">
        <h1>工作台不可用</h1>
        <p>内容生成请使用本地工作台。已发布归档请访问：</p>
        <Link href="/reports">查看已发布汇报</Link>
      </div>
    );
  }
  // ... 正常工作台渲染
}
```

#### 策略 2：middleware 拦截（API 级）

```typescript
// src/middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const WORKSTATION_ROUTES = ["/", "/ai-review", "/presentation"];
const WORKSTATION_API_ROUTES = ["/api/workstation", "/api/feishu-sync", "/api/feishu-media"];

export function middleware(request: NextRequest) {
  if (!process.env.VERCEL) return NextResponse.next();

  const pathname = request.nextUrl.pathname;

  // 禁用工作台页面 → 重定向到归档首页
  if (WORKSTATION_ROUTES.includes(pathname)) {
    return NextResponse.redirect(new URL("/reports", request.url));
  }

  // 禁用工作台 API → 返回 404
  if (WORKSTATION_API_ROUTES.some(p => pathname.startsWith(p))) {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  // 禁用 PDF/图片 API → 返回 404
  if (pathname.match(/\/api\/reports\/[^/]+\/(pdf|images)/)) {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  return NextResponse.next();
}
```

**推荐组合：** 策略 1（页面友好提示）+ 策略 2（API 安全拦截）。

---

## 十、当前 2026-q1 实际归档体量

| 项目 | 大小 | 说明 |
|------|------|------|
| 主归档目录 | ~225MB | `data/published-reports/2026-q1/` |
| 其中 PDF | 135MB | `report.pdf`，超过 GitHub 100MB 单文件限制 |
| 其中图片 | 91MB | `images/`，72 个文件，单个最大 7.2MB |
| 其中 JSON | ~57KB | meta.json + report.json + ai-insights.json |
| 本地备份目录 | ~63MB | `.bak-2026-q1/`，仅本地保留 |

**关键判断：** 单期 225MB 的体量已足以说明 Git LFS 不是长期优雅方案。每季度新增 ~230MB，一年后仓库（含 LFS）将超过 1GB，超出 GitHub LFS 免费额度。

---

## 十一、为什么当前不直接部署完整工作台到 Vercel — 结论

完整工作台依赖以下能力，均不兼容 Vercel Serverless：

1. **本地文件写入** — 发布快照需要写入 `data/published-reports/`
2. **Playwright** — PDF 截图生成需要 Chromium
3. **飞书同步** — API 密钥不应暴露在公开平台
4. **Oracle/内网** — 历史数据导出需要内网环境

因此当前只适合把"只读公开归档"部署到 Vercel。完整工作台继续在本地运行。

---

## 十二、风险和限制

### 风险 1：Git LFS 成本（方案 B）

| 项目 | 说明 |
|------|------|
| GitHub LFS 免费额度 | 1GB 存储 + 1GB/月带宽 |
| 当前用量 | 225MB（1 期） |
| 预计增长 | ~230MB/季度 |
| 一年后 | ~1.15GB（超出免费额度） |

**结论：** Git LFS 仅作为 1~2 期的过渡方案，不应作为长期策略。

### 风险 2：Vercel 免费层限制

| 限制 | Hobby (免费) | Pro ($20/月) |
|------|-------------|-------------|
| 构建时长 | 6000 分钟/月 | 24000 分钟/月 |
| Serverless 函数 | 100GB-hrs/月 | 1000GB-hrs/月 |
| 带宽 | 100GB/月 | 1TB/月 |

**当前需求评估：**
- 带宽：每月预计 <10GB（内部使用，访问量低）
- 构建时长：每次部署 ~2 分钟，每月 <100 分钟
- **结论：** 免费层完全够用。

### 风险 3：图片路径变更的兼容性

当前报告 JSON 中的图片引用格式需要确认。如果 JSON 中硬编码了 `/api/reports/[slug]/images/[file]` 路径，需要：
- 要么修改 JSON 生成逻辑
- 要么在渲染时做路径转换

**需要检查：** `report.json` 中 `typicalCases[].images[]` 的路径格式。

---

## 十三、推荐实施顺序与范围

### 第一阶段：最小闭环（仅 JSON 上站）

**目标：** 用免费方式把公开页跑通，验证 Vercel 部署可行性。

**改造文件清单：**

| # | 文件 | 操作 | 说明 |
|---|------|------|------|
| 1 | `.gitignore` | 修改 | 放开 JSON 快照，新增忽略 images/ 和 .bak-/ |
| 2 | `src/middleware.ts` | 新增 | Vercel 环境下拦截工作台路由和内部 API |
| 3 | `src/app/page.tsx` | 修改 | Vercel 环境下显示提示页 |
| 4 | `src/app/ai-review/page.tsx` | 修改 | 同上 |
| 5 | `src/app/presentation/page.tsx` | 修改 | 同上 |

**先不做的内容：**

| 内容 | 原因 |
|------|------|
| 图片上站 | 第一版可仅展示文字和结构 |
| PDF 下载 | 第一版可不提供 |
| Git LFS 配置 | 暂不需要 |
| 发布辅助脚本 | 暂不需要 |
| 图片路径改造 | 暂不需要 |
| PDF API 路由改造 | 暂不需要 |
| `src/lib/archive-config.ts` | 暂不需要 |

**Vercel 第一版暂不支持的能力：**

| 能力 | 说明 |
|------|------|
| 案例图片展示 | report.json 中有图片引用，但无图片源 |
| PDF 下载 | 无 PDF 文件 |
| 工作台功能 | 全部禁用，显示提示页 |
| 飞书同步 | 仅本地可用 |
| AI 草稿生成 | 仅本地可用 |

### 第二阶段：完整归档（图片/PDF 上站）

在第一阶段验证成功后，根据选择的方案（B 或 C）实施：

- 方案 B：配置 Git LFS + 创建发布脚本 + 修改图片路径
- 方案 C：接入对象存储 + 修改图片/PDF 路径为外部 URL

---

## 附录 A：现有 API 路由清单

| 路由 | 用途 | Vercel 处理 |
|------|------|------------|
| `GET /api/reports/[slug]/pdf` | PDF 下载 | 返回 404（或重定向到静态文件） |
| `GET /api/reports/[slug]/images/[file]` | 图片服务 | 返回 404（或走静态路径） |
| `GET /api/feishu-media/[mediaId]` | 飞书图片代理 | 返回 404 |
| `GET /api/workstation/check-images` | 图片回归检查 | 返回 404 |
| `POST /api/workstation/publish` | 发布快照 | 返回 404 |
| `GET /api/workstation/snapshot-print` | 打印预览 | 返回 404 |
| `POST /api/feishu-sync` | 飞书同步 | 返回 404 |

## 附录 B：8 个评估问题的回答

| # | 问题 | 回答 |
|---|------|------|
| 1 | data/published-reports 是否被 gitignore？ | **否**。目录本身未被忽略，但 `*.pdf` 全局规则会忽略其中的 PDF |
| 2 | 是否需要允许 published 快照提交到 GitHub？ | **是**。JSON 快照是归档站的核心数据 |
| 3 | PDF/图片会让仓库太大吗？ | **是**。PDF 135MB 超过 GitHub 100MB 限制，图片 91MB 会导致仓库膨胀 |
| 4 | 只提交 published-reports 而非其他 data 文件？ | **是**。`data/customer-master.csv` 已被忽略，其他 data 文件（如 draft.json）也应忽略 |
| 5 | Vercel 免费层适合 PDF/图片大小吗？ | **适合**。静态文件通过 CDN 提供，不受 Serverless 函数限制 |
| 6 | API 路由能读本地文件吗？ | **能**，但仅限于部署包内的文件。`data/` 目录不在部署包中 |
| 7 | PDF/图片能移到 public 静态路径吗？ | **能**。发布时复制到 `public/archive-data/`，通过 CDN 直接提供 |
| 8 | 内部路由 404 还是重定向？ | **页面重定向到 /reports，API 返回 404** |

## 附录 C：与 Railway 方案的对比

| 维度 | Railway | Vercel 公开归档站 |
|------|---------|------------------|
| 月费 | $5+ (Hobby) | 免费 |
| 文件系统 | 持久化 Volume | 只读（静态文件） |
| PDF 生成 | Playwright 在容器内 | 本地生成 |
| 部署方式 | Docker | Git push 自动部署 |
| 运维 | 需要管理容器 | 零运维 |
| 适用场景 | 完整工作台部署 | 仅归档展示 |
| 扩展性 | 好（可加数据库） | 有限（静态为主） |
