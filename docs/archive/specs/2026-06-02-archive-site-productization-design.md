# 归档站产品化设计规格

日期：2026-06-02
状态：已批准

## 概述

将现有发布/归档体系从基础原型升级为可公网部署的归档站。涵盖四个方面：归档首页增强、已发布页分享体验、路由隔离与工作台保护、发布时图片快照化。

## 1. 归档首页增强（`/reports`）

### 改动文件
- `src/app/reports/page.tsx`

### 功能规格

**年份筛选**：
- 顶部提供年份筛选按钮组："全部" + 每个有数据的年份
- 默认选中"全部"
- 使用 URL 参数 `?year=2026` 控制，纯服务端实现
- 点击年份按钮跳转带参数的 URL，无客户端状态

**列表分组**：
- 按年份分组展示，每个年份一个 `<section>`
- 年份标题用小号标签样式
- 同一年份内按 `publishedAt` 倒序排列
- 如 `publishedAt` 缺失，回退到 slug 排序

**统计栏**：
- 已发布期数、累计案例、累计水量
- 统计口径跟随 `year` 参数变化
- "全部"时显示全量统计，选中某年份时只统计该年份

**PDF 下载**：
- 每张卡片显示"下载 PDF"入口
- 仅当 `data/published-reports/[slug]/report.pdf` 存在时显示
- 链接指向 `/api/reports/[slug]/pdf`

**只读定位**：
- 不出现发布、编辑、同步、生成等内部入口

## 2. 已发布页分享体验（`/reports/[slug]`）

### 改动文件
- `src/app/reports/[period]/page.tsx` — 替换 badge 为固定导航栏
- `src/components/ReportPresentation.tsx` — 接收 `topPadding` prop
- `src/app/api/reports/[slug]/pdf/route.ts` — PDF 下载 API（新建）

### 固定导航栏

位置：`fixed top-0`，全宽，半透明深色背景 + 底部细线分隔

| 区域 | 内容 |
|------|------|
| 左侧 | `← 归档列表` 链接 |
| 中间 | 汇报期次 · 汇报部门 · 发布日期（三段式，竖线分隔） |
| 右侧 | 下载 PDF 按钮 + 打印按钮 |

- 中间三段固定顺序，发布日期缺失时留空弱化，不塌布局
- 不换行成两层，保持一条正式头部

**下载 PDF 按钮**：
- 链接指向 `/api/reports/[slug]/pdf`
- 仅当 report.pdf 存在时显示正常按钮，否则隐藏或 disabled
- 文件名：`{slug}-report.pdf`（如 `2026-q1-report.pdf`）

**打印按钮**：
- 调用 `window.print()`
- `@media print` CSS 隐藏导航栏，只保留幻灯片内容
- 数据来源是已发布快照，不跳回 `/print`

**导航栏偏移方案**：
- 导航栏高度固定为 `3.5rem`（56px），定义为 CSS 变量 `--nav-height`
- `Presentation` 组件接收 `navOffset` 布尔 prop
- 为 `true` 时，`.presentation` 容器的 `height` 从 `100vh` 改为 `calc(100vh - var(--nav-height))`，`margin-top: var(--nav-height)`
- 同时每个 `.slide` 的 `inset` 从 `0` 改为 `top: var(--nav-height); bottom: 0; left: 0; right: 0`
- `/reports/[slug]` 传 `navOffset={true}`，`/presentation` 和 `/print` 不受影响
- 导航栏本身 `position: fixed; top: 0; z-index: 70`（高于 slide 的 z-index 2）

### PDF 下载 API

`GET /api/reports/[slug]/pdf`：
- 从 `data/published-reports/[slug]/report.pdf` 读取
- `Content-Type: application/pdf`
- `Content-Disposition: attachment; filename="{slug}-report.pdf"`
- 404 如文件不存在

## 3. 路由隔离与工作台保护

### 改动文件
- `src/middleware.ts` — 路由拦截（新建）
- `src/app/login/page.tsx` — 登录页面（新建）
- `src/app/api/auth/login/route.ts` — 登录 API（新建）
- `src/app/api/auth/logout/route.ts` — 退出 API（新建）
- `.env.example` — 新增环境变量说明

### 路由分类

| 路由 | 类型 |
|------|------|
| `/reports` | 公开 |
| `/reports/[slug]` | 公开 |
| `/api/reports/[slug]/pdf` | 公开 |
| `/api/reports/[slug]/images/*` | 公开 |
| `/login` | 公开 |
| `/api/auth/*` | 公开 |
| `/` | 内部 |
| `/ai-review` | 内部 |
| `/presentation` | 内部 |
| `/print` | 内部 |
| `/api/workstation/*` | 内部（含 `/api/workstation/snapshot-print`） |
| `/api/ai-insights` | 内部 |
| `/api/feishu-media/*` | 内部 |
| 其他 | 内部 |

### 环境变量

| 变量 | 用途 |
|------|------|
| `WORKSTATION_PASSWORD` | 登录口令 |
| `AUTH_SECRET` | HMAC 签名密钥（独立于口令） |

- 开发环境未配置 `WORKSTATION_PASSWORD` 时跳过保护
- 生产环境未配置时拒绝访问内部路由（500 提示配置缺失）

### 中间件逻辑

- 静态资源排除：`/_next`、`/favicon`、已知图片/字体后缀
- 公开路由前缀精确匹配，不误放开内部资源
- `from` 参数只允许站内相对路径，防 open redirect

### cookie 属性

- 名称：`workstation-auth`
- `httpOnly: true`
- `sameSite: "lax"`
- `maxAge: 86400`
- `path: "/"`
- `secure: process.env.NODE_ENV === "production"`

### 签名方案

- cookie 值 = `timestamp|signature`
- signature = HMAC-SHA256(`${timestamp}|${passwordHash}`, AUTH_SECRET)
- `passwordHash` = SHA256(WORKSTATION_PASSWORD) 的前 16 位
- 登录时设置，请求时验证签名和时效
- 口令变更后 `passwordHash` 变化，旧 cookie 签名失效，自动要求重新登录

### 登录/退出 API

- `POST /api/auth/login`：校验口令 → 设置 cookie → 返回 JSON
- `POST /api/auth/logout`：清除 cookie → 返回 JSON（前端跳转 `/login`）

### 登录页面

- 简洁深色风格，密码输入框 + 登录按钮
- `?from=` 参数控制登录后跳转，默认 `/`
- 登录失败显示错误提示

## 4. 发布时图片快照化

### 改动文件
- `src/lib/feishu.ts` — 提取飞书 API 共享逻辑（新建）
- `src/app/api/feishu-media/[mediaId]/route.ts` — 改为引用共享模块
- `src/lib/workstation.ts` — `publishReport()` 增加图片下载和原子切换
- `src/app/api/reports/[slug]/images/[filename]/route.ts` — 图片代理（新建）
- `src/app/api/workstation/snapshot-print/route.ts` — 快照打印路由（新建，仅发布用）

### 发布流程（修订）

1. 校验当前数据和 AI 正式内容
2. 创建临时目录 `data/published-reports/.tmp-[slug]/`
3. 下载所有案例图片到 `.tmp-[slug]/images/`
4. 生成 `report.json`（图片路径替换为本地路径）
5. 生成 `ai-insights.json`
6. 生成 `meta.json`
7. 基于临时快照数据生成 `report.pdf`
8. 执行原子切换（见"同 slug 重复发布"章节）

### PDF 生成与临时快照

当前 `/print` 页面读取运行时本地数据，无法直接用于发布时 PDF 生成。解决方案：

- 新增内部路由 `/api/workstation/snapshot-print`，接受 `slug` 查询参数
- 该路由从 `data/published-reports/.tmp-[slug]/` 读取 JSON 快照数据
- 渲染与 `/print` 相同的 `PrintPresentation` 组件，但数据源来自快照
- PDF 生成脚本通过 Playwright 访问此临时路由生成 PDF
- 此路由仅在发布流程中使用，列入内部路由保护，不对外暴露
- 发布完成后 `.tmp-[slug]/` 已 rename 为 `[slug]/`，该临时路由对已完成的发布返回 404

### 图片下载

- 遍历 `includedIssues` 中每个案例的 `photos` 数组
- 解析 photo URL 中的 `mediaId`、`tableId`、`rev`
- 调用飞书 API 获取临时下载 URL 并下载
- 命名规则：`{caseId}-{photoIndex}.{ext}`
  - `caseId` 使用案例的 `id` 字段
  - `ext` 根据真实 Content-Type 判断（`image/jpeg`→`.jpg`，`image/png`→`.png` 等）
- 写入 `report.json` 时替换为 `/api/reports/[slug]/images/{filename}`

### 飞书共享模块

- 从 `feishu-media/[mediaId]/route.ts` 提取 `getTenantToken()`、`getDownloadUrl()` 等函数
- `src/lib/feishu.ts` 导出共享函数
- `publishReport()` 和 `feishu-media` 路由都引用

### 图片代理 API

`GET /api/reports/[slug]/images/[filename]`：
- 从 `data/published-reports/[slug]/images/[filename]` 读取
- `Content-Type` 按真实文件类型返回
- `Cache-Control: public, max-age=31536000, immutable`
- 404 如文件不存在
- 安全：filename 必须匹配 `^[a-zA-Z0-9_-]+\.[a-zA-Z]+$` 正则，拒绝目录穿越（`..`、`/`、`\`）
- 安全：slug 也必须匹配 `^[a-zA-Z0-9-]+$`，拒绝非预期字符

### 同 slug 重复发布（原子切换）

允许覆盖同 slug 发布，但必须保证切换过程中公开页不消失：

1. 全量准备到 `.tmp-[slug]/`（图片、JSON、PDF）
2. 如 `data/published-reports/[slug]/` 已存在，rename 为 `.bak-[slug]/`
3. rename `.tmp-[slug]/` 为 `[slug]/`
4. 确认 `[slug]/` 存在且完整后，删除 `.bak-[slug]/`
5. 如步骤 3 rename 失败，将 `.bak-[slug]/` rename 回 `[slug]/`（回退）

任何环节失败时：
- 清理 `.tmp-[slug]/`
- 如 `.bak-[slug]/` 存在，确保它已恢复为 `[slug]/`
- 公开页在任何时刻都指向一个完整目录

## 验收标准

1. `/reports` 年份筛选正常，统计跟随筛选变化
2. `/reports/[slug]` 固定导航栏显示正确，下载 PDF 和打印按钮可用
3. 已发布页不请求 `/api/feishu-media/*`，图片从快照目录加载
4. 中间件正确隔离公开/内部路由
5. `/login` 登录/退出流程正常
6. 生产环境未配置口令时内部路由不可访问
7. 发布后 `images/` 目录包含所有案例图片
8. `npm run lint` 和 `npm run build` 通过
