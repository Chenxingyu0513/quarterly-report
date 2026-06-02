# 公网部署方案

> 目标：将本地运行的汇报系统升级为可通过公网访问的正式归档站。

---

## 当前方案：Railway + Docker + Persistent Volume

**更新时间：** 2026-06-02

### 为什么选择 Railway

| 问题 | 说明 |
|------|------|
| 文件系统持久化 | Vercel Serverless 是只读文件系统，无法保存发布快照 |
| Playwright 支持 | Vercel 对浏览器自动化支持有限，PDF 生成可能失败 |
| 长期运行进程 | Vercel 是函数即服务，不适合需要持久状态的应用 |

### Railway 的优势

- ✅ 持久卷（Persistent Volume）支持
- ✅ 自定义域名 + 自动 SSL
- ✅ Docker 部署，完全控制运行环境
- ✅ 按使用量计费，适合低流量应用
- ✅ 内置健康检查和自动重启

### 部署文档

详细部署步骤请参考：[RAILWAY-DEPLOY.md](RAILWAY-DEPLOY.md)

---

## 备选方案：传统服务器部署（Nginx + PM2）

以下方案适用于未来需要迁移到自有服务器的场景。

---

## 一、部署形态

### 推荐架构

```
用户浏览器
    ↓
Nginx (反向代理 + SSL)
    ↓
Next.js 生产服务 (PM2 守护)
    ↓
本地文件系统 (data/published-reports/)
```

### 服务器要求

| 项目 | 最低要求 | 推荐 |
|------|---------|------|
| 操作系统 | Windows Server / Linux (Ubuntu 22.04+) | Linux |
| CPU | 2 核 | 4 核 |
| 内存 | 2 GB | 4 GB |
| 磁盘 | 20 GB | 50 GB（含图片快照） |
| Node.js | 18.x | 20.x |
| Nginx | 1.18+ | 最新稳定版 |

### 域名规划

```
your-domain.com/reports              → 归档首页（公开）
your-domain.com/reports/2026-q1      → 已发布汇报（公开）
your-domain.com/reports/2026-q1/pdf  → PDF 下载（公开）
your-domain.com/login                → 登录页（公开）
your-domain.com/                     → 工作台（需登录）
your-domain.com/presentation         → 演示预览（需登录）
your-domain.com/ai-review            → AI 编辑（需登录）
```

---

## 二、部署步骤

### 1. 服务器准备

```bash
# Linux (Ubuntu)
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx curl git

# 安装 Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# 安装 PM2
sudo npm install -g pm2
```

### 2. 项目部署

```bash
# 克隆项目
git clone <your-repo-url> /opt/quarterly-report
cd /opt/quarterly-report/quarterly-report

# 安装依赖
npm install

# 安装 Playwright 浏览器（PDF 生成需要）
npx playwright install chrome --with-deps

# 配置环境变量
cp .env.example .env
# 编辑 .env 填入生产环境值
```

### 3. 环境变量配置

```bash
# .env (生产环境)

# === 必须配置 ===
WORKSTATION_PASSWORD=your-strong-password-here
AUTH_SECRET=<用 openssl rand -hex 32 生成>
PUBLISH_BASE_URL=https://your-domain.com

# === 按需配置（数据同步和 AI 生成时需要）===
FEISHU_APP_ID=cli_xxxxx
FEISHU_APP_SECRET=xxxxx
FEISHU_APP_TOKEN=xxxxx
FEISHU_TABLE_ID=xxxxx
DEEPSEEK_API_KEY=sk-xxxxx

# === 生产环境标识 ===
NODE_ENV=production
```

### 4. 构建与启动

```bash
# 构建
npm run build

# 使用 PM2 启动
pm2 start npm --name "quarterly-report" -- start

# 设置开机自启
pm2 startup
pm2 save
```

### 5. Nginx 配置

```nginx
# /etc/nginx/sites-available/quarterly-report

server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL 证书（使用 Let's Encrypt）
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # 代理到 Next.js
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # 静态资源缓存
    location /_next/static/ {
        proxy_pass http://127.0.0.1:3000;
        expires 365d;
        add_header Cache-Control "public, immutable";
    }

    # 图片快照缓存
    location /api/reports/ {
        proxy_pass http://127.0.0.1:3000;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # 上传限制（PDF 下载）
    client_max_body_size 50M;
}
```

```bash
# 启用站点
sudo ln -s /etc/nginx/sites-available/quarterly-report /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 6. SSL 证书（Let's Encrypt）

```bash
# 安装 Certbot
sudo apt install -y certbot python3-certbot-nginx

# 申请证书
sudo certbot --nginx -d your-domain.com

# 自动续期已自动配置
sudo certbot renew --dry-run
```

---

## 三、访问边界

### 公开路由（无需登录）

| 路由 | 说明 | 缓存策略 |
|------|------|---------|
| `/reports` | 归档首页 | 无缓存 |
| `/reports/[slug]` | 已发布汇报 | 无缓存 |
| `/api/reports/[slug]/pdf` | PDF 下载 | 1 小时 |
| `/api/reports/[slug]/images/*` | 快照图片 | 永久缓存 |
| `/login` | 登录页 | 无缓存 |
| `/api/auth/*` | 登录/登出 API | 无缓存 |

### 内部路由（需登录）

| 路由 | 说明 |
|------|------|
| `/` | 工作台 |
| `/presentation` | 演示预览 |
| `/print` | 打印页 |
| `/ai-review` | AI 内容编辑 |
| `/api/workstation/*` | 内部 API |
| `/api/ai-insights` | AI 内容 API |

### 认证机制

- 使用 HMAC-SHA256 签名的 Cookie
- Cookie 有效期 24 小时
- 生产环境强制要求 `AUTH_SECRET`
- 缺少必须变量时，生产环境明确报错（不降级）

---

## 四、生产环境变量清单

### 必须配置

| 变量 | 说明 | 缺少时行为 |
|------|------|-----------|
| `WORKSTATION_PASSWORD` | 工作台登录口令 | 内部路由返回 500 |
| `AUTH_SECRET` | Cookie 签名密钥 | 生产环境返回 500 |
| `PUBLISH_BASE_URL` | PDF 生成访问地址 | 发布时报错 |

### 按需配置

| 变量 | 说明 | 何时需要 |
|------|------|---------|
| `FEISHU_APP_ID` | 飞书应用 ID | 数据同步 |
| `FEISHU_APP_SECRET` | 飞书应用密钥 | 数据同步 |
| `FEISHU_APP_TOKEN` | 多维表格 token | 数据同步 |
| `FEISHU_TABLE_ID` | 多维表格 ID | 数据同步 |
| `DEEPSEEK_API_KEY` | DeepSeek API 密钥 | AI 生成 |

### 环境变量生成

```bash
# 生成 AUTH_SECRET
openssl rand -hex 32

# 生成强密码
openssl rand -base64 24
```

---

## 五、部署后验证清单

### 公开访问验证

- [ ] `https://your-domain.com/reports` 可正常打开
- [ ] `https://your-domain.com/reports/2026-q1` 可正常打开
- [ ] 已发布页图片正常显示
- [ ] PDF 下载正常
- [ ] 打印页正常（Ctrl+P 预览）
- [ ] `/login` 可正常打开

### 内部访问验证

- [ ] `/` 跳转到登录页
- [ ] 输入正确口令后可进入工作台
- [ ] 错误口令提示"口令错误"
- [ ] 工作台 5 步流程可正常操作
- [ ] `/presentation` 需登录后可访问
- [ ] `/ai-review` 需登录后可访问

### 发布流程验证

- [ ] 工作台执行"数据准备"正常
- [ ] "AI 初稿生成"正常
- [ ] "发布汇报"正常
- [ ] 发布后 `/reports` 显示新期次
- [ ] 已发布页内容冻结，不受后续修改影响

### 安全验证

- [ ] 未登录时访问 `/` 跳转到 `/login`
- [ ] 未登录时访问 `/api/workstation/*` 跳转到 `/login`
- [ ] 公开路由无需登录即可访问
- [ ] Cookie 过期后需重新登录

---

## 六、运维操作

### 查看日志

```bash
# PM2 日志
pm2 logs quarterly-report

# Nginx 日志
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### 重启服务

```bash
# 重启 Next.js
pm2 restart quarterly-report

# 重启 Nginx
sudo systemctl restart nginx
```

### 更新部署

```bash
cd /opt/quarterly-report/quarterly-report
git pull
npm install
npm run build
pm2 restart quarterly-report
```

### 备份

```bash
# 备份已发布快照
tar -czf backup-$(date +%Y%m%d).tar.gz data/published-reports/

# 备份环境变量
cp .env .env.backup.$(date +%Y%m%d)
```

---

## 七、常见故障排查

### 1. 启动报错 "AUTH_SECRET 未配置"

**原因：** 生产环境未设置 `AUTH_SECRET`

**解决：**
```bash
echo "AUTH_SECRET=$(openssl rand -hex 32)" >> .env
pm2 restart quarterly-report
```

### 2. PDF 生成失败

**原因：** Playwright 浏览器未安装或 `PUBLISH_BASE_URL` 配置错误

**解决：**
```bash
npx playwright install chrome --with-deps
# 检查 PUBLISH_BASE_URL 是否可从服务器本机访问
curl -I $PUBLISH_BASE_URL
```

### 3. 图片不显示

**原因：** 快照目录权限问题或图片未正确下载

**解决：**
```bash
ls -la data/published-reports/[slug]/images/
# 确保目录权限正确
chmod -R 755 data/published-reports/
```

### 4. Cookie 过期

**说明：** Cookie 有效期 24 小时，过期后需重新登录

**解决：** 访问 `/login` 重新输入口令

### 5. 502 Bad Gateway

**原因：** Next.js 服务未启动或端口不对

**解决：**
```bash
pm2 status
pm2 restart quarterly-report
curl -I http://127.0.0.1:3000
```

---

## 八、监控与告警

### PM2 监控

```bash
# 查看进程状态
pm2 status

# 查看资源使用
pm2 monit

# 设置内存限制（超过自动重启）
pm2 start npm --name "quarterly-report" -- start --max-memory-restart 1G
```

### 健康检查

```bash
# 简单健康检查脚本
#!/bin/bash
response=$(curl -s -o /dev/null -w "%{http_code}" https://your-domain.com/reports)
if [ "$response" != "200" ]; then
    echo "ALERT: Reports page returned $response"
    # 发送告警通知
fi
```
