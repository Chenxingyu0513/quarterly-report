# 公开归档模式

## 触发条件

```typescript
// src/lib/archive-config.ts
export const isPublicArchive = !!process.env.VERCEL;
```

当 `process.env.VERCEL` 存在时（Vercel 部署环境自动注入），启用公开归档模式。

## 允许访问的路由

| 路由 | 说明 |
|------|------|
| `/reports` | 汇报归档列表 |
| `/reports/[period]` | 单期汇报详情 |

## 禁用或降级的行为

| 路由/功能 | 行为 |
|-----------|------|
| `/` | 307 重定向到 `/reports` |
| `/ai-review` | 307 重定向到 `/reports` |
| `/presentation` | 307 重定向到 `/reports` |
| `/reports/[period]/print` | 307 重定向到 `/reports/[period]` |
| `/api/*` | 返回 404 |
| PDF 下载按钮 | 隐藏 |
| 打印按钮 | 隐藏 |
| 现场图片区域 | 显示降级文案："当前公开版仅提供文字归档，现场图片未公开展示。" |

## Vercel 部署文件排除

Vercel 公开归档部署会排除 PDF 和现场图片大文件（通过 `.vercelignore`）：

- `data/published-reports/*/images/` — 现场图片（约 91MB）
- `data/published-reports/*/*.pdf` — PDF 文件（约 135MB）

公开站仅展示文字、统计数据、图表和 AI 洞察。

## 本地模拟命令

```bash
# 构建
VERCEL=1 npm run build

# 启动
VERCEL=1 npm run start
```

## 架构说明

- **Client Component 不直接读取 `process.env.VERCEL`** — 环境变量仅在服务端可用
- **业务代码统一使用 `isPublicArchive`** — 不使用 `isVercel` 等平台相关命名
- **`archive-config.ts` 仅服务端使用** — 有 `server-only` 守卫，Client Component 无法导入
- **Context 传递** — `isPublicArchive` 通过 `ReportDataProvider` 传递，Client Component 通过 `useIsPublicArchive()` hook 获取

## 相关文件

| 文件 | 职责 |
|------|------|
| `src/lib/archive-config.ts` | 服务端配置，导出 `isPublicArchive` |
| `src/proxy.ts` | 路由拦截，公开归档模式下禁用工作台路由和 API |
| `src/data/report-context.tsx` | Context 传递 `isPublicArchive`，提供 `useIsPublicArchive()` hook |
| `src/components/CasePhotoGallery.tsx` | 图片区域降级显示 |
| `src/app/reports/page.tsx` | 隐藏 PDF 下载按钮 |
| `src/app/reports/[period]/page.tsx` | 隐藏 PDF/打印按钮 |
