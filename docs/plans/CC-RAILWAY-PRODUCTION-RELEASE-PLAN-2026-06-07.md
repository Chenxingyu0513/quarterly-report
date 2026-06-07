# CC Railway 正式上线执行计划

日期：2026-06-07  
负责人：项目负责人验收，CC 实施  
当前结论：本地版本通过发布门禁；完成以下上线前任务后进入 Railway 预发布。

## 已验收通过

- Lint：零错误零警告。
- 单元测试：10 个文件、73 个测试通过。
- 生产构建：41 个页面/路由通过。
- E2E：10/10 通过。
- 客户主数据：41527 条、无重复。
- Prisma：8 个迁移均已执行。
- 归档：72 个引用、72 个唯一 JPEG、无缺失和孤立文件。
- 图片：总计约 10.64 MB，格式均为 JPEG。
- PDF：15.3 MB，较原 134 MB 明显下降。
- 第六章：当前正式稿和归档未出现“计量部门”。
- 回滚源：`.bak-2026-q1` 已保留。

## P0 上线前必修

### 1. 修正 Railway 启动命令

当前 `railway.json` 配置：

`npx prisma migrate deploy && node server.js`

Railway 的 Dockerfile start command 会覆盖镜像 CMD，并以 exec 形式运行；不能依赖 `&&` 被 shell 解释。

推荐处理：

1. 删除 `railway.json` 中的 `startCommand`。
2. 统一使用 Dockerfile：
   `CMD ["sh", "-c", "npx prisma migrate deploy && node server.js"]`
3. 或将 Railway start command 明确写成：
   `sh -c "npx prisma migrate deploy && node server.js"`

验收：部署日志必须先显示迁移成功，再显示 Next.js 服务启动。

### 2. 补齐 Prisma 运行时依赖

`prisma.config.ts` 使用了 `import "dotenv/config"`，但 runner 当前没有复制 `dotenv`。

CC 需要二选一：

- runner 复制完整生产依赖，确保 Prisma CLI、dotenv 及 Prisma 依赖完整。
- 删除 Prisma 配置对 dotenv 的运行时依赖，仅使用 Railway 注入的 `DATABASE_URL`。

禁止依赖 `npx` 在线临时下载 Prisma。

验收：在最终镜像断网条件下执行：

- `npx prisma migrate status`
- `npx prisma migrate deploy`

两项均成功。

### 3. 完成运行时数据恢复链路

当前 JSON 持久化只覆盖部分流程。以下路径仍直接读取或修改 `src/data/*.ts`：

- AI 草稿生成读取 `quality-issues.ts`。
- AI 审核 GET 读取正式稿、草稿、report meta 和案例统计 TS。
- 期次 API 读取 `quality-issues.ts`。
- legacy 案例列表和选择状态读写 `quality-issues.ts`。

CC 必须：

1. 上述读取统一使用 `workstation-data.ts` 的运行时 loader。
2. legacy 案例选择更新后同步更新 `data/runtime/quality-issues.json`。
3. AI 正式稿、草稿、案例统计和期次均优先读取 runtime JSON。
4. Railway 明确设置 `WORKSTATION_DATA_SOURCE=postgres`；若继续支持 legacy，必须通过重启恢复测试。
5. 将 Railway Volume 挂载到 `/app/data`，不是只挂载 published-reports 子目录。

恢复测试：

1. 同步数据。
2. 修改案例选择。
3. 生成并确认 AI 内容。
4. 重启容器。
5. 检查期次、案例选择、AI 草稿、正式稿、发布状态和归档全部保持一致。

### 4. 修正图片最长边实现

归档中 `6-0.jpg` 和 `10-0.jpg` 实际为 1200×1600，说明 EXIF 旋转后仍可能超过“最长边 1200px”。

建议将 resize 改为同时提供宽高边界：

`resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })`

补充带 EXIF 方向的竖图测试，断言输出宽高均不超过 1200。

此项不影响当前 15.3 MB 门禁，但应在正式部署前修正，确保优化参数名实相符。

### 5. 清理发布工作区

- 删除 `cookies.txt`。
- 清理 `test-results/`。
- 确认日志、Cookie、数据库地址和密钥未进入提交。
- 将本轮约 40 个文件拆成有意义的提交，至少分为：
  - PDF 与归档校验
  - 知识库和数据库迁移
  - AI 与运行时数据
  - Railway 与安全配置
  - 测试和文档

## P1 稳定性修复

### AI 成本记录

`saveGenerationRecords()` 仍以未等待的后台任务执行，请求结束或容器回收时可能丢记录。

CC 应：

- 等待第五、六章记录写入完成。
- 两条记录使用同一事务。
- 写库失败时写审计日志并向前端返回警告。
- 连续生成三次，核对次数、Token、耗时和期次统计。

### 成本价格

- 将 DeepSeek 单价配置化。
- 在设置页标明价格来源、生效日期和“预估”属性。

## Railway 预发布

1. 创建独立 Railway 测试环境。
2. 配置 PostgreSQL 和 `/app/data` Volume。
3. 配置全部环境变量：
   - `DATABASE_URL`
   - `WORKSTATION_PASSWORD`
   - `AUTH_SECRET`
   - `PUBLISH_BASE_URL`
   - `WORKSTATION_DATA_SOURCE=postgres`
   - 飞书配置
   - DeepSeek Key
   - `TZ=Asia/Shanghai`
4. 部署最终 Docker 镜像。
5. 检查迁移日志和 `/api/health`。
6. 在容器内验证 Chromium 可启动。
7. 执行同步、案例确认、AI 生成、知识库详情和发布流程。
8. 发布一份测试归档，确认 PDF 小于 30 MB。
9. 重启容器并执行完整恢复测试。

## 正式切换

1. 备份生产数据库和当前归档。
2. 锁定发布窗口，停止内容编辑。
3. 部署与预发布完全相同的镜像。
4. 确认迁移完成、健康检查为 200。
5. 导入或同步生产数据。
6. 检查“错抄/误读”详情、版本预览和回滚。
7. 检查 2026 年第一季度归档页面和 PDF 下载。
8. 执行线上 E2E 冒烟测试。
9. 观察 30 分钟后解除发布窗口。

## 放行标准

- Railway 启动命令真实执行迁移。
- 最终镜像不依赖在线安装运行时包。
- 容器重启后工作流数据不丢。
- 健康检查连续 30 分钟正常。
- PDF 小于 30 MB、可打开、无缺页和破图。
- 发布页、第六章和知识库关键流程通过人工验收。

## 回滚条件

以下任一情况立即回滚：

- 迁移失败或 schema 不一致。
- 服务健康检查连续两次失败。
- 容器重启后案例、AI 或归档数据丢失。
- PDF 无法打开、缺图或超过 50 MB。
- 登录、知识库或发布流程不可用。

回滚时恢复上一镜像、数据库备份和 `.bak-2026-q1`，保留失败日志用于复盘。
