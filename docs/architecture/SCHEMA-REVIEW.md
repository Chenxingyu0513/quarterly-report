# Postgres Schema 实现前审查报告

> 审查时间：2026-06-02
> 审查目标：在真正安装 Prisma 和建表前，检查表结构设计是否合理

---

## 一、审查总结

### 发现的问题

| 严重程度 | 数量 | 说明 |
|---------|------|------|
| 🔴 必须修复 | 4 | 影响核心业务流程 |
| 🟡 建议修复 | 6 | 影响数据完整性或可维护性 |
| 🟢 可选优化 | 3 | 提升查询效率或用户体验 |

### 结论

**需要调整表结构后再进入 Prisma 接入**

---

## 二、逐表审查

### 1. report_periods（汇报期次）

#### 当前设计

```prisma
model ReportPeriod {
  id            String   @id @default(cuid())
  period        String   @unique  // '2026-q1'
  title         String?
  department    String?
  year          Int
  quarter       Int
  status        String   @default("draft")
  publishedAt   DateTime?
  publishedBy   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 唯一 period/slug | ✅ | `period String @unique` |
| 能标记当前期次 | ❌ | 缺少 `isCurrent` 字段 |
| 能支持历史期次归档 | ✅ | 有 `status` 字段 |

#### 🔴 必须修复

**问题：** 无法标记"当前期次"，工作台需要知道应该编辑哪个期次

**建议：** 添加 `isCurrent` 字段

```prisma
isCurrent     Boolean  @default(false)  // 是否为当前编辑期次
```

**约束：** 同一时间只能有一个 `isCurrent = true` 的期次（应用层保证）

---

### 2. cases（案例主表）

#### 当前设计

```prisma
model Case {
  id                String   @id @default(cuid())
  feishuRecordId    String?  @unique
  reportPeriodId    String
  customerName      String
  customerNo        String?
  area              String?
  problemType       String
  description       String?
  waterVolume       Float?
  waterVolumeStatus String?
  isIncluded        Boolean  @default(true)
  isKeyCase         Boolean  @default(false)
  isTypical         Boolean  @default(false)
  sortOrder         Int      @default(0)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 保留飞书 recordId | ✅ | `feishuRecordId String? @unique` |
| 处理同一注册号多次出现 | ⚠️ | 需要确认业务规则 |
| 保留原始字段和规范化字段 | ❌ | 缺少原始字段 |
| 需要 sourceUpdatedAt / syncedAt | ❌ | 缺少同步时间字段 |

#### 🔴 必须修复

**问题 1：** 缺少飞书同步时间字段，无法判断数据是否需要更新

**建议：** 添加 `feishuUpdatedAt` 和 `syncedAt`

```prisma
feishuUpdatedAt   DateTime?  // 飞书记录最后更新时间
syncedAt          DateTime?  // 最后同步时间
```

**问题 2：** 同一客户在同一期次可能出现多次（不同问题类型），当前设计无法处理

**建议：** 将唯一约束改为 `(feishuRecordId, reportPeriodId)` 复合唯一

```prisma
@@unique([feishuRecordId, reportPeriodId])
```

#### 🟡 建议修复

**问题：** 缺少原始字段，无法追溯飞书原始数据

**建议：** 添加 `sourceData` 字段存储原始 JSON

```prisma
sourceData        Json?  // 飞书原始数据 JSON
```

---

### 3. case_photos（案例图片）

#### 当前设计

```prisma
model CasePhoto {
  id            String   @id @default(cuid())
  caseId        String
  feishuFileKey String?
  url           String?
  localPath     String?
  sortOrder     Int      @default(0)
  createdAt     DateTime @default(now())
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 保存飞书 mediaId | ❌ | 缺少 `feishuMediaId` |
| 保存快照后的本地路径 | ✅ | 有 `localPath` |
| 能支持一案多图 | ✅ | 有 `caseId` 外键 |
| 能区分原始图和发布快照图 | ❌ | 缺少 `isSnapshot` 字段 |

#### 🟡 建议修复

**问题 1：** 缺少飞书 mediaId，无法直接通过飞书 API 获取图片

**建议：** 添加 `feishuMediaId`

```prisma
feishuMediaId   String?  // 飞书 media_id，用于 API 获取
```

**问题 2：** 无法区分原始图和发布快照图

**建议：** 添加 `isSnapshot` 字段

```prisma
isSnapshot      Boolean  @default(false)  // 是否为发布快照图
snapshotPath    String?  // 快照存储路径
```

---

### 4. case_selection_states（案例选择状态）

#### 当前设计

```prisma
model CaseSelectionState {
  id            String   @id @default(cuid())
  caseId        String   @unique
  isIncluded    Boolean  @default(true)
  isKeyCase     Boolean  @default(false)
  isTypical     Boolean  @default(false)
  reason        String?
  changedBy     String?
  changedAt     DateTime @default(now())
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 按 periodId + caseId 唯一 | ❌ | 当前只按 `caseId` 唯一 |
| 能表达 includedInReport、isKeyCase、isTypicalCase | ✅ | 有这些字段 |
| 能记录人工编辑时间 | ✅ | 有 `changedAt` |

#### 🔴 必须修复

**问题：** 当前 `caseId @unique` 意味着一个案例只能有一个选择状态记录，但同一案例可能在不同期次有不同的选择状态

**建议：** 改为 `(caseId, reportPeriodId)` 复合唯一，并添加 `reportPeriodId`

```prisma
model CaseSelectionState {
  id              String   @id @default(cuid())
  caseId          String
  reportPeriodId  String
  isIncluded      Boolean  @default(true)
  isKeyCase       Boolean  @default(false)
  isTypical       Boolean  @default(false)
  reason          String?
  changedBy       String?
  changedAt       DateTime @default(now())

  case            Case @relation(fields: [caseId], references: [id], onDelete: Cascade)
  reportPeriod    ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@unique([caseId, reportPeriodId])
  @@map("case_selection_states")
}
```

#### 🟡 建议修复

**问题：** 缺少变更历史，只能看到当前状态，无法追溯历史变更

**建议：** 考虑是否需要 `case_selection_history` 表记录变更历史

**结论：** 当前阶段可以只保留最新状态，历史追溯作为后续优化

---

### 5. ai_drafts / ai_confirmed_insights

#### 当前设计

```prisma
model AiDraft {
  id            String   @id @default(cuid())
  reportPeriodId String
  contentType   String
  content       String
  model         String?
  promptVersion String?
  status        String   @default("draft")
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model AiConfirmedInsight {
  id            String   @id @default(cuid())
  reportPeriodId String
  contentType   String
  content       String
  sourceDraftId String?
  confirmedBy   String?
  confirmedAt   DateTime @default(now())
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 和 periodId 绑定 | ✅ | 有 `reportPeriodId` |
| 记录生成时的案例范围 | ❌ | 缺少 `caseIds` 或 `selectionSnapshot` |
| 保存 rootCauses / improvements 的结构化 JSON | ❌ | 缺少这些字段 |
| 能支持重新生成和历史版本 | ✅ | 可以创建多条记录 |

#### 🟡 建议修复

**问题 1：** 无法记录 AI 生成时的案例范围，重新生成时可能使用不同的案例集

**建议：** 添加 `caseIds` 字段

```prisma
caseIds         String[]  // 生成时使用的案例 ID 列表
```

**问题 2：** 缺少结构化数据，无法存储第五章的 rootCauses 和第六章的 improvements

**建议：** 添加 `structuredData` 字段

```prisma
structuredData  Json?  // 结构化数据（rootCauses、improvements 等）
```

---

### 6. publications（发布记录）

#### 当前设计

```prisma
model Publication {
  id                String   @id @default(cuid())
  reportPeriodId    String
  period            String
  snapshotPath      String
  caseCount         Int
  keyCaseCount      Int
  typicalCaseCount  Int
  totalWaterVolume  Float?
  publishedAt       DateTime @default(now())
  publishedBy       String?
  createdAt         DateTime @default(now())
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 保存 slug | ❌ | 缺少 `slug` 字段 |
| 保存 publishedAt | ✅ | 有 `publishedAt` |
| 保存快照文件路径 | ❌ | 只有 `snapshotPath`，缺少具体文件路径 |
| 能支持覆盖发布和回滚 | ❌ | 缺少版本控制 |

#### 🔴 必须修复

**问题 1：** 缺少 `slug` 字段，无法通过 slug 访问已发布汇报

**建议：** 添加 `slug` 字段

```prisma
slug            String   @unique  // '2026-q1'
```

**问题 2：** 缺少版本控制，无法支持覆盖发布和回滚

**建议：** 添加 `version` 字段和 `isLatest` 标记

```prisma
version         Int      @default(1)  // 发布版本号
isLatest        Boolean  @default(true)  // 是否为最新版本
```

#### 🟡 建议修复

**问题：** 只有 `snapshotPath`，缺少具体文件路径，不便于直接访问

**建议：** 添加具体文件路径字段

```prisma
reportJsonPath    String?  // report.json 路径
aiInsightsPath    String?  // ai-insights.json 路径
metaPath          String?  // meta.json 路径
pdfPath           String?  // report.pdf 路径
imagesDir         String?  // images/ 目录路径
```

---

### 7. knowledge_* tables

#### 当前设计

```prisma
model KnowledgeTerm {
  id            String   @id @default(cuid())
  name          String   @unique
  aliases       String[]
  definition    String
  category      String?
  usage         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 支持启用/停用 | ❌ | 缺少 `isActive` 字段 |
| 支持标签、问题类型、适用场景 | ❌ | 缺少标签字段 |
| 支持人工维护 | ✅ | 有 `createdAt`/`updatedAt` |
| 能被 AI 生成流程检索 | ✅ | 有索引 |

#### 🟢 可选优化

**问题 1：** 缺少启用/停用功能，无法临时禁用某些知识条目

**建议：** 添加 `isActive` 字段

```prisma
isActive      Boolean  @default(true)
```

**问题 2：** 缺少标签字段，不便于分类和检索

**建议：** 添加 `tags` 字段

```prisma
tags          String[]  // 标签数组
```

---

### 8. feishu_sync_records

#### 当前设计

```prisma
model FeishuSyncRecord {
  id              String   @id @default(cuid())
  reportPeriodId  String
  syncType        String
  status          String
  recordCount     Int
  newCount        Int      @default(0)
  updateCount     Int      @default(0)
  errorMessage    String?
  startedAt       DateTime
  completedAt     DateTime?
  createdAt       DateTime @default(now())
}
```

#### 审查结果

| 检查项 | 状态 | 说明 |
|--------|------|------|
| 能记录同步批次 | ✅ | 有 `syncType` 和 `id` |
| 记录新增/更新/失败数量 | ✅ | 有 `newCount`/`updateCount` |
| 便于排查同步失败 | ✅ | 有 `errorMessage` |

#### 🟢 可选优化

**问题：** 缺少失败记录的详细信息

**建议：** 添加 `failedRecordIds` 字段

```prisma
failedRecordIds   String[]  // 失败的飞书记录 ID 列表
```

---

## 三、修复建议汇总

### 🔴 必须修复（4 项）

| 表 | 问题 | 修复方案 |
|----|------|---------|
| report_periods | 缺少 `isCurrent` 字段 | 添加 `isCurrent Boolean @default(false)` |
| cases | 缺少同步时间字段 | 添加 `feishuUpdatedAt` 和 `syncedAt` |
| case_selection_states | 唯一约束错误 | 改为 `(caseId, reportPeriodId)` 复合唯一 |
| publications | 缺少 `slug` 和版本控制 | 添加 `slug`、`version`、`isLatest` |

### 🟡 建议修复（6 项）

| 表 | 问题 | 修复方案 |
|----|------|---------|
| cases | 缺少原始字段 | 添加 `sourceData Json?` |
| case_photos | 缺少飞书 mediaId | 添加 `feishuMediaId` |
| case_photos | 无法区分原始图和快照图 | 添加 `isSnapshot` 和 `snapshotPath` |
| ai_drafts | 缺少案例范围记录 | 添加 `caseIds String[]` |
| ai_drafts | 缺少结构化数据 | 添加 `structuredData Json?` |
| publications | 缺少具体文件路径 | 添加具体路径字段 |

### 🟢 可选优化（3 项）

| 表 | 问题 | 修复方案 |
|----|------|---------|
| knowledge_* | 缺少启用/停用 | 添加 `isActive Boolean @default(true)` |
| knowledge_* | 缺少标签 | 添加 `tags String[]` |
| feishu_sync_records | 缺少失败记录详情 | 添加 `failedRecordIds String[]` |

---

## 四、修复后的 Schema

### report_periods

```prisma
model ReportPeriod {
  id            String   @id @default(cuid())
  period        String   @unique  // '2026-q1'
  title         String?
  department    String?
  year          Int
  quarter       Int
  status        String   @default("draft")  // 'draft' | 'published' | 'archived'
  isCurrent     Boolean  @default(false)     // 是否为当前编辑期次
  publishedAt   DateTime?
  publishedBy   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  cases         Case[]
  publications  Publication[]
  selectionStates CaseSelectionState[]
  aiDrafts      AiDraft[]
  aiConfirmedInsights AiConfirmedInsight[]
  syncRecords   FeishuSyncRecord[]

  @@map("report_periods")
}
```

### cases

```prisma
model Case {
  id                String   @id @default(cuid())
  feishuRecordId    String?
  reportPeriodId    String
  customerName      String
  customerNo        String?
  area              String?
  problemType       String
  description       String?
  waterVolume       Float?
  waterVolumeStatus String?
  isIncluded        Boolean  @default(true)
  isKeyCase         Boolean  @default(false)
  isTypical         Boolean  @default(false)
  sortOrder         Int      @default(0)
  sourceData        Json?              // 飞书原始数据 JSON
  feishuUpdatedAt   DateTime?          // 飞书记录最后更新时间
  syncedAt          DateTime?          // 最后同步时间
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  reportPeriod      ReportPeriod @relation(fields: [reportPeriodId], references: [id])
  photos            CasePhoto[]
  selectionStates   CaseSelectionState[]

  @@unique([feishuRecordId, reportPeriodId])
  @@index([reportPeriodId])
  @@index([isIncluded])
  @@index([problemType])
  @@map("cases")
}
```

### case_photos

```prisma
model CasePhoto {
  id              String   @id @default(cuid())
  caseId          String
  feishuFileKey   String?
  feishuMediaId   String?            // 飞书 media_id
  url             String?
  localPath       String?
  isSnapshot      Boolean  @default(false)  // 是否为发布快照图
  snapshotPath    String?            // 快照存储路径
  sortOrder       Int      @default(0)
  createdAt       DateTime @default(now())

  case            Case @relation(fields: [caseId], references: [id], onDelete: Cascade)

  @@index([caseId])
  @@map("case_photos")
}
```

### case_selection_states

```prisma
model CaseSelectionState {
  id              String   @id @default(cuid())
  caseId          String
  reportPeriodId  String
  isIncluded      Boolean  @default(true)
  isKeyCase       Boolean  @default(false)
  isTypical       Boolean  @default(false)
  reason          String?
  changedBy       String?
  changedAt       DateTime @default(now())

  case            Case @relation(fields: [caseId], references: [id], onDelete: Cascade)
  reportPeriod    ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@unique([caseId, reportPeriodId])
  @@map("case_selection_states")
}
```

### ai_drafts

```prisma
model AiDraft {
  id              String   @id @default(cuid())
  reportPeriodId  String
  contentType     String             // 'chapter5' | 'chapter6' | 'summary'
  content         String
  structuredData  Json?              // 结构化数据（rootCauses、improvements 等）
  caseIds         String[]           // 生成时使用的案例 ID 列表
  model           String?
  promptVersion   String?
  status          String   @default("draft")  // 'draft' | 'rejected'
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  reportPeriod    ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@index([reportPeriodId])
  @@index([contentType])
  @@map("ai_drafts")
}
```

### ai_confirmed_insights

```prisma
model AiConfirmedInsight {
  id              String   @id @default(cuid())
  reportPeriodId  String
  contentType     String
  content         String
  structuredData  Json?              // 结构化数据
  sourceDraftId   String?
  confirmedBy     String?
  confirmedAt     DateTime @default(now())
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  reportPeriod    ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@unique([reportPeriodId, contentType])
  @@index([reportPeriodId])
  @@map("ai_confirmed_insights")
}
```

### publications

```prisma
model Publication {
  id                String   @id @default(cuid())
  reportPeriodId    String
  period            String
  slug              String   @unique  // '2026-q1'
  version           Int      @default(1)
  isLatest          Boolean  @default(true)
  snapshotPath      String
  reportJsonPath    String?
  aiInsightsPath    String?
  metaPath          String?
  pdfPath           String?
  imagesDir         String?
  caseCount         Int
  keyCaseCount      Int
  typicalCaseCount  Int
  totalWaterVolume  Float?
  publishedAt       DateTime @default(now())
  publishedBy       String?
  createdAt         DateTime @default(now())

  reportPeriod      ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@index([reportPeriodId])
  @@index([period])
  @@map("publications")
}
```

### knowledge_terms

```prisma
model KnowledgeTerm {
  id            String   @id @default(cuid())
  name          String   @unique
  aliases       String[]
  definition    String
  category      String?
  tags          String[]           // 标签数组
  usage         String?
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@index([category])
  @@index([isActive])
  @@map("knowledge_terms")
}
```

### knowledge_problem_types

```prisma
model KnowledgeProblemType {
  id                    String   @id @default(cuid())
  name                  String   @unique
  definition            String
  typicalExpressions    String[]
  riskPoints            String[]
  severity              String?
  tags                  String[]           // 标签数组
  isActive              Boolean  @default(true)
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  @@index([isActive])
  @@map("knowledge_problem_types")
}
```

### knowledge_cause_patterns

```prisma
model KnowledgeCausePattern {
  id                       String   @id @default(cuid())
  category                 String
  name                     String
  applicableProblemTypes   String[]
  typicalExpressions       String[]
  caseCharacteristics      String[]
  formalDescription        String?
  tags                     String[]           // 标签数组
  isActive                 Boolean  @default(true)
  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  @@index([category])
  @@index([isActive])
  @@map("knowledge_cause_patterns")
}
```

### knowledge_improvement_patterns

```prisma
model KnowledgeImprovementPattern {
  id                       String   @id @default(cuid())
  category                 String
  name                     String
  applicableProblemTypes   String[]
  specificMeasures         String[]
  expectedEffect           String?
  formalDescription        String?
  tags                     String[]           // 标签数组
  isActive                 Boolean  @default(true)
  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  @@index([category])
  @@index([isActive])
  @@map("knowledge_improvement_patterns")
}
```

### feishu_sync_records

```prisma
model FeishuSyncRecord {
  id                String   @id @default(cuid())
  reportPeriodId    String
  syncType          String
  status            String
  recordCount       Int
  newCount          Int      @default(0)
  updateCount       Int      @default(0)
  failedCount       Int      @default(0)
  failedRecordIds   String[]           // 失败的飞书记录 ID 列表
  errorMessage      String?
  startedAt         DateTime
  completedAt       DateTime?
  createdAt         DateTime @default(now())

  reportPeriod      ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@index([reportPeriodId])
  @@index([status])
  @@map("feishu_sync_records")
}
```

---

## 五、是否建议进入 Prisma 接入

### 结论

**建议先修复必须修复的问题，再进入 Prisma 接入**

### 修复优先级

1. **第一优先级**（必须修复）
   - report_periods: 添加 `isCurrent`
   - cases: 添加 `feishuUpdatedAt` 和 `syncedAt`
   - case_selection_states: 修改唯一约束
   - publications: 添加 `slug`、`version`、`isLatest`

2. **第二优先级**（建议修复）
   - cases: 添加 `sourceData`
   - case_photos: 添加 `feishuMediaId`、`isSnapshot`、`snapshotPath`
   - ai_drafts: 添加 `caseIds`、`structuredData`
   - publications: 添加具体文件路径字段

3. **第三优先级**（可选优化）
   - knowledge_*: 添加 `isActive`、`tags`
   - feishu_sync_records: 添加 `failedRecordIds`

### 下一步

1. 修复 POSTGRES-SCHEMA-DESIGN.md 中的表结构
2. 验证修复后的 Schema 能满足所有业务需求
3. 进入 Prisma 第一阶段：安装依赖、创建 schema.prisma、运行迁移

---

## 六、附录：业务流程验证

### 飞书同步流程

```
飞书多维表格
    │
    ▼
sync-feishu.mjs
    │
    ├── 检查 feishuUpdatedAt vs syncedAt
    │
    ▼
Postgres: cases 表
    │
    ├── 更新 sourceData
    ├── 更新 feishuUpdatedAt
    ├── 更新 syncedAt
    │
    ▼
Postgres: feishu_sync_records 表
    │
    ├── 记录 syncType
    ├── 记录 newCount/updateCount/failedCount
    ├── 记录 failedRecordIds
```

### 案例审核流程

```
工作台显示案例
    │
    ▼
用户标记：纳入/排除、重点/典型
    │
    ▼
Postgres: case_selection_states 表
    │
    ├── 按 (caseId, reportPeriodId) 唯一
    ├── 记录 isIncluded/isKeyCase/isTypical
    ├── 记录 changedBy/changedAt
```

### AI 内容生成流程

```
用户点击"生成 AI 草稿"
    │
    ▼
调用 DeepSeek API
    │
    ▼
Postgres: ai_drafts 表
    │
    ├── 记录 caseIds（案例范围）
    ├── 记录 structuredData（结构化数据）
    ├── 记录 model/promptVersion
    │
    ▼
工作台显示草稿
    │
    ▼
用户编辑/确认
    │
    ▼
Postgres: ai_confirmed_insights 表
    │
    ├── 记录 sourceDraftId
    ├── 记录 confirmedBy/confirmedAt
```

### 发布流程

```
用户点击"发布汇报"
    │
    ▼
从 Postgres 读取：
  - included cases
  - confirmed AI contents
  - report meta
    │
    ▼
生成 JSON 快照：
  - data/published-reports/[slug]/report.json
  - data/published-reports/[slug]/ai-insights.json
  - data/published-reports/[slug]/meta.json
  - data/published-reports/[slug]/images/*
  - data/published-reports/[slug]/report.pdf
    │
    ▼
Postgres: publications 表
    │
    ├── 记录 slug
    ├── 记录 version/isLatest
    ├── 记录 snapshotPath 和具体文件路径
    ├── 记录 publishedAt/publishedBy
```

### 覆盖发布流程

```
用户点击"重新发布"
    │
    ▼
检查是否存在该 slug 的发布记录
    │
    ├── 存在：version + 1，isLatest = true
    │         旧版本 isLatest = false
    │
    ├── 不存在：version = 1，isLatest = true
    │
    ▼
生成新的 JSON 快照
    │
    ▼
更新 publications 表
```

### 回滚流程

```
用户点击"回滚上一版"
    │
    ▼
查找该 slug 的上一个版本
    │
    ├── 找到：将该版本 isLatest = true
    │         当前版本 isLatest = false
    │
    ├── 未找到：提示"没有可回滚的版本"
    │
    ▼
更新 publications 表
```
