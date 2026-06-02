# 四阶段升级实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 统一演示稿字号层级、强化工作台视觉、验证 PDF/打印链路、完成交接

**架构：** 在 globals.css 中定义 9 个语义字号类（L1-hero 至 L4-xs），逐个 slide 组件替换散落的 Tailwind 字号类；工作台增加区块背景和摘要样式强化；PDF/打印链路做运行时验证；最后输出交接文档。

**技术栈：** Next.js 16, React 19, Tailwind CSS v4, CSS custom properties

---

## Phase 2：字号层级体系（先行）

### 任务 1：在 globals.css 中新增语义字号类

**文件：**
- 修改：`src/app/globals.css`

- [ ] **步骤 1：在 `@theme inline` 块之后、`* { box-sizing }` 之前，添加 9 个语义字号类**

```css
/* ── 语义字号层级 ── */
.text-l1-hero {
  font-size: clamp(3rem, 5vw, 5.9rem);
  font-weight: 780;
  line-height: 0.9;
  letter-spacing: -0.07em;
}

.text-l1 {
  font-size: clamp(3.4rem, 5.2vw, 5.9rem);
  font-weight: 760;
  line-height: 0.98;
  letter-spacing: -0.035em;
}

.text-l2 {
  font-size: clamp(1.18rem, 1.45vw, 1.45rem);
  font-weight: 600;
  line-height: 1.65;
}

.text-l3-hero {
  font-size: 1.875rem;
  font-weight: 700;
  line-height: 1.2;
}

.text-l3 {
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.4;
}

.text-l3-sm {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
}

.text-l4 {
  font-size: 1rem;
  font-weight: 400;
  line-height: 1.7;
}

.text-l4-sm {
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.5;
}

.text-l4-xs {
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.4;
}
```

- [ ] **步骤 2：运行 lint 验证无语法错误**

运行：`npm run lint`
预期：0 errors

---

### 任务 2：更新 CaseStudySlide1.tsx 字号

**文件：**
- 修改：`src/components/slides/CaseStudySlide1.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

读取文件，找到以下元素：
- 户名：`text-2xl` → `.text-l3`
- 描述正文：`text-xl` → `.text-l4`
- 注册号：`text-lg` → `.text-l4-sm`
- 区域：`text-base` → `.text-l4-sm`

- [ ] **步骤 2：逐个替换**

对每个元素，将 Tailwind 字号类替换为语义类。例如：
- `className="text-2xl font-bold"` → `className="text-l3"`
- `className="text-xl text-text-secondary"` → `className="text-l4 text-text-secondary"`
- `className="text-lg"` → `className="text-l4-sm"`
- `className="text-base"` → `className="text-l4-sm"`

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 3：更新 CaseStudySlide2.tsx 字号

**文件：**
- 修改：`src/components/slides/CaseStudySlide2.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

找到以下元素：
- 户名：`text-2xl` → `.text-l3`
- 描述正文：`text-lg` → `.text-l4`
- 注册号：`text-lg` → `.text-l4-sm`

- [ ] **步骤 2：逐个替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 4：更新 RankedCaseDetailSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/RankedCaseDetailSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

找到以下元素：
- 户名：`text-3xl` → `.text-l3-hero`（保持详情页视觉锚点）
- 水量大字：`text-[3.5rem] lg:text-[5.8rem]` — 保持不变（已是统一值）
- "吨"单位：`text-3xl` → `.text-l3-hero`
- 注册号+区域：`text-xl` → `.text-l4-sm`
- 安装地址：`text-lg` → `.text-l4-sm`
- "影响水量"标签：`text-base` → `.text-l4-xs`
- "情况说明"标签：`text-sm` → `.text-l4-sm`
- 描述正文：`text-2xl` → `.text-l4`
- "处理状态"标签：`text-sm` → `.text-l4-sm`
- 处理状态正文：`text-xl` → `.text-l4`

- [ ] **步骤 2：逐个替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 5：更新 TypicalCaseDetailSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/TypicalCaseDetailSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

与 RankedCaseDetailSlide 相同的替换规则：
- 户名：`text-3xl` → `.text-l3-hero`
- 水量大字：`text-[3rem] lg:text-[4.8rem]` → `text-[3.5rem] lg:text-[5.8rem]`（统一为 RankedCase 的值）
- "吨"单位：`text-3xl` → `.text-l3-hero`
- 注册号+区域：`text-xl` → `.text-l4-sm`
- 安装地址：`text-lg` → `.text-l4-sm`
- "影响水量"标签：`text-base` → `.text-l4-xs`
- "情况说明"标签：`text-sm` → `.text-l4-sm`
- 描述正文：`text-2xl` → `.text-l4`
- "处理状态"标签：`text-sm` → `.text-l4-sm`
- 处理状态正文：`text-xl` → `.text-l4`
- 区域（footer）：`text-lg` → `.text-l4-sm`

- [ ] **步骤 2：逐个替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 6：更新 WaterVolumeSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/WaterVolumeSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

找到以下元素：
- 户名：使用 `.case-name` CSS 类 → 替换为 `.text-l3-sm`
- 注册号：`text-sm` → `.text-l4-sm`
- 区域：使用 `.case-area` CSS 类 → 替换为 `.text-l4-sm`
- "影响水量"标签：`text-xs` → `.text-l4-xs`
- 水量值：使用 `.case-water` CSS 类 — 保持不变（1.25rem，概览卡片专用）
- 排名数字：`text-3xl` → `.text-l3-hero`

- [ ] **步骤 2：逐个替换**

注意：`.case-name` 和 `.case-area` 是 CSS 类名，需要在 className 中直接替换为语义类。

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 7：更新 TypicalCaseOverviewSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/TypicalCaseOverviewSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

与 WaterVolumeSlide 相同的替换规则：
- 户名：`.case-name` → `.text-l3-sm`
- 注册号：`text-sm` → `.text-l4-sm`
- 区域：`.case-area` → `.text-l4-sm`
- "影响水量"标签：`text-xs` → `.text-l4-xs`
- 排名数字：`text-3xl` → `.text-l3-hero`

- [ ] **步骤 2：逐个替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 8：更新 ProblemTypeSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/ProblemTypeSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

找到以下元素：
- 行号：`text-lg` → `.text-l3`
- 类型名：`.type-name` CSS 类 → 替换为 `.text-l3-sm`（或修改 `.type-name` 的字号定义）
- 数量：`text-base` → `.text-l3-sm`
- 百分比：`text-sm` → `.text-l4-sm`
- 水量影响：`text-sm` → `.text-l4-sm`

- [ ] **步骤 2：逐个替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 9：更新 AgendaSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/AgendaSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

找到以下元素：
- 条目标题：`text-2xl` → `.text-l3`
- 条目描述：`text-lg` → `.text-l4`
- 条目数字：`text-5xl` — 保持不变（目录页序号有特殊视觉需求）

- [ ] **步骤 2：逐个替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 10：更新 EndSlide.tsx 字号

**文件：**
- 修改：`src/components/slides/EndSlide.tsx`

- [ ] **步骤 1：读取文件，定位需要替换的字号类**

找到以下元素：
- 副标题：`text-3xl` → `.text-l2`

- [ ] **步骤 2：替换**

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 11：更新 InsightGrid.tsx 和 globals.css 中的 insight/type 类

**文件：**
- 修改：`src/app/globals.css`（`.insight-title`、`.insight-desc`、`.type-name`）
- 修改：`src/components/InsightGrid.tsx`

- [ ] **步骤 1：在 globals.css 中更新 `.insight-title` 字号**

当前 `.insight-title` 字号为 `1.15rem`，已经是 `.text-l3` 的值，无需修改字号。但可以将 `.insight-title` 的 font-weight 确认为 700。

- [ ] **步骤 2：在 globals.css 中更新 `.type-name` 字号**

当前 `.type-name` 字号为 `1rem`，已经是 `.text-l3-sm` 的值。确认 font-weight 为 700。

- [ ] **步骤 3：在 InsightGrid.tsx 中确认组件使用正确的 CSS 类**

InsightGrid 的 `insight-title` 和 `insight-desc` 已通过 CSS 类控制字号，无需在 JSX 中修改。

- [ ] **步骤 4：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 12：Phase 2 构建验证

- [ ] **步骤 1：运行完整构建**

运行：`npm run build`
预期：22/22 pages generated, 0 errors

- [ ] **步骤 2：启动 dev server 验证关键页面**

运行：`npm run dev`
验证：
- `/presentation` — 第 4 页（OverviewSlide）metric 卡片正常
- `/presentation` — 第 6 页（ProblemTypeSlide）分段进度条正常
- `/presentation` — CaseStudySlide1 和 Slide2 户名、描述字号一致
- `/presentation` — RootCauseSlide / ImprovementSlide 卡片正常
- `/presentation` — EndSlide 副标题字号合理

---

## Phase 1：工作台产品化

### 任务 13：强化工作台步骤结果摘要

**文件：**
- 修改：`src/app/page.tsx`

- [ ] **步骤 1：读取 StepCard 组件中的结果摘要部分**

定位 `StepCard` 组件中 `step.details` 的渲染代码。

- [ ] **步骤 2：修改成功状态摘要样式**

将：
```
bg-emerald-500/8 ... ring-1 ring-emerald-500/10
```
改为：
```
bg-emerald-500/12 ... ring-1 ring-emerald-500/18
```

将 padding 从 `py-2` 改为 `py-2.5`。

在摘要文字前添加状态图标：
- 成功状态：在 `{step.details}` 前加 `<span className="mr-1.5">✓</span>`
- 错误状态：在 `{step.error}` 前加 `<span className="mr-1.5">✗</span>`

- [ ] **步骤 3：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 14：工作台区块视觉分组

**文件：**
- 修改：`src/app/page.tsx`

- [ ] **步骤 1：为流程区添加背景和内边距**

将流程区 `<section>` 包裹在一个带背景的 div 中：
```tsx
<section className="mb-10 rounded-2xl bg-bg-panel/30 p-6">
```

- [ ] **步骤 2：为工具区添加背景**

将工具区 `<section>` 改为：
```tsx
<section className="mb-10 rounded-2xl bg-bg-panel/20 p-6">
```

- [ ] **步骤 3：将归档区间距从 `mb-8` 改为 `mb-10`**

- [ ] **步骤 4：为流程区步骤卡片添加左侧色条**

在 `StepCard` 组件的最外层 div 上添加 `border-l-2 border-accent/30`：
```tsx
<div className={`ws-step-card border-l-2 border-accent/30 ${...}`}>
```

- [ ] **步骤 5：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 15：工作台文字配色微调

**文件：**
- 修改：`src/app/page.tsx`

- [ ] **步骤 1：将步骤描述文字从 `text-text-muted` 改为 `text-text-secondary`**

定位 `StepCard` 组件中的描述文字：
```tsx
<div className="mt-0.5 text-[0.85rem] leading-relaxed text-text-muted">
```
改为：
```tsx
<div className="mt-0.5 text-[0.85rem] leading-relaxed text-text-secondary">
```

- [ ] **步骤 2：运行 lint 验证**

运行：`npm run lint`
预期：0 errors

---

### 任务 16：Phase 1 构建验证

- [ ] **步骤 1：运行完整构建**

运行：`npm run build`
预期：0 errors

- [ ] **步骤 2：启动 dev server 验证工作台**

验证：
- 三个区块有明显的背景差异
- 步骤描述文字对比度提升
- 成功/错误摘要有图标和更明显的底色

---

## Phase 3：PDF / 打印闭环验证

### 任务 17：PDF 图片链路验证

**文件：**
- 可能修改：`src/lib/workstation.ts`（如验证发现问题）

- [ ] **步骤 1：启动 dev server**

运行：`npm run dev`

- [ ] **步骤 2：在工作台执行发布流程**

打开工作台 → 点击"立即发布" → 等待发布完成

- [ ] **步骤 3：调用 PDF 生成 API**

打开 `/api/reports/[slug]/pdf` → 等待 PDF 下载

- [ ] **步骤 4：检查 PDF 文件**

- 文件大小：含图片应 > 100KB
- 打开 PDF：确认图片非空白
- 检查 dev server 控制台是否有 `[PDF] N images did not load` 警告

- [ ] **步骤 5：如有问题，增加兜底等待时间**

在 `src/lib/workstation.ts` 的 `generatePdfFromSnapshot` 中，将 `page.waitForTimeout(2000)` 增加到 `page.waitForTimeout(3000)`

---

### 任务 18：打印页分页验证

- [ ] **步骤 1：打开 `/print` 页面**

- [ ] **步骤 2：触发浏览器打印预览（Ctrl+P）**

验证：
- 每页内容完整，不被裁切
- 无空白页
- 图片正常显示

- [ ] **步骤 3：打开 `/reports/[slug]/print` 页面**

- [ ] **步骤 4：重复打印预览验证**

- [ ] **步骤 5：如有分页问题，调整 `.print-slide` 的 `page-break` 样式**

---

## Phase 4：最终交接

### 任务 19：编写 HANDOVER.md

**文件：**
- 创建：`HANDOVER.md`

- [ ] **步骤 1：编写项目概述**

```markdown
# 质控抄收工作季度汇报 — 项目交接

## 技术栈
- Next.js 16 (App Router, Turbopack)
- React 19
- Tailwind CSS v4
- TypeScript
- Playwright (PDF 生成)
- DeepSeek API (AI 内容生成)
- 飞书多维表格 (数据源)

## 目录结构
- `src/app/` — 页面路由
- `src/components/` — React 组件
- `src/components/slides/` — 演示稿幻灯片组件
- `src/lib/` — 业务逻辑
- `src/data/` — 数据文件（TypeScript 模块）
- `data/published-reports/` — 已发布快照
```

- [ ] **步骤 2：编写数据流说明**

```markdown
## 数据流
1. 飞书多维表格 → `/api/workstation/sync` → `src/data/quality-issues.ts`
2. 工作台选择案例 → `src/data/report-meta.ts`
3. AI 生成 → `/api/workstation/generate-ai-draft` → `src/data/ai-insights.ts`
4. AI 确认 → `/ai-review` 页面 → 写入正式内容
5. 发布 → `/api/workstation/publish` → `data/published-reports/[slug]/`
6. PDF → `/api/reports/[slug]/pdf` → Playwright 渲染
```

- [ ] **步骤 3：编写环境变量说明**

```markdown
## 环境变量（.env）
- `FEISHU_APP_ID` / `FEISHU_APP_SECRET` — 飞书应用凭据
- `FEISHU_APP_TOKEN` — 多维表格 app_token
- `FEISHU_TABLE_ID` — 多维表格 table_id
- `DEEPSEEK_API_KEY` — DeepSeek API 密钥
- `WORKSTATION_TOKEN` — 工作台访问密码
```

- [ ] **步骤 4：编写常见操作**

```markdown
## 常见操作
### 新增一期汇报
1. 在飞书多维表格中录入新案例
2. 打开工作台 → 执行"数据准备"
3. 在"案例选择"中筛选本期案例
4. 执行"AI 初稿生成" → "AI 内容确认"
5. 点击"立即发布"

### 重新发布
1. 打开工作台 → 点击"重新发布"
2. 确认覆盖 → 自动生成新快照

### 回滚
1. 打开工作台 → 归档管理 → 点击"回滚上一版"
```

- [ ] **步骤 5：运行 lint 验证无敏感信息泄露**

---

### 任务 20：仓库清理检查

- [ ] **步骤 1：确认 `.gitignore` 包含必要条目**

检查 `.gitignore` 是否包含：
```
.env
node_modules
.next
.superpowers
```

- [ ] **步骤 2：检查无调试代码残留**

运行：`grep -r "console.log\|debugger" src/ --include="*.ts" --include="*.tsx" | grep -v "console.warn"`
预期：无结果或仅有合理的日志

- [ ] **步骤 3：检查 `data/published-reports/` 无敏感信息**

确认目录下的 JSON 文件不包含密码、API 密钥等敏感信息。

---

## 执行顺序

```
Phase 2 (任务 1-12) → Phase 1 (任务 13-16) → Phase 3 (任务 17-18) → Phase 4 (任务 19-20)
```

Phase 2 先行因为它是基础（新增 CSS 类），Phase 1 的工作台不依赖 Phase 2 的类名但放在一起更合理。Phase 3 是验证性质。Phase 4 收尾。
