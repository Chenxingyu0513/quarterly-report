# Vercel 零成本只读归档执行计划

日期：2026-06-07
状态：代码实现与本地验收完成，待 GitHub 推送和 Vercel 首次部署

## 项目边界

- 完整工作台继续在本地运行。
- 飞书同步、案例确认、AI 生成、知识库、PDF 生成均不部署到云端。
- Vercel 只发布经过门禁的静态 HTML、JSON、图片和 PDF。
- Vercel 构建不安装项目依赖，不生成 Serverless Function。
- 不需要数据库、Volume、Chromium、业务密钥或付费 Railway 服务。

## 已完成

1. 修复 PDF 第 4 页水量状态统计缺失。
2. 建立统一统计归一化逻辑，旧归档可从案例明细重算。
3. 发布门禁新增统计完整性校验。
4. 新增 `scripts/prepare-public-archive.mjs` 静态归档生成器。
5. 生成器只复制正式归档，排除临时目录和备份。
6. 图片 URL 从内部 API 改写为静态 CDN 路径。
7. 生成 SHA256 文件清单、归档索引和体积统计。
8. 新增独立静态首页、报告详情页、打印页、移动端布局。
9. Vercel 改为纯静态输出目录 `public-archive-dist`。
10. 新增静态归档单元测试和 Playwright E2E。
11. 重新生成 2026 年第一季度 PDF，42 页、15.15 MB。

## 发布流程

1. 本地完成同步、AI 审核和正式发布。
2. 运行 `npm run release:check`。
3. 运行 `npm run archive:build`。
4. 提交正式归档和代码到 GitHub。
5. 在 Vercel 导入 GitHub 仓库。
6. 选择 Hobby，不开通 Pro，不添加支付方式。
7. Vercel 自动读取根目录 `vercel.json`：
   - Install Command：跳过依赖安装。
   - Build Command：`node scripts/prepare-public-archive.mjs`。
   - Output Directory：`public-archive-dist`。
8. Preview 验收通过后提升为 Production。

## 上线验收

- `/reports/` 可访问。
- `/reports/2026-q1/` 显示 23 个案例和 14/7/2 分类统计。
- 72 张图片全部可访问。
- PDF 可在线打开和下载，大小约 15.15 MB。
- 手机端可正常浏览。
- `/api/workstation/*`、`/login/`、`/settings/` 返回 404。
- Vercel 项目无业务环境变量、无数据库、无函数。

## 风险说明

- Vercel 静态站点是公开 URL，`noindex` 只能阻止常规搜索引擎收录，不能提供访问权限控制。
- 当前报告包含客户名称、登记编号、现场照片等业务信息。正式公开前需由项目所有者确认允许公开。
- Vercel Hobby 官方定位为个人、非商业用途。技术预览可零成本运行；单位长期正式使用需确认平台条款是否可接受。
