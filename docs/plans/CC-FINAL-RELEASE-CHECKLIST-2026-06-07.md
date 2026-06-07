# CC 最终发布执行单

日期：2026-06-07  
当前结论：基础门禁已通过，但尚不允许直接重新发布或部署 Railway。

## 已验收通过

- Lint：通过。
- 单元测试：10 个文件、71 个测试通过。
- 生产构建：41 个页面/路由通过。
- E2E：10/10 通过。
- 客户主数据：41527 条、无重复。
- Prisma：8 个迁移均已执行。
- 第六章正式稿、草稿和当前归档未检出“计量部门”。

## 发布前阻断项

### 1. 修正去重后的图片完整性校验

当前发布、验收和 release:check 都要求：

`唯一图片文件数 = 照片引用总数`

复用重复图片 URL 后，这个等式必然不成立。

CC 必须统一修改：

- `src/lib/workstation-publish.ts`
- `src/lib/publish-verification.ts`
- `scripts/release-check.mjs`

正确验收口径：

- 照片引用总数大于 0。
- 提取所有本地图片 URL，得到唯一文件名集合。
- 每个唯一文件都存在且非空。
- 图片目录不能包含未被引用的孤立文件。
- 记录 `引用总数 / 唯一图片数 / 去重数 / 缺失数`。

补充测试：两个照片引用同一个 URL 时应通过验收。

### 2. 修正 generatePdf 临时快照

当前 `generatePdf()` 使用 `.tmp-pdf-{slug}`，但打印页只识别 `.tmp-{slug}`；图片接口也只识别 `.tmp-{slug}`。

CC 二选一：

- 推荐：抽取通用快照目录参数，让打印页和图片接口显式接收本次生成使用的 snapshot key。
- 最小改动：`generatePdf()` 使用打印链路能够识别的临时目录，并复制 `report.json`、`ai-insights.json`、`meta.json` 和 images。

补充集成测试：正式目录放大图、临时目录放小图，生成时必须请求临时小图。

### 3. 修正 Railway 迁移启动

`railway.json` 的 `startCommand: node server.js` 会覆盖 Dockerfile CMD，因此不能依赖 Dockerfile 自动迁移。

CC 必须：

- 将 Railway startCommand 改为迁移成功后再启动服务，或删除 startCommand 让 Docker CMD 生效。
- Docker runner 复制 `prisma.config.ts`。
- 确保 runner 中存在 `dotenv`，因为 Prisma 配置依赖 `dotenv/config`。
- 在最终镜像内执行 `prisma migrate status` 和 `prisma migrate deploy`。
- 迁移失败时容器必须停止，不能继续启动服务。

### 4. 落实真正的数据持久化

目前只创建了 `/app/data/runtime`，业务代码仍大量读写 `/app/src/data`，目录创建不等于持久化完成。

CC 必须将以下运行时文件迁移到 `/app/data/runtime` 或 PostgreSQL：

- `quality-issues.ts` 对应的同步结果。
- `ai-insights-draft.ts`。
- 已确认 AI 内容。
- 同步进度、工作流状态和审计记录。

Railway Volume 推荐统一挂载 `/app/data`。完成后执行容器重启测试，确认数据仍然存在。

### 5. Docker 实机验收

当前检查机器没有 Docker，项目负责人无法在本机验证最终镜像。CC 需提供以下真实输出：

- Docker build 成功。
- 容器启动日志包含迁移成功。
- `/api/health` 返回 200 JSON。
- 容器内 Chromium 成功生成 PDF。
- 容器重启后归档和运行数据未丢失。

## 受控重新发布 2026-q1

完成以上阻断项后执行：

1. 备份数据库和当前 `data/published-reports/2026-q1`。
2. 清理遗留 `.tmp-*`，保留 `.bak-*` 作为回滚源。
3. 从工作台执行一次完整“发布汇报”，不要只调用单独生成 PDF。
4. 记录下载图片数、唯一图片数、去重数、图片总 MB、PDF 生成耗时和 PDF 大小。
5. 检查 PDF 每一页，确认无缺图、错图、旋转、裁切或中文乱码。
6. 运行 `npm run release:check`，所有项目必须全绿。
7. 验证 `/reports/2026-q1`、PDF 下载和 `/api/reports`。
8. 验证知识库“错抄/误读”的详情、编辑、版本预览和回滚。

## 放行标准

- PDF 目标小于 30 MB，硬上限 50 MB。
- 发布门禁全部通过。
- 重复图片不会导致发布回滚。
- Railway 启动时迁移真实执行。
- Railway 容器重启后数据不丢。
- 线上健康检查连续 30 分钟正常。

未达到任一条件，不进入正式发布。
