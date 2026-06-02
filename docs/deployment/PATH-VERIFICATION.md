# 路径校验报告

> 验证 Railway 部署时发布快照的写入路径与 Persistent Volume 挂载路径一致

---

## 一、代码中的路径定义

### 1. workstation.ts

```typescript
const ROOT = process.cwd();
const PUBLISHED_DIR = path.join(ROOT, "data", "published-reports");
```

**分析：**
- `process.cwd()` 在 Docker 容器中为 `/app`
- 因此 `PUBLISHED_DIR` = `/app/data/published-reports`

### 2. 其他 API 路由

| 文件 | 路径定义 |
|------|---------|
| `src/app/api/reports/[slug]/images/[filename]/route.ts` | `path.join(process.cwd(), "data", "published-reports")` |
| `src/app/api/reports/[slug]/pdf/route.ts` | `path.join(process.cwd(), "data", "published-reports", ...)` |
| `src/app/api/workstation/snapshot-print/page.tsx` | `path.join(process.cwd(), "data", "published-reports", ...)` |
| `src/app/reports/page.tsx` | `path.join(process.cwd(), "data", "published-reports")` |
| `src/app/reports/[period]/page.tsx` | `path.join(process.cwd(), "data", "published-reports", slug)` |
| `src/app/reports/[period]/print/page.tsx` | `path.join(process.cwd(), "data", "published-reports", slug)` |

**结论：** 所有路径都使用 `process.cwd()` 作为根目录，一致性良好。

---

## 二、Docker 容器路径

### Dockerfile 配置

```dockerfile
WORKDIR /app

# 创建数据目录
RUN mkdir -p /app/data/published-reports
```

### Railway Persistent Volume 配置

```
Mount Path: /app/data/published-reports
```

**匹配验证：**

| 项目 | 路径 | 状态 |
|------|------|------|
| Docker 工作目录 | `/app` | ✅ |
| 代码中的 ROOT | `process.cwd()` = `/app` | ✅ |
| 代码中的 PUBLISHED_DIR | `/app/data/published-reports` | ✅ |
| Docker 创建的目录 | `/app/data/published-reports` | ✅ |
| Railway Volume 挂载 | `/app/data/published-reports` | ✅ |

**结论：** 所有路径完全一致，发布快照将正确写入 Persistent Volume。

---

## 三、发布产物验证

### 发布时写入的文件

```typescript
// workstation.ts 中的 publishReport() 函数
const reportPath = path.join(PUBLISHED_DIR, slug, "report.json");
const aiInsightsPath = path.join(PUBLISHED_DIR, slug, "ai-insights.json");
const metaPath = path.join(PUBLISHED_DIR, slug, "meta.json");
const imagesDir = path.join(PUBLISHED_DIR, slug, "images");
const pdfPath = path.join(PUBLISHED_DIR, slug, "report.pdf");
```

### 路径映射

| 文件 | 容器内路径 | Volume 内路径 |
|------|-----------|--------------|
| report.json | `/app/data/published-reports/2026-q1/report.json` | `2026-q1/report.json` |
| ai-insights.json | `/app/data/published-reports/2026-q1/ai-insights.json` | `2026-q1/ai-insights.json` |
| meta.json | `/app/data/published-reports/2026-q1/meta.json` | `2026-q1/meta.json` |
| images/ | `/app/data/published-reports/2026-q1/images/` | `2026-q1/images/` |
| report.pdf | `/app/data/published-reports/2026-q1/report.pdf` | `2026-q1/report.pdf` |

**结论：** 所有发布产物都将写入 Persistent Volume，重启后数据不会丢失。

---

## 四、验证清单

### 部署前验证

- [x] 代码中所有路径使用 `process.cwd()` 作为根目录
- [x] Dockerfile 设置 `WORKDIR /app`
- [x] Dockerfile 创建 `/app/data/published-reports` 目录
- [x] Railway Volume 挂载路径为 `/app/data/published-reports`

### 部署后验证

- [ ] 发布测试期次，确认文件写入正确位置
- [ ] 重启服务，确认数据仍然存在
- [ ] 访问 `/reports/[slug]`，确认图片和 PDF 正常

---

## 五、潜在风险与缓解

### 风险 1：Volume 未正确挂载

**症状：** 发布后数据存在，重启后数据丢失

**排查：**
```bash
# 进入容器
railway shell

# 检查 Volume 挂载
df -h /app/data/published-reports

# 检查文件
ls -la /app/data/published-reports/
```

### 风险 2：权限问题

**症状：** 写入文件失败，权限错误

**排查：**
```bash
# 检查目录权限
ls -la /app/data/

# 检查进程用户
whoami
```

### 风险 3：路径大小写问题

**症状：** Windows 开发正常，Linux 容器失败

**排查：** 代码中所有路径都是小写，无风险。

---

## 六、结论

**路径校验通过** ✅

- 代码路径与 Docker 容器路径一致
- Docker 容器路径与 Railway Volume 挂载路径一致
- 所有发布产物都将写入 Persistent Volume
- 重启后数据不会丢失

可以安全部署。
