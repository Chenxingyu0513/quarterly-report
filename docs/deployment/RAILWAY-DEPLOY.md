# Railway 部署指南

> 使用 Railway + Docker + Persistent Volume 部署季度汇报系统

> **状态：历史备选方案，不是当前上线目标。** 本项目要求每月费用为 0；Railway 当前账户试用已结束，免费规格也不足以稳定运行 Chromium PDF 流程。当前执行计划见 `docs/plans/CC-PREPRODUCTION-AND-GO-LIVE-PLAN-2026-06-07.md`，未经用户明确同意不得升级 Railway 套餐或绑定付费部署。

---

## 一、为什么选择 Railway

> 早期曾评估过 Vercel 方案，因文件系统持久化、Playwright 支持和长期运行进程等限制而放弃。详见 `docs/archive/development/` 中的历史文档。

### Railway 的优势

- ✅ 持久卷（Persistent Volume）支持
- ✅ 自定义域名 + 自动 SSL
- ✅ Docker 部署，完全控制运行环境
- ✅ 按使用量计费，适合低流量应用
- ✅ 内置健康检查和自动重启

---

## 二、部署前准备

### 1. 推送代码到 GitHub

```bash
cd quarterly-report

# 添加远程仓库（替换为你的 GitHub 仓库地址）
git remote add origin https://github.com/YOUR_USERNAME/quarterly-report.git

# 推送代码
git push -u origin master
```

### 2. 环境变量准备

**⚠️ 安全警告：** 由于开发过程中密钥已暴露，部署前必须重新生成。

运行以下命令生成新的密钥：

```bash
# Windows PowerShell
.\scripts\generate-secrets.ps1

# Linux/Mac
bash scripts/generate-secrets.sh
```

在 Railway 中需要配置以下环境变量：

**必须配置：**

| 变量 | 说明 | 示例 |
|------|------|------|
| `WORKSTATION_PASSWORD` | 工作台登录口令 | `<your-strong-password>` |
| `AUTH_SECRET` | Cookie 签名密钥 | `<openssl rand -hex 32>` |
| `PUBLISH_BASE_URL` | 公网访问地址 | `https://your-app.up.railway.app` |

**按需配置：**

| 变量 | 说明 | 何时需要 |
|------|------|---------|
| `FEISHU_APP_ID` | 飞书应用 ID | 数据同步 |
| `FEISHU_APP_SECRET` | 飞书应用密钥 | 数据同步 |
| `FEISHU_APP_TOKEN` | 多维表格 token | 数据同步 |
| `FEISHU_TABLE_ID` | 多维表格 ID | 数据同步 |
| `DEEPSEEK_API_KEY` | DeepSeek API 密钥 | AI 生成 |

---

## 三、Railway 部署步骤

### 步骤 1：创建 Railway 项目

1. 访问 [railway.app](https://railway.app)
2. 使用 GitHub 账号登录
3. 点击 **New Project** → **Deploy from GitHub repo**
4. 选择 `quarterly-report` 仓库
5. Railway 会自动检测 `railway.json` 并开始构建

### 步骤 2：配置环境变量

1. 在项目页面点击 **Variables** 标签
2. 添加所有必须的环境变量
3. 保存后 Railway 会自动重新部署

### 步骤 3：挂载 Persistent Volume

1. 在项目页面点击 **Settings** → **Volumes**
2. 点击 **Mount Volume**
3. 配置：
   - **Mount Path**: `/app/data`
   - **Size**: 1 GB（根据需要调整）
4. 保存后 Railway 会自动重新部署

### 步骤 4：获取公网域名

1. 在项目页面点击 **Settings** → **Networking**
2. 点击 **Generate Domain**
3. 获得类似 `your-app.up.railway.app` 的域名
4. 将此域名更新到环境变量 `PUBLISH_BASE_URL`

### 步骤 5：等待部署完成

1. 在 **Deployments** 标签查看构建日志
2. 首次部署可能需要 5-10 分钟（安装 Playwright 浏览器）
3. 部署成功后会显示绿色状态

---

## 四、部署后验证清单

### 基础访问

- [ ] `https://your-app.up.railway.app/reports` 可正常打开
- [ ] `https://your-app.up.railway.app/login` 可正常打开

### 登录与内部访问

- [ ] 输入 `WORKSTATION_PASSWORD` 可正常登录
- [ ] `https://your-app.up.railway.app/` 工作台可访问
- [ ] `https://your-app.up.railway.app/presentation` 演示预览可访问
- [ ] `https://your-app.up.railway.app/ai-review` AI 编辑可访问

### 公开归档页

- [ ] `https://your-app.up.railway.app/reports/2026-q1` 可正常打开
- [ ] 不登录也能查看已发布汇报
- [ ] 已发布页图片正常显示

### PDF 下载

- [ ] PDF 下载按钮可用
- [ ] 下载的 PDF 文件内容完整

### 持久化验证

- [ ] 发布新的汇报后，重启服务
- [ ] 重启后已发布汇报仍然存在
- [ ] 图片和 PDF 文件在重启后仍然可访问

---

## 五、故障排查

### 1. 构建失败

**问题：** Playwright 安装失败

**解决：** 检查 Dockerfile 是否正确安装了系统依赖。Railway 的构建环境可能需要额外的包。

```bash
# 查看构建日志
railway logs
```

### 2. 启动失败

**问题：** 端口绑定失败

**解决：** 确保 `next.config.ts` 中 `hostname` 设置为 `0.0.0.0`，且 `PORT` 环境变量为 `3000`。

### 3. 持久卷不生效

**问题：** 重启后数据丢失

**解决：** 检查 Volume 挂载路径是否为 `/app/data`。在容器内验证：

```bash
# 进入容器
railway shell

# 检查目录
ls -la /app/data/published-reports/
```

### 4. PDF 生成失败

**问题：** Playwright 浏览器无法启动

**解决：** 确保 Dockerfile 安装了所有必要的系统依赖。检查日志：

```bash
railway logs --tail
```

### 5. 环境变量未生效

**问题：** 配置的环境变量不生效

**解决：** 在 Railway 控制台检查变量是否正确添加。重启服务后生效。

---

## 六、自定义域名（可选）

### 步骤 1：添加自定义域名

1. 在 Railway 项目 **Settings** → **Networking**
2. 点击 **Custom Domain**
3. 输入你的域名（如 `reports.your-domain.com`）

### 步骤 2：配置 DNS

在你的域名服务商添加 CNAME 记录：

```
reports.your-domain.com  →  your-app.up.railway.app
```

### 步骤 3：更新环境变量

将 `PUBLISH_BASE_URL` 更新为自定义域名：

```
PUBLISH_BASE_URL=https://reports.your-domain.com
```

Railway 会自动为自定义域名申请 SSL 证书。

---

## 七、监控与维护

### 查看日志

```bash
# 安装 Railway CLI
npm install -g @railway/cli

# 登录
railway login

# 查看日志
railway logs
```

### 重新部署

```bash
# 推送代码触发自动部署
git push origin master

# 或手动触发
railway up
```

### 备份数据

```bash
# 进入容器
railway shell

# 打包数据
tar -czf /tmp/backup.tar.gz /app/data/

# 复制到本地（需要 Railway CLI）
railway connect
```

---

## 八、成本说明

Railway 按使用量计费：

| 资源 | 免费额度 | 超出费用 |
|------|---------|---------|
| vCPU | 500 小时/月 | $0.000463/分钟 |
| 内存 | 512 MB | $0.000231/分钟 |
| 存储 | 1 GB | $0.000231/分钟 |
| 带宽 | 100 GB | $0.10/GB |

对于低流量的汇报系统，预计月费用在 $5-15 之间。

---

## 九、后续优化

1. **自定义域名**：接入正式域名，提升专业性
2. **CDN 加速**：使用 Cloudflare 缓存静态资源
3. **监控告警**：配置 Railway 的 Webhook 通知
4. **自动备份**：定时备份持久卷数据
5. **多环境**：创建 staging 环境用于测试

---

## 十、Railway Postgres 扩展（未来）

### 何时需要 Postgres

当项目需要以下功能时，应接入 Railway Postgres：

- 飞书数据同步到正式数据库
- 案例审核状态管理（纳入/排除）
- AI 内容版本管理（草稿/确认）
- 发布记录管理
- 知识库存储

### Railway Postgres 优势

- ✅ 一键创建，无需管理服务器
- ✅ 自动备份，数据安全
- ✅ 与 Railway 应用内网连接，延迟低
- ✅ 按使用量计费，适合低流量应用

### 接入步骤

1. 在 Railway 项目中点击 **New** → **Database** → **PostgreSQL**
2. 获取 `DATABASE_URL` 环境变量
3. 在应用中配置 Prisma/Drizzle ORM
4. 运行 migration 创建表结构
5. 修改应用代码读写 Postgres

### 环境变量

```
DATABASE_URL=postgresql://user:password@host:port/database
```

### 成本

Railway Postgres 按使用量计费：

| 资源 | 免费额度 | 超出费用 |
|------|---------|---------|
| 存储 | 1 GB | $0.25/GB/月 |
| 连接数 | 10 | $0.01/连接/月 |
| 备份 | 自动 | 免费 |

对于低流量的汇报系统，预计月费用在 $0-5 之间。

### 详细设计

详见 [DATA-ARCHITECTURE.md](../architecture/DATA-ARCHITECTURE.md)

---

## 十、回滚方案

如果部署出现问题：

1. **代码回滚**：在 Railway 控制台选择之前的 Deployment 重新部署
2. **环境变量回滚**：恢复之前的环境变量配置
3. **Volume 回滚**：Volume 数据不会随代码回滚，需要手动处理

---

## 附录：部署结构图

```
┌─────────────────────────────────────────────────────────────┐
│                        Railway                               │
│  ┌─────────────────────────────────────────────────────────┐│
│  │  Docker Container                                       ││
│  │  ┌─────────────────────────────────────────────────┐   ││
│  │  │  Next.js (standalone)                            │   ││
│  │  │  - Port: 3000                                    │   ││
│  │  │  - Playwright (PDF generation)                   │   ││
│  │  └─────────────────────────────────────────────────┘   ││
│  │                                                         ││
│  │  ┌─────────────────────────────────────────────────┐   ││
│  │  │  Persistent Volume                               │   ││
│  │  │  /app/data/                                      │   ││
│  │  │  - 2026-q1/                                      │   ││
│  │  │    ├── report.json                               │   ││
│  │  │    ├── ai-insights.json                          │   ││
│  │  │    ├── meta.json                                 │   ││
│  │  │    ├── images/                                   │   ││
│  │  │    └── report.pdf                                │   ││
│  │  └─────────────────────────────────────────────────┘   ││
│  └─────────────────────────────────────────────────────────┘│
│                           │                                  │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐│
│  │  Railway Network                                        ││
│  │  - Auto SSL (https://your-app.up.railway.app)           ││
│  │  - Health Check (/reports)                              ││
│  │  - Auto Restart on Failure                              ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```
