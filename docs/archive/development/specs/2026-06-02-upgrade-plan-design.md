# 升级计划设计规格

> 日期：2026-06-02
> 范围：四阶段升级 — 工作台产品化、演示稿版式、PDF/打印闭环、最终交接

---

## Phase 1：工作台产品化

### 1.1 步骤结果摘要强化

- 成功状态底色从 `emerald-500/8` 提升到 `emerald-500/12`，边框从 `ring-emerald-500/10` 提升到 `ring-emerald-500/18`
- 摘要文字前加状态图标（`✓` / `✗`）
- 摘要行 padding 从 `py-2` 增加到 `py-2.5`

### 1.2 区块视觉分组

- 流程区增加 `bg-bg-panel/30` 背景、`rounded-2xl`、`p-6` 内边距
- 工具区增加 `bg-bg-panel/20` 背景、`rounded-2xl`、`p-6`
- 区块间距从 `mb-8` 增加到 `mb-10`
- 流程区步骤卡片加左侧 `border-l-2 border-accent/30`

### 1.3 文字配色

- 步骤描述从 `text-text-muted` 改为 `text-text-secondary`
- 其他保持不变

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/app/page.tsx` | StatusBadge 细节、区块背景、文字配色 |

---

## Phase 2：字号层级体系

### 层级定义（方案 A：纯 CSS 类名）

| 层级 | CSS 类名 | 字号 | 字重 | 语义 |
|------|----------|------|------|------|
| L1-hero | `.text-l1-hero` | `clamp(3rem, 5vw, 5.9rem)` | 780 | 封面/结尾大标题 |
| L1 | `.text-l1` | 继承 `.section-title` | 760 | 章节页主标题 |
| L2 | `.text-l2` | `clamp(1.18rem, 1.45vw, 1.45rem)` | 600 | 副标题/引导文字 |
| L3-hero | `.text-l3-hero` | `1.875rem` | 700 | 数据突出数字 |
| L3 | `.text-l3` | `1.15rem` | 700 | 卡片主标题（详情页户名、insight-title） |
| L3-sm | `.text-l3-sm` | `1rem` | 700 | 紧凑卡片标题（概览户名、问题类型名） |
| L4 | `.text-l4` | `1rem` | 400 | 正文描述 |
| L4-sm | `.text-l4-sm` | `0.875rem` | 400 | 辅助信息（注册号、百分比） |
| L4-xs | `.text-l4-xs` | `0.75rem` | 500 | 最小标注（"影响水量"标签） |

### 保留不变的现有类

- `.section-kicker`（0.95rem）— 已统一
- `.metric-label` / `.metric-number` / `.metric-unit` / `.metric-note` — OverviewSlide 专用
- `.badge`（0.85rem）— 问题类型标签
- `.fluid-heading-xl` / `.fluid-heading-md` — 封面专用
- `.section-title` — 映射到 `.text-l1`

### 9 处不一致修复

| # | 问题 | 当前 | 统一后 | 文件 |
|---|------|------|--------|------|
| 1 | 户名（概览卡） | `.case-name` 1.1rem | `.text-l3-sm` 1rem | WaterVolumeSlide, TypicalCaseOverviewSlide |
| 2 | 户名（案例页） | `text-2xl` 1.5rem | `.text-l3` 1.15rem | CaseStudySlide1, CaseStudySlide2 |
| 3 | 户名（详情页） | `text-3xl` 1.875rem | `.text-l3-hero` 1.875rem | RankedCaseDetailSlide, TypicalCaseDetailSlide |
| 4 | 案例描述正文 | 混合 1-1.5rem | `.text-l4` 1rem | CaseStudySlide1(`text-xl`), CaseStudySlide2(`text-lg`), RankedCase(`text-2xl`), TypicalCase(`text-2xl`) |
| 5 | 注册号 | 混合 0.875-1.25rem | `.text-l4-sm` 0.875rem | 全部案例 slide |
| 6 | 区域文字 | 混合 0.85-1.125rem | `.text-l4-sm` 0.875rem | 全部案例 slide |
| 7 | "影响水量"标签 | 0.75rem / 1rem | `.text-l4-xs` 0.75rem | WaterVolume, TypicalOverview, RankedCase, TypicalCase |
| 8 | 水量大字 | 3.5/5.8 vs 3/4.8rem | 统一 `text-[3.5rem] lg:text-[5.8rem]` | RankedCaseDetailSlide, TypicalCaseDetailSlide |
| 9 | EndSlide 副标题 | `text-3xl` 1.875rem | `.text-l2` 1.18-1.45rem | EndSlide |

### 详情页处理

- 正文用 `.text-l4`（1rem），面板加 `padding` 补偿，不放大字号
- 水量大字保持 L3-hero（1.875rem）
- 户名用 `.text-l3-hero`（1.875rem），保持详情页视觉锚点
- 注册号/区域/地址用 `.text-l4-sm`（0.875rem）
- "情况说明"/"处理状态"标签用 `.text-l4-sm`，正文用 `.text-l4`

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/app/globals.css` | 新增 `.text-l1-hero` 至 `.text-l4-xs` 共 9 个语义类 |
| `src/components/slides/CoverSlide.tsx` | 无需改（已用 `.fluid-heading-xl`） |
| `src/components/slides/EndSlide.tsx` | 副标题 `text-3xl` → `.text-l2` |
| `src/components/slides/CaseStudySlide1.tsx` | 户名 `text-2xl` → `.text-l3`，描述 `text-xl` → `.text-l4`，注册号 `text-lg` → `.text-l4-sm`，区域 `text-base` → `.text-l4-sm` |
| `src/components/slides/CaseStudySlide2.tsx` | 户名 `text-2xl` → `.text-l3`，描述 `text-lg` → `.text-l4`，注册号 `text-lg` → `.text-l4-sm` |
| `src/components/slides/RankedCaseDetailSlide.tsx` | 户名 `text-3xl` → `.text-l3`，描述 `text-2xl` → `.text-l4`，处理状态 `text-xl` → `.text-l4`，注册/区域 `text-xl` → `.text-l4-sm`，地址 `text-lg` → `.text-l4-sm`，水量统一 |
| `src/components/slides/TypicalCaseDetailSlide.tsx` | 同 RankedCaseDetailSlide |
| `src/components/slides/WaterVolumeSlide.tsx` | 户名 `.case-name` → `.text-l3-sm`，区域 `.case-area` → `.text-l4-sm`，注册号 `text-sm` → `.text-l4-sm`，"影响水量" `text-xs` → `.text-l4-xs` |
| `src/components/slides/TypicalCaseOverviewSlide.tsx` | 同 WaterVolumeSlide |
| `src/components/slides/ProblemTypeSlide.tsx` | 类型名 `.type-name` → `.text-l3-sm`，行号 `text-lg` → `.text-l3`，数量 `text-base` → `.text-l3-sm`，百分比 `text-sm` → `.text-l4-sm`，水量影响 `text-sm` → `.text-l4-sm` |
| `src/components/slides/AgendaSlide.tsx` | 条目标题 `text-2xl` → `.text-l3`，描述 `text-lg` → `.text-l4` |
| `src/components/InsightGrid.tsx` | insight-title `.text-l3`，insight-desc `.text-l4`（通过 CSS 类映射） |
| `src/app/globals.css` | `.insight-title` 字号改为 1.15rem（已是），`.insight-desc` 字号改为 1rem（已是），`.type-name` 字号改为 1rem → `.text-l3-sm` |

### 验收标准

- CaseStudySlide1 和 CaseStudySlide2：户名、注册号、描述、区域字号完全一致
- 第五章和第六章：卡片标题 `.text-l3`、描述 `.text-l4` 一致
- 数据概览页和案例概览页：户名 `.text-l3-sm`、注册号 `.text-l4-sm` 一致
- 所有页面的同类元素字号无明显跳跃

---

## Phase 3：PDF / 打印闭环

### 3.1 PDF 图片链路

当前状态：图片等待逻辑已重写（`waitForFunction` + `img.decode()` + 验证日志 + 2s settle）。

验证步骤：
1. 启动 dev server → 工作台发布 → 调用 `/api/workstation/generate-pdf`
2. 检查文件大小（含图片 > 100KB，空白 < 20KB）
3. 检查 `console.warn` 日志是否有 "images did not load" 警告
4. 如仍有空白，增加 `page.waitForTimeout(3000)` 兜底

### 3.2 打印分页

当前状态：三个 print 页面 CSS 已统一修复。

验证步骤：
1. 打开 `/print` → 浏览器打印预览 → 确认每页内容完整
2. 打开 `/reports/[period]/print` → 同上
3. 对比网页版和打印版内容一致性

### 3.3 WYSIWYG

目标：网页内容 = 打印/PDF 输出（不含交互元素）。

实现方式：
- 打印版 CSS 通过 `!important` 覆盖网页版样式
- `PrintPresentation` 复用相同 slide 组件，`printMode` prop 调整行为
- `CasePhotoGallery` 在 printMode 下 `eager` + `decoding="sync"`

### 涉及文件

| 文件 | 修改内容 |
|------|----------|
| `src/lib/workstation.ts` | PDF 生成逻辑（已修改，需运行时验证） |
| `src/app/print/page.tsx` | 打印 CSS（已修改） |
| `src/app/reports/[period]/print/page.tsx` | 打印 CSS（已修改） |
| `src/app/api/workstation/snapshot-print/page.tsx` | 打印 CSS（已修改） |
| `src/components/AutoPrint.tsx` | 自动打印组件（已新建） |
| `src/components/CasePhotoGallery.tsx` | `decoding` 属性（已修改） |

---

## Phase 4：最终交接

### 4.1 验收清单

| 检查项 | 验证方式 | 预期结果 |
|--------|----------|----------|
| 工作台 5 步流程 | 逐个执行 | 每步状态正确、按钮文案正确 |
| 演示稿预览 | `/presentation` | 所有 slide 正常、翻页流畅 |
| 字号一致性 | 对比 CaseStudy1/2、第五/六章 | 同类元素字号统一 |
| PDF 导出 | 工作台生成 PDF | 图片非空白、排版正确 |
| 打印版 | `/print` → 打印预览 | 分页正确、内容完整 |
| 归档页 | `/reports` | 列表正常、PDF 下载可用 |
| 已发布页 | `/reports/[period]` | 只读展示、无编辑入口 |

### 4.2 交接文档

输出 `HANDOVER.md`：
- 项目概述（技术栈、目录结构）
- 数据流（飞书 → 本地 → AI → 发布 → PDF）
- 环境变量说明
- 常见操作（新增汇报、重新发布、回滚）
- 已知限制

### 4.3 仓库清理

- 确认 `.env`、`node_modules`、`.next` 在 `.gitignore`
- 确认 `data/published-reports/` 无敏感信息
- 确认无调试代码残留

---

## 执行顺序

1. **Phase 2 先行** — 字号层级体系是基础，其他 phase 的改动可能引用新类名
2. **Phase 1 跟进** — 工作台产品化依赖 Phase 2 的类名体系
3. **Phase 3 验证** — PDF/打印链路已大部分修复，需运行时验证
4. **Phase 4 收尾** — 验收、文档、清理
