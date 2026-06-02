# Railway 部署执行清单

> 按顺序执行，每一步完成后打勾

---

## 一、部署前准备

### 1.1 生成新的安全密钥

**⚠️ 必须在部署前完成**

```bash
# Windows PowerShell
.\scripts\generate-secrets.ps1

# Linux/Mac
bash scripts/generate-secrets.sh
```

**记录生成的密钥：**

- [ ] WORKSTATION_PASSWORD: `________________`
- [ ] AUTH_SECRET: `________________`

**⚠️ 不要将这些密钥提交到代码仓库**

### 1.2 推送到 GitHub

```bash
cd "e:\质控抄收工作季度汇报演示稿项目\quarterly-report"

# 添加远程仓库（替换为你的 GitHub 仓库地址）
git remote add origin https://github.com/YOUR_USERNAME/quarterly-report.git

# 推送代码
git push -u origin master
```

- [ ] 已创建 GitHub 仓库
- [ ] 已推送代码

---

## 二、Railway 配置

### 2.1 创建 Railway 项目

1. 访问 [railway.app](https://railway.app)
2. 使用 GitHub 账号登录
3. 点击 **New Project** → **Deploy from GitHub repo**
4. 选择 `quarterly-report` 仓库
5. Railway 会自动检测 `railway.json` 并开始构建

- [ ] 已创建 Railway 项目
- [ ] 已关联 GitHub 仓库

### 2.2 配置环境变量

在项目页面点击 **Variables** 标签，添加以下变量：

**必须配置：**

| 变量名 | 值 | 状态 |
|--------|-----|------|
| `WORKSTATION_PASSWORD` | （步骤 1.1 生成的密码） | [ ] |
| `AUTH_SECRET` | （步骤 1.1 生成的密钥） | [ ] |

**按需配置：**

| 变量名 | 值 | 状态 |
|--------|-----|------|
| `FEISHU_APP_ID` | cli_aa96b7df4f219bd9 | [ ] |
| `FEISHU_APP_SECRET` | （从 .env 文件获取） | [ ] |
| `FEISHU_APP_TOKEN` | （从 .env 文件获取） | [ ] |
| `FEISHU_TABLE_ID` | （从 .env 文件获取） | [ ] |
| `DEEPSEEK_API_KEY` | （从 .env 文件获取） | [ ] |

**注意：** `PUBLISH_BASE_URL` 暂时不填，等获取 Railway 域名后再配置。

### 2.3 挂载 Persistent Volume

1. 在项目页面点击 **Settings** → **Volumes**
2. 点击 **Mount Volume**
3. 配置：
   - **Mount Path**: `/app/data/published-reports`
   - **Size**: 1 GB
4. 保存

- [ ] 已创建 Volume
- [ ] 挂载路径为 `/app/data/published-reports`

### 2.4 获取公网域名

1. 在项目页面点击 **Settings** → **Networking**
2. 点击 **Generate Domain**
3. 获得类似 `your-app.up.railway.app` 的域名

**记录域名：**

- [ ] Railway 域名: `________________`

### 2.5 更新 PUBLISH_BASE_URL

1. 回到 **Variables** 标签
2. 添加或更新 `PUBLISH_BASE_URL` 为 Railway 域名
   - 格式：`https://your-app.up.railway.app`
3. 保存后 Railway 会自动重新部署

- [ ] 已更新 PUBLISH_BASE_URL

---

## 三、部署验证

### 3.1 等待部署完成

1. 在 **Deployments** 标签查看构建日志
2. 首次部署可能需要 5-10 分钟（安装 Playwright 浏览器）
3. 部署成功后会显示绿色状态

- [ ] 部署状态为绿色
- [ ] 无构建错误

### 3.2 基础访问验证

| 测试项 | URL | 预期结果 | 状态 |
|--------|-----|---------|------|
| 归档首页 | `/reports` | 可正常打开 | [ ] |
| 登录页 | `/login` | 可正常打开 | [ ] |

### 3.3 登录与内部访问验证

| 测试项 | URL | 预期结果 | 状态 |
|--------|-----|---------|------|
| 登录 | `/login` | 输入密码后可登录 | [ ] |
| 工作台 | `/` | 登录后可访问 | [ ] |
| 演示预览 | `/presentation` | 登录后可访问 | [ ] |
| AI 编辑 | `/ai-review` | 登录后可访问 | [ ] |

### 3.4 公开归档页验证

| 测试项 | URL | 预期结果 | 状态 |
|--------|-----|---------|------|
| 已发布汇报 | `/reports/2026-q1` | 不登录可访问 | [ ] |
| 图片显示 | `/reports/2026-q1` | 图片正常加载 | [ ] |

### 3.5 PDF 下载验证

| 测试项 | 操作 | 预期结果 | 状态 |
|--------|------|---------|------|
| PDF 下载 | 点击下载按钮 | PDF 文件下载成功 | [ ] |
| PDF 内容 | 打开 PDF | 内容完整 | [ ] |

---

## 四、Volume 持久化验证

### 4.1 发布测试期次

1. 访问工作台 `/`
2. 执行"发布汇报"
3. 记录发布的期次

- [ ] 已发布测试期次
- [ ] 期次名称: `________________`

### 4.2 验证文件存在

访问 `/reports/[slug]`，确认：
- [ ] 页面可正常打开
- [ ] 图片正常显示
- [ ] PDF 可下载

### 4.3 重启服务

1. 在 Railway 项目页面点击 **Settings**
2. 点击 **Restart** 或 **Redeploy**
3. 等待重启完成

- [ ] 已重启服务

### 4.4 验证数据持久化

重启后访问 `/reports/[slug]`，确认：
- [ ] 页面仍可正常打开
- [ ] 图片仍正常显示
- [ ] PDF 仍可下载

**结论：** Volume 持久化验证 [ ] 通过 [ ] 失败

---

## 五、PUBLISH_BASE_URL 验证

### 5.1 检查链接生成

1. 访问已发布汇报页
2. 检查页面中的链接是否使用 Railway 域名
3. 不应出现 `127.0.0.1` 或 `localhost`

- [ ] 所有链接使用 Railway 域名
- [ ] 无 localhost 残留

### 5.2 检查 PDF 生成

1. 下载 PDF
2. 检查 PDF 中的链接（如有）
3. 不应出现 `127.0.0.1` 或 `localhost`

- [ ] PDF 中无 localhost 残留

---

## 六、最终确认

### 部署成功标准

- [ ] 所有基础访问验证通过
- [ ] 所有登录验证通过
- [ ] 所有公开归档页验证通过
- [ ] PDF 下载验证通过
- [ ] Volume 持久化验证通过
- [ ] PUBLISH_BASE_URL 验证通过

### 记录最终信息

- **Railway 公网地址:** `________________`
- **部署时间:** `________________`
- **部署状态:** [ ] 成功 [ ] 失败

---

## 七、故障排查

### 问题 1：构建失败

**查看日志：**
```
Railway 项目 → Deployments → 点击失败的 Deployment → 查看日志
```

**常见原因：**
- Playwright 安装失败（系统依赖缺失）
- npm install 失败（网络问题）
- 构建超时

### 问题 2：启动失败

**查看日志：**
```
Railway 项目 → Deployments → 点击失败的 Deployment → 查看日志
```

**常见原因：**
- 端口绑定失败
- 环境变量缺失
- 文件路径错误

### 问题 3：Volume 不生效

**排查步骤：**
1. 进入容器：`railway shell`
2. 检查目录：`ls -la /app/data/published-reports/`
3. 检查挂载：`df -h /app/data/published-reports`

### 问题 4：PDF 生成失败

**查看日志：**
```
Railway 项目 → Deployments → 点击失败的 Deployment → 查看日志
```

**常见原因：**
- Playwright 浏览器未正确安装
- 系统依赖缺失
- 内存不足

---

## 八、后续步骤

部署成功后：

1. **记录 Railway 公网地址** → 更新内部文档
2. **分享访问地址** → 给相关人员
3. **监控服务状态** → Railway 控制台
4. **考虑自定义域名** → 提升专业性

---

## 九、回滚方案

如果部署出现问题：

1. **代码回滚：** 在 Railway 控制台选择之前的 Deployment 重新部署
2. **环境变量回滚：** 恢复之前的环境变量配置
3. **Volume 回滚：** Volume 数据不会随代码回滚，需要手动处理

---

## 十、支持与帮助

- **Railway 文档：** [docs.railway.app](https://docs.railway.app)
- **Railway Discord：** [discord.gg/railway](https://discord.gg/railway)
- **项目文档：** [RAILWAY-DEPLOY.md](RAILWAY-DEPLOY.md)
