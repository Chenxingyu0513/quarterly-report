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
- `src/app/` — 页面路由（App Router）
- `src/components/` — React 组件
- `src/components/slides/` — 演示稿幻灯片组件
- `src/lib/` — 业务逻辑（workstation.ts 等）
- `src/data/` — 数据文件（TypeScript 模块）
- `data/published-reports/` — 已发布快照（JSON）
- `docs/` — 文档（设计规格、QA、部署指南等）

## 数据流
1. 飞书多维表格 → `/api/workstation/sync` → `src/data/quality-issues.ts`（案例原始数据）
2. 工作台选择案例 → `src/data/report-meta.ts`（期次、部门、纳入/排除状态）
3. AI 初稿生成 → `/api/workstation/generate-ai-draft` → `src/data/ai-insights-draft.ts`（草稿数据源）
4. AI 内容确认 → `/ai-review` 页面编辑 → 写入 `src/data/ai-insights.ts`（正式 AI 内容）
5. 发布 → `/api/workstation/publish` → 从正式 AI 内容和纳入案例生成快照 → `data/published-reports/[slug]/`（report.json + ai-insights.json + meta.json + images/ + report.pdf）
6. PDF → `/api/reports/[slug]/pdf` → Playwright 渲染

## 环境变量（.env）
- `FEISHU_APP_ID` / `FEISHU_APP_SECRET` — 飞书应用凭据
- `FEISHU_APP_TOKEN` — 多维表格 app_token
- `FEISHU_TABLE_ID` — 多维表格 table_id
- `DEEPSEEK_API_KEY` — DeepSeek API 密钥
- `WORKSTATION_PASSWORD` — 工作台访问密码
- `AUTH_SECRET` — Cookie 签名密钥（生产环境必须）
- `PUBLISH_BASE_URL` — 公网访问地址（生产环境必须，用于 PDF 生成）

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
2. 自动恢复到上一个备份版本

### 下载 PDF
- 工作台归档管理区 → 点击"下载 PDF"
- 或直接访问 `/api/reports/[slug]/pdf`

## 字号层级体系
演示稿使用统一的语义字号类（定义在 `globals.css`）：
- `.text-l1-hero` — 封面/结尾大标题
- `.text-l1` — 章节页主标题
- `.text-l2` — 副标题
- `.text-l3-hero` — 数据突出数字
- `.text-l3` — 卡片主标题
- `.text-l3-sm` — 紧凑卡片标题
- `.text-l4` — 正文描述
- `.text-l4-sm` — 辅助信息
- `.text-l4-xs` — 最小标注

新增或修改 slide 时，必须使用这些语义类，不要在组件中直接写 Tailwind 字号类。

## 已知限制
- PDF 图片依赖本地文件路径，公网部署需确认图片 API 可访问
- 打印分页在内容密集的 slide（如 ProblemTypeSlide）可能需要手动调整
- AI 内容生成依赖 DeepSeek API 可用性
- 飞书数据同步需要有效的飞书应用凭据
