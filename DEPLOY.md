# 部署指南

> **当前零成本发布目标：Vercel 只读静态归档。** 请优先阅读
> `docs/deployment/VERCEL-DEPLOY.md`。本文件下方的环境变量、Docker 和完整
> 工作台部署内容仅用于本地运行或未来自托管，不适用于当前 Vercel 发布。

## 环境变量

### 必须配置

| 变量 | 说明 | 示例 |
|------|------|------|
| `WORKSTATION_PASSWORD` | 工作台登录口令 | `your-strong-password` |
| `AUTH_SECRET` | Cookie HMAC 签名密钥（生产环境必须，不可降级） | `random-64-char-hex` |
| `PUBLISH_BASE_URL` | 发布时 Playwright 生成 PDF 的访问地址（生产环境必须） | `https://report.example.com` |

### 按需配置

| 变量 | 说明 | 何时需要 |
|------|------|---------|
| `FEISHU_APP_ID` | 飞书应用 App ID | 数据同步 |
| `FEISHU_APP_SECRET` | 飞书应用 App Secret | 数据同步 |
| `FEISHU_APP_TOKEN` | 飞书多维表格 app_token | 数据同步 |
| `FEISHU_TABLE_ID` | 飞书多维表格 table_id | 数据同步 |
| `DEEPSEEK_API_KEY` | DeepSeek API 密钥 | AI 草稿生成 |

### 生成 AUTH_SECRET

```bash
openssl rand -hex 32
```

## 本地部署

### 方式一：Docker Compose（推荐）

```bash
# 1. 配置环境变量
cp .env.example .env
# 编辑 .env 填入 WORKSTATION_PASSWORD、AUTH_SECRET、PUBLISH_BASE_URL=http://localhost:3000

# 2. 创建数据目录
mkdir -p data/published-reports data/backups data/runtime

# 3. 构建
docker compose build

# 4. 启动
docker compose up -d

# 5. 验证迁移
docker compose logs app | grep -i "migration"
# 应显示 "No pending migrations to apply" 或迁移成功消息

# 6. 验证健康检查
curl http://localhost:3000/api/health
# → {"status":"healthy","checks":{"database":"ok","data_dir":"ok","disk_writable":"ok",...}}

# 7. 验证 Chromium（PDF 生成需要）
docker compose exec app npx playwright install chromium --with-deps
# 应显示 Chromium 已安装或安装成功

# 8. 验证数据持久化
docker compose down && docker compose up -d
curl http://localhost:3000/api/health
# 重启后数据（已发布汇报、运行时状态）不应丢失
```

### Docker 构建与启动验收清单

构建镜像后逐项验证：

1. **构建成功**: `docker compose build` 退出码 0
2. **容器启动日志含迁移**: `docker compose logs app | grep -i "migration"`
3. **健康检查 200 JSON**: `curl http://localhost:3000/api/health`
4. **Chromium 生成 PDF**: 在工作台发布汇报后检查 PDF 正常生成
5. **重启后数据不丢**: `docker compose down && docker compose up -d`

### 方式二：手动启动

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 填入真实值

# 3. 安装 Playwright 浏览器（PDF 生成需要）
npx playwright install chromium --with-deps

# 4. 启动开发服务器
npm run dev
```

访问 `http://localhost:3000` 进入工作台。

## 公网部署

### 1. 构建

```bash
npm run build
```

### 2. 配置生产环境变量

```bash
# 必须显式配置以下变量，否则启动时报错
export WORKSTATION_PASSWORD="your-strong-password"
export AUTH_SECRET="$(openssl rand -hex 32)"
export PUBLISH_BASE_URL="https://your-domain.com"
```

### 3. 启动

```bash
npm start
```

### 4. 反向代理（Nginx 示例）

```nginx
server {
    server_name report.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 访问边界

| 路由 | 访问权限 | 说明 |
|------|---------|------|
| `/reports` | 公开 | 归档首页 |
| `/reports/[slug]` | 公开 | 已发布汇报详情 |
| `/api/reports/[slug]/images/*` | 公开 | 快照图片 |
| `/api/reports/[slug]/pdf` | 公开 | PDF 下载 |
| `/login` | 公开 | 登录页 |
| `/api/auth/*` | 公开 | 登录/登出 API |
| `/` (工作台) | 需登录 | 内部工作台 |
| `/presentation` | 需登录 | 演示预览 |
| `/ai-review` | 需登录 | AI 内容编辑 |
| `/api/workstation/*` | 需登录 | 内部 API |

## 首次启动流程

1. 配置 `.env`（至少 `WORKSTATION_PASSWORD` + `AUTH_SECRET`）
2. `npm run build && npm start`
3. 访问 `/`，输入口令登录
4. 执行"数据准备"同步飞书数据
5. 筛选案例、生成 AI 草稿、确认内容
6. 点击"发布汇报"，等待验收通过
7. 访问 `/reports` 确认归档页正常

## 常见故障

### 生产环境启动报错 "AUTH_SECRET 未配置"

生产环境（`NODE_ENV=production`）下 `AUTH_SECRET` 必须显式设置，不可降级到 `WORKSTATION_PASSWORD`。

### 生产环境发布报错 "PUBLISH_BASE_URL 未配置"

生产环境下 `PUBLISH_BASE_URL` 必须显式设置，用于 Playwright 访问本服务生成 PDF。

### PDF 生成失败

- 确认 `PUBLISH_BASE_URL` 指向的服务正在运行
- 确认 Playwright 浏览器已安装：`npx playwright install chromium --with-deps`
- 确认该地址可从服务器本机访问

### 发布后图片不显示

- 检查 `data/published-reports/[slug]/images/` 目录是否存在图片文件
- 图片在发布时从飞书下载并快照，不依赖飞书代理

### Cookie 过期

Cookie 有效期 24 小时。过期后需重新登录。

## 备份与回滚策略

### 备份保留

每次覆盖发布（同一 slug 重发）时，系统自动将上一版本保存为 `.bak-[slug]` 目录。

- 备份目录：`data/published-reports/.bak-[slug]/`
- 备份内容：完整的上一版快照（report.json、ai-insights.json、meta.json、images/、report.pdf）
- 保留策略：保留最近一版备份，新发布时自动替换

### 回滚操作

方式一：工作台回滚（推荐）

在工作台的归档统计区域，如果存在备份，会显示"回滚上一版"按钮。点击后确认即可回滚。

方式二：API 回滚

```bash
curl -X POST http://localhost:3000/api/workstation/rollback \
  -H "Content-Type: application/json" \
  -d '{"slug": "2026-q1"}'
```

### 长期存储

- `data/published-reports/` 目录应纳入定期备份
- 快照为自包含 JSON + 图片，不依赖外部服务
- PDF 文件随快照一起存储

## 缓存策略

| 资源 | Cache-Control | 说明 |
|------|--------------|------|
| 快照图片 | `public, max-age=31536000, immutable` | 内容不可变，永久缓存 |
| PDF 文件 | `private, max-age=3600` | 用户下载，1 小时缓存 |
| 静态资源 | Next.js 默认 | `/_next/static/` 自动处理 |

## OG 图片

当前未生成专用 OG 图片。分享时使用 `title` + `description` 文本元数据。

如需 OG 图片，可后续接入 `@vercel/og` 或 Screenshot API 为每期汇报自动生成。
