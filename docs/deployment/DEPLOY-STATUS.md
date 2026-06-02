# Railway 部署状态报告

> 更新时间：2026-06-02

---

## 一、当前状态

### ✅ 已完成

| 项目 | 状态 | 说明 |
|------|------|------|
| Dockerfile | ✅ | 包含 Playwright 依赖的生产构建配置 |
| railway.json | ✅ | Railway 平台配置（健康检查、重启策略） |
| .dockerignore | ✅ | 优化构建速度的排除文件 |
| next.config.ts | ✅ | 添加 `output: "standalone"` 支持 |
| 路径校验 | ✅ | 所有路径与 Volume 挂载路径一致 |
| 安全处理 | ✅ | 文档中密码已替换为占位符 |
| 密钥生成脚本 | ✅ | Windows/Linux 版本 |
| 部署文档 | ✅ | 完整的部署指南和验证清单 |

### ⏳ 等待执行

| 项目 | 状态 | 说明 |
|------|------|------|
| 推送到 GitHub | ⏳ | 需要用户创建仓库并推送 |
| Railway 部署 | ⏳ | 需要用户在 Railway 控制台操作 |
| 密钥重新生成 | ⏳ | 部署前必须完成 |

---

## 二、文件清单

### 部署配置文件

| 文件 | 说明 |
|------|------|
| `Dockerfile` | Docker 构建配置，包含 Playwright 依赖 |
| `railway.json` | Railway 平台配置 |
| `.dockerignore` | Docker 构建排除文件 |
| `next.config.ts` | Next.js 配置（standalone 模式） |

### 文档文件

| 文件 | 说明 |
|------|------|
| `docs/deployment/RAILWAY-DEPLOY.md` | 完整的 Railway 部署指南 |
| `docs/deployment/DEPLOY-CHECKLIST.md` | 部署执行清单（可打印） |
| `docs/deployment/PATH-VERIFICATION.md` | 路径校验报告 |
| `docs/deployment/PRODUCTION-DEPLOY.md` | 公网部署方案（含 Railway 和传统服务器） |

### 工具脚本

| 文件 | 说明 |
|------|------|
| `scripts/generate-secrets.ps1` | Windows 密钥生成脚本 |
| `scripts/generate-secrets.sh` | Linux/Mac 密钥生成脚本 |

---

## 三、路径校验结果

### 代码路径

```
process.cwd() = /app
PUBLISHED_DIR = /app/data/published-reports
```

### Docker 容器路径

```
WORKDIR = /app
创建目录 = /app/data/published-reports
```

### Railway Volume 挂载

```
Mount Path = /app/data/published-reports
```

**结论：** 所有路径完全一致 ✅

---

## 四、发布产物验证

### 写入路径

| 文件 | 容器内路径 | Volume 内路径 |
|------|-----------|--------------|
| report.json | `/app/data/published-reports/[slug]/report.json` | `[slug]/report.json` |
| ai-insights.json | `/app/data/published-reports/[slug]/ai-insights.json` | `[slug]/ai-insights.json` |
| meta.json | `/app/data/published-reports/[slug]/meta.json` | `[slug]/meta.json` |
| images/ | `/app/data/published-reports/[slug]/images/` | `[slug]/images/` |
| report.pdf | `/app/data/published-reports/[slug]/report.pdf` | `[slug]/report.pdf` |

**结论：** 所有发布产物都将写入 Persistent Volume ✅

---

## 五、安全处理

### 已处理

- [x] 文档中密码已替换为占位符
- [x] 创建密钥生成脚本
- [x] 添加安全警告说明

### 待处理

- [ ] 重新生成 WORKSTATION_PASSWORD
- [ ] 重新生成 AUTH_SECRET
- [ ] 更新 Railway 环境变量

---

## 六、下一步操作

### 步骤 1：生成新的安全密钥

```bash
# Windows PowerShell
.\scripts\generate-secrets.ps1

# Linux/Mac
bash scripts/generate-secrets.sh
```

**记录生成的密钥：**
- WORKSTATION_PASSWORD: `________________`
- AUTH_SECRET: `________________`

### 步骤 2：推送到 GitHub

```bash
cd "e:\质控抄收工作季度汇报演示稿项目\quarterly-report"

# 创建 GitHub 仓库后，添加远程仓库
git remote add origin https://github.com/YOUR_USERNAME/quarterly-report.git

# 推送代码
git push -u origin master
```

### 步骤 3：在 Railway 部署

按 `docs/deployment/DEPLOY-CHECKLIST.md` 执行：

1. 创建 Railway 项目
2. 配置环境变量
3. 挂载 Persistent Volume
4. 获取公网域名
5. 更新 PUBLISH_BASE_URL
6. 等待部署完成

### 步骤 4：验证部署

按 `docs/deployment/DEPLOY-CHECKLIST.md` 中的验证清单逐项检查。

---

## 七、部署后验证重点

### Volume 持久化验证

1. 发布测试期次
2. 记录生成的快照文件
3. 手动触发 Railway 重启
4. 确认数据仍然存在
5. 确认图片和 PDF 仍可访问

### PUBLISH_BASE_URL 验证

1. 检查所有链接使用 Railway 域名
2. 不应出现 `127.0.0.1` 或 `localhost`
3. PDF 中的链接也应正确

---

## 八、当前还不适合直接上 Vercel 的原因

| 问题 | 说明 |
|------|------|
| 文件系统持久化 | Vercel Serverless 是只读文件系统，无法保存发布快照 |
| Playwright 支持 | Vercel 对浏览器自动化支持有限，PDF 生成可能失败 |
| 长期运行进程 | Vercel 是函数即服务，不适合需要持久状态的应用 |

---

## 九、后续技术演进方向

### 混合架构

```
飞书（前台采集）  →  正式系统（后台沉淀）  →  知识库（AI 调用）
```

### 各层职责

| 层 | 职责 |
|----|------|
| 飞书 | 采集入口、协作入口、原始素材来源 |
| 正式系统 | 同步、审核、编辑、发布、归档、历史快照沉淀 |
| 知识库 | 术语库、问题类型库、原因归纳库、整改建议库 |

---

## 十、部署成功标准

- [ ] 所有基础访问验证通过
- [ ] 所有登录验证通过
- [ ] 所有公开归档页验证通过
- [ ] PDF 下载验证通过
- [ ] Volume 持久化验证通过
- [ ] PUBLISH_BASE_URL 验证通过
- [ ] 密钥已重新生成

---

## 十一、当前公网访问地址

**待部署后填写：** `________________`

---

## 十二、仍需确认的事项

1. **GitHub 仓库地址** - 需要你创建仓库并提供地址
2. **Railway 账号** - 需要你登录 Railway 并创建项目
3. **域名选择** - 使用 Railway 默认域名还是自定义域名
4. **密钥管理** - 生成的密钥如何安全传递给相关人员

---

## 十三、部署完成后下一步

Railway 部署成功后，下一轮进入混合架构设计落地：

1. 飞书采集层优化方案
2. 正式数据层设计方案
3. 知识库落地方案
