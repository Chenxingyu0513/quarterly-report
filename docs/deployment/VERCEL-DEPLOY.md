# Vercel 零成本部署说明

## 部署内容

Vercel 只部署静态公开归档，不部署完整工作台。

```text
本地工作台
  同步 -> 审核 -> AI -> 发布 -> PDF -> 门禁
                                |
                                v
data/published-reports/
                                |
                                v
scripts/prepare-public-archive.mjs
                                |
                                v
public-archive-dist/ -> GitHub -> Vercel 静态 CDN
```

## 本地检查

```bash
npm run release:check
npm run archive:build
npm run test:e2e:archive
```

本地预览：

```bash
node scripts/serve-public-archive.mjs
```

访问 `http://127.0.0.1:4173/reports/`。

## Vercel 控制台

1. 从 GitHub 导入仓库。
2. 选择 Hobby 方案。
3. 不添加业务环境变量。
4. 不添加数据库或 Blob。
5. 不启用 Pro 试用。
6. 保持仓库根目录为项目根目录。
7. 部署后检查 Build 日志确认执行：

```text
node scripts/prepare-public-archive.mjs
```

8. 检查 Functions 页面为空。

## 费用边界

- 构建仅使用 Node.js 标准库。
- 部署产物约 25.64 MB。
- 单个 PDF 约 15.15 MB，低于 100 MB 静态文件限制。
- 不使用 Vercel Function、数据库、Blob 或图片优化。
- 使用默认 `vercel.app` 域名，不购买自定义域名。

## 回滚

Vercel 每次部署对应一个 Git 提交。出现问题时，在 Deployments 页面将上一个通过验收的部署提升为 Production。

## 隐私边界

静态站没有登录保护。正式部署前必须确认报告中的客户名称、登记编号、地址、图片和 PDF 可以通过公网 URL 访问。
