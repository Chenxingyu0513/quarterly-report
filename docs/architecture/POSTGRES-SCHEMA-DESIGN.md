# Postgres Schema 设计

> 定义正式数据层的表结构、字段设计和迁移策略

---

## 一、技术选型

### ORM 选择：Prisma

**选择 Prisma 的原因：**

| 维度 | Prisma | Drizzle |
|------|--------|---------|
| Schema 定义 | 声明式 `.prisma` 文件，可读性强 | TypeScript 代码定义 |
| 迁移工具 | `prisma migrate` 成熟稳定 | 手动编写 SQL 或代码迁移 |
| Railway 适配 | 原生支持，一键连接 | 需要手动配置 |
| 类型安全 | 自动生成 TypeScript 类型 | 类型安全，但需要手动维护 |
| 学习曲线 | 中等，文档完善 | 较低，但生态较小 |
| 社区生态 | 成熟，插件丰富 | 较新，生态较小 |

**结论：** 选择 Prisma，原因：
1. 迁移工具成熟，适合 Railway Postgres
2. Schema 可读性强，便于团队协作
3. 自动生成 TypeScript 类型，减少手动维护
4. Railway 原生支持，配置简单

---

## 二、数据职责划分

### 飞书（采集层）

**职责：**
- 收集案例素材（问题描述、现场图片、水表信息）
- 提供协作编辑入口
- 作为原始输入源

**不负责：**
- 不存储案例审核状态
- 不存储 AI 生成内容
- 不存储发布记录

### Postgres（业务层）

**职责：**
- 案例主数据和状态管理
- AI 内容管理（草稿、确认版本）
- 发布记录
- 知识库条目
- 飞书同步记录

**不负责：**
- 不存储已发布快照的完整内容
- 不替代飞书的协作功能

### JSON 快照（归档层）

**职责：**
- 保存已发布版本的完整快照
- 供 `/reports/[slug]` 只读访问
- 发布后默认冻结

**不负责：**
- 不作为编辑数据源
- 不存储业务状态

### 知识库（辅助层）

**职责：**
- 提供行业术语参考
- 提供问题类型定义
- 提供原因归纳模板
- 提供整改建议参考

**不负责：**
- 不覆盖真实案例事实
- 不强制套用模板

---

## 三、表结构设计

### 1. report_periods（汇报期次）

```prisma
model ReportPeriod {
  id            String   @id @default(cuid())
  period        String   @unique  // '2026-q1'
  title         String?             // '2026年第一季度汇报'
  department    String?             // '客服区'
  year          Int                 // 2026
  quarter       Int                 // 1
  status        String   @default("draft")  // 'draft' | 'published' | 'archived'
  isCurrent     Boolean  @default(false)     // 是否为当前编辑期次
  publishedAt   DateTime?
  publishedBy   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  // 关联
  cases         Case[]
  publications  Publication[]
  aiDrafts      AiDraft[]
  aiConfirmedInsights AiConfirmedInsight[]
  syncRecords   FeishuSyncRecord[]

  @@map("report_periods")
}
```

**字段说明：**
- `period`：期次标识，格式 `YYYY-QN`，唯一
- `status`：期次状态，draft/published/archived
- `isCurrent`：是否为当前编辑期次，同一时间只能有一个 `true`
- `year`/`quarter`：便于查询和排序

---

### 2. cases（案例主表）

```prisma
model Case {
  id                String   @id @default(cuid())
  feishuRecordId    String?            // 飞书记录 ID
  reportPeriodId    String
  customerName      String
  customerNo        String?            // 客户编号
  area              String?            // 区域
  problemType       String             // 问题类型
  description       String?            // 问题描述
  waterVolume       Float?             // 涉及水量
  waterVolumeStatus String?            // 水量状态：'quantified' | 'unquantified' | 'not_applicable'
  sortOrder         Int      @default(0)      // 排序顺序
  sourceData        Json?              // 飞书原始数据 JSON
  feishuUpdatedAt   DateTime?          // 飞书记录最后更新时间
  syncedAt          DateTime?          // 最后同步时间
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  // 关联
  reportPeriod      ReportPeriod @relation(fields: [reportPeriodId], references: [id])
  photos            CasePhoto[]
  selectionStates   CaseSelectionState[]

  @@unique([feishuRecordId, reportPeriodId])
  @@unique([id, reportPeriodId]) // 复合唯一：供 CaseSelectionState 复合外键引用，保证期次一致
  @@index([reportPeriodId])
  @@index([problemType])
  @@map("cases")
}
```

**字段说明：**
- `feishuRecordId`：飞书记录 ID，用于同步，与 `reportPeriodId` 组成复合唯一
- `waterVolumeStatus`：水量状态分类
- `sourceData`：飞书原始数据 JSON，便于追溯
- `feishuUpdatedAt`：飞书记录最后更新时间，用于增量同步
- `syncedAt`：最后同步时间，用于判断是否需要更新

> **设计决策：** 选择状态（isIncluded/isKeyCase/isTypical）仅保留在 `case_selection_states` 表，Case 表不冗余。详见 case_selection_states 章节说明。

---

### 3. case_photos（案例图片）

```prisma
model CasePhoto {
  id              String   @id @default(cuid())
  caseId          String
  feishuFileKey   String?            // 飞书文件 key
  feishuMediaId   String?            // 飞书 media_id，用于 API 获取
  url             String?            // 飞书图片 URL
  localPath       String?            // 本地存储路径
  isSnapshot      Boolean  @default(false)  // 是否为发布快照图
  snapshotPath    String?            // 快照存储路径
  sortOrder       Int      @default(0)
  createdAt       DateTime @default(now())

  // 关联
  case            Case @relation(fields: [caseId], references: [id], onDelete: Cascade)

  @@index([caseId])
  @@map("case_photos")
}
```

**字段说明：**
- `feishuFileKey`：飞书文件标识，用于下载
- `feishuMediaId`：飞书 media_id，用于 API 获取
- `localPath`：本地存储路径，用于已发布快照
- `isSnapshot`：是否为发布快照图
- `snapshotPath`：快照存储路径

---

### 4. case_selection_states（案例选择状态）

```prisma
model CaseSelectionState {
  id              String   @id @default(cuid())
  caseId          String
  reportPeriodId  String
  isIncluded      Boolean  @default(true)
  isKeyCase       Boolean  @default(false)
  isTypical       Boolean  @default(false)
  reason          String?            // 选择/排除原因
  changedBy       String?            // 操作人
  changedAt       DateTime @default(now())

  // 关联 — 复合外键保证 reportPeriodId 与 Case 一致
  case            Case @relation(fields: [caseId, reportPeriodId], references: [id, reportPeriodId], onDelete: Cascade)

  @@unique([caseId, reportPeriodId])
  @@map("case_selection_states")
}
```

**字段说明：**
- 按 `(caseId, reportPeriodId)` 复合唯一，支持同一案例在不同期次有不同状态
- 复合外键 `(caseId, reportPeriodId)` → `cases(id, reportPeriodId)`，数据库层强制选择状态的期次与 Case 一致，杜绝跨期次串表
- `reason`：选择或排除的原因
- `changedBy`：操作人标识
- `changedAt`：操作时间

> **设计决策：** `isIncluded`/`isKeyCase`/`isTypical` 是本表专属职责，Case 表不冗余这三个字段。CaseSelectionState 是选择状态的唯一正式来源（source of truth）。
>
> **第二阶段同步策略（方案 A）：** 当前阶段采用"镜像写入"——每次飞书同步时，将 TS 数据中的 isIncluded/isKeyCase/isTypical 覆盖写入 Postgres。Postgres 不独立维护选择状态，仅作为并行验证层。后续第三阶段切换到 Postgres 后，选择状态才由工作台直接写入 Postgres，届时改为"仅初始化缺失记录"（方案 B）。

---

### 5. ai_drafts（AI 初稿）

```prisma
model AiDraft {
  id              String   @id @default(cuid())
  reportPeriodId  String
  contentType     String             // 'chapter5' | 'chapter6' | 'summary'
  content         String             // AI 生成的内容
  structuredData  Json?              // 结构化数据（rootCauses、improvements 等）
  caseIds         String[]           // 生成时使用的案例 ID 列表
  model           String?            // 使用的 AI 模型
  promptVersion   String?            // prompt 版本
  status          String   @default("draft")  // 'draft' | 'rejected'
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // 关联
  reportPeriod       ReportPeriod        @relation(fields: [reportPeriodId], references: [id])
  confirmedInsights  AiConfirmedInsight[]

  @@index([reportPeriodId])
  @@index([contentType])
  @@map("ai_drafts")
}
```

**字段说明：**
- `contentType`：内容类型，第五章/第六章/摘要
- `structuredData`：结构化数据，存储 rootCauses、improvements 等
- `caseIds`：生成时使用的案例 ID 列表，便于追溯
- `status`：草稿状态，draft/rejected
- `model`/`promptVersion`：记录 AI 生成参数

---

### 6. ai_confirmed_insights（正式确认内容）

```prisma
model AiConfirmedInsight {
  id              String   @id @default(cuid())
  reportPeriodId  String
  contentType     String             // 'chapter5' | 'chapter6' | 'summary'
  content         String             // 确认后的内容
  structuredData  Json?              // 结构化数据
  sourceDraftId   String?            // 来源草稿 ID
  confirmedBy     String?            // 确认人
  confirmedAt     DateTime @default(now())
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // 关联
  reportPeriod    ReportPeriod @relation(fields: [reportPeriodId], references: [id])
  sourceDraft     AiDraft?    @relation(fields: [sourceDraftId], references: [id], onDelete: SetNull)

  @@unique([reportPeriodId, contentType])
  @@index([reportPeriodId])
  @@map("ai_confirmed_insights")
}
```

**字段说明：**
- `structuredData`：结构化数据，存储 rootCauses、improvements 等
- `sourceDraftId`：来源草稿 ID，外键关联 `ai_drafts.id`，删除草稿时置空（SetNull）
- `confirmedBy`/`confirmedAt`：确认操作记录
- 唯一约束：每个期次每种类型只有一个确认版本

---

### 7. publications（发布记录）

```prisma
model Publication {
  id                String   @id @default(cuid())
  reportPeriodId    String
  period            String             // '2026-q1'
  slug              String             // '2026-q1'
  version           Int      @default(1)
  isLatest          Boolean  @default(true)
  snapshotPath      String             // 'data/published-reports/2026-q1'
  reportJsonPath    String?            // report.json 路径
  aiInsightsPath    String?            // ai-insights.json 路径
  metaPath          String?            // meta.json 路径
  pdfPath           String?            // report.pdf 路径
  imagesDir         String?            // images/ 目录路径
  caseCount         Int                // 总案例数
  keyCaseCount      Int                // 重点案例数
  typicalCaseCount  Int                // 典型案例数
  totalWaterVolume  Float?             // 总涉及水量
  publishedAt       DateTime @default(now())
  publishedBy       String?            // 发布人
  createdAt         DateTime @default(now())

  // 关联
  reportPeriod      ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@unique([slug, version])
  @@index([reportPeriodId])
  @@index([period])
  @@map("publications")
}
```

**字段说明：**
- `slug`：URL slug，与 `version` 组成复合唯一，支持同一期次多次发布
- `version`：发布版本号，支持覆盖发布和回滚
- `isLatest`：是否为最新版本，由应用层保证同一 slug 只有一条 latest
- `snapshotPath`：快照存储路径
- `reportJsonPath`/`aiInsightsPath`/`metaPath`/`pdfPath`/`imagesDir`：具体文件路径
- `caseCount`/`keyCaseCount`/`typicalCaseCount`：统计信息
- `totalWaterVolume`：总涉及水量

---

### 8. knowledge_terms（术语库）

```prisma
model KnowledgeTerm {
  id            String   @id @default(cuid())
  name          String   @unique
  aliases       String[]            // 别名数组
  definition    String
  category      String?             // 分类：'设备' | '违规行为' | '操作' | '规范'
  tags          String[]            // 标签数组
  usage         String?             // 使用说明
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@index([category])
  @@index([isActive])
  @@map("knowledge_terms")
}
```

**字段说明：**
- `name`：术语名称，唯一
- `aliases`：别名数组，支持模糊匹配
- `category`：分类，便于筛选
- `tags`：标签数组，便于分类和检索
- `isActive`：是否启用，支持临时禁用

---

### 9. knowledge_problem_types（问题类型库）

```prisma
model KnowledgeProblemType {
  id                    String   @id @default(cuid())
  name                  String   @unique
  definition            String
  typicalExpressions    String[]         // 典型表述
  riskPoints            String[]         // 风险点
  severity              String?          // 'high' | 'medium' | 'low'
  tags                  String[]         // 标签数组
  isActive              Boolean  @default(true)
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt

  @@index([isActive])
  @@map("knowledge_problem_types")
}
```

**字段说明：**
- `typicalExpressions`：典型表述数组，供 AI 参考
- `riskPoints`：风险点数组，供 AI 参考
- `severity`：严重程度
- `tags`：标签数组，便于分类和检索
- `isActive`：是否启用，支持临时禁用

---

### 10. knowledge_cause_patterns（原因归纳库）

```prisma
model KnowledgeCausePattern {
  id                       String   @id @default(cuid())
  category                 String             // 原因类别
  name                     String
  applicableProblemTypes   String[]           // 适用问题类型
  typicalExpressions       String[]           // 典型表述
  caseCharacteristics      String[]           // 案例特征
  formalDescription        String?            // 正式描述
  tags                     String[]           // 标签数组
  isActive                 Boolean  @default(true)
  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  @@index([category])
  @@index([isActive])
  @@map("knowledge_cause_patterns")
}
```

**字段说明：**
- `applicableProblemTypes`：适用问题类型数组
- `caseCharacteristics`：案例特征数组，用于匹配
- `formalDescription`：正式表述，供 AI 参考
- `tags`：标签数组，便于分类和检索
- `isActive`：是否启用，支持临时禁用

---

### 11. knowledge_improvement_patterns（整改建议库）

```prisma
model KnowledgeImprovementPattern {
  id                       String   @id @default(cuid())
  category                 String             // 建议类别
  name                     String
  applicableProblemTypes   String[]           // 适用问题类型
  specificMeasures         String[]           // 具体措施
  expectedEffect           String?            // 预期效果
  formalDescription        String?            // 正式描述
  tags                     String[]           // 标签数组
  isActive                 Boolean  @default(true)
  createdAt                DateTime @default(now())
  updatedAt                DateTime @updatedAt

  @@index([category])
  @@index([isActive])
  @@map("knowledge_improvement_patterns")
}
```

**字段说明：**
- `specificMeasures`：具体措施数组
- `expectedEffect`：预期效果
- `formalDescription`：正式表述，供 AI 参考
- `tags`：标签数组，便于分类和检索
- `isActive`：是否启用，支持临时禁用

---

### 12. feishu_sync_records（飞书同步记录）

```prisma
model FeishuSyncRecord {
  id                String   @id @default(cuid())
  reportPeriodId    String
  syncType          String             // 'full' | 'incremental'
  status            String             // 'success' | 'failed' | 'partial'
  recordCount       Int                // 同步记录数
  newCount          Int      @default(0)  // 新增记录数
  updateCount       Int      @default(0)  // 更新记录数
  failedCount       Int      @default(0)  // 失败记录数
  failedRecordIds   String[]           // 失败的飞书记录 ID 列表
  errorMessage      String?            // 错误信息
  startedAt         DateTime
  completedAt       DateTime?
  createdAt         DateTime @default(now())

  // 关联
  reportPeriod      ReportPeriod @relation(fields: [reportPeriodId], references: [id])

  @@index([reportPeriodId])
  @@index([status])
  @@map("feishu_sync_records")
}
```

**字段说明：**
- `syncType`：同步类型，全量/增量
- `status`：同步状态
- `recordCount`/`newCount`/`updateCount`/`failedCount`：同步统计
- `failedRecordIds`：失败的飞书记录 ID 列表，便于排查
- `errorMessage`：错误信息
- `startedAt`/`completedAt`：同步时间记录

---


### 13. user_operation_logs（用户操作日志）

记录系统操作审计轨迹。每次同步、发布、AI 生成等操作记录一条日志。

model UserOperationLog {
  id             String   @id @default(cuid())
  reportPeriodId String?
  action         String
  detail         String?
  operator       String?
  ipAddress      String?
  status         String   @default("success")
  errorMessage   String?
  durationMs     Int?
  createdAt      DateTime @default(now())

  @@index([reportPeriodId])
  @@index([action])
  @@index([createdAt])
  @@map("user_operation_logs")
}

### 14. customer_master（客户主数据）

从 Oracle 导入的客户基础信息，用于案例户名、区域、地址的补充和校验。

model CustomerMaster {
  registrationNumber  String   @id
  customerName        String?
  area                String?
  installationAddress String?
  source              String   @default("oracle")
  importedAt          DateTime @default(now())
  batchId             String?
  isValid             Boolean  @default(true)
  invalidReason       String?
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  @@index([area])
  @@index([customerName])
  @@map("customer_master")
}

## 四、ER 关系图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              report_periods                                  │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │ id, period, title, department, year, quarter, status, isCurrent    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                    │                    │                    │
                    │                    │                    │
                    ▼                    ▼                    ▼
┌─────────────────────────────┐ ┌─────────────────┐ ┌─────────────────────────┐
│          cases              │ │   ai_drafts     │ │  ai_confirmed_insights  │
│  ┌───────────────────────┐  │ │  ┌───────────┐  │ │  ┌───────────────────┐  │
│  │ id, feishuRecordId,   │  │ │  │ id,       │  │ │  │ id, contentType,  │  │
│  │ customerName,         │  │ │  │ content   │  │ │  │ content,          │  │
│  │ problemType,          │  │ │  │ Type,     │  │ │  │ structuredData,   │  │
│  │ isIncluded,           │  │ │  │ content,  │  │ │  │ sourceDraftId,    │  │
│  │ sourceData,           │  │ │  │ structured│  │ │  │ confirmedBy, ...  │  │
│  │ feishuUpdatedAt, ...  │  │ │  │ Data,     │  │ │  └───────────────────┘  │
│  └───────────────────────┘  │ │  │ caseIds   │  │ └─────────────────────────┘
└─────────────────────────────┘ │  │ status    │  │
                    │           │  └───────────┘  │
                    ▼           └─────────────────┘
┌─────────────────────────────┐ ┌─────────────────────────────────────────────┐
│       case_photos           │ │            publications                      │
│  ┌───────────────────────┐  │ │  ┌─────────────────────────────────────┐   │
│  │ id, caseId,           │  │ │  │ id, reportPeriodId, period,         │   │
│  │ feishuFileKey,        │  │ │  │ slug, version, isLatest,            │   │
│  │ feishuMediaId,        │  │ │  │ snapshotPath, reportJsonPath,       │   │
│  │ url, localPath,       │  │ │  │ aiInsightsPath, pdfPath, ...        │   │
│  │ isSnapshot,           │  │ │  └─────────────────────────────────────┘   │
│  │ snapshotPath          │  │ └─────────────────────────────────────────────┘
│  └───────────────────────┘  │
└─────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────┐
│   case_selection_states     │
│  ┌───────────────────────┐  │
│  │ id, caseId,           │  │
│  │ reportPeriodId,       │  │
│  │ isIncluded,           │  │
│  │ isKeyCase,            │  │
│  │ isTypical, ...        │  │
│  └───────────────────────┘  │
└─────────────────────────────┘

┌─────────────────────────────┐ ┌─────────────────────────────┐
│    knowledge_terms          │ │  knowledge_problem_types     │
│  ┌───────────────────────┐  │ │  ┌───────────────────────┐  │
│  │ id, name, aliases,    │  │ │  │ id, name, definition, │  │
│  │ definition, category, │  │ │  │ typicalExpressions,   │  │
│  │ tags, isActive        │  │ │  │ riskPoints, severity, │  │
│  └───────────────────────┘  │ │  │ tags, isActive        │  │
└─────────────────────────────┘ │  └───────────────────────┘  │
                                └─────────────────────────────┘
┌─────────────────────────────┐ ┌─────────────────────────────┐
│ knowledge_cause_patterns    │ │ knowledge_improvement_patterns│
│  ┌───────────────────────┐  │ │  ┌───────────────────────┐  │
│  │ id, category, name,   │  │ │  │ id, category, name,   │  │
│  │ applicableProblem     │  │ │  │ applicableProblem     │  │
│  │ Types, typical        │  │ │  │ Types, specific       │  │
│  │ Expressions, tags,    │  │ │  │ Measures, tags,       │  │
│  │ isActive              │  │ │  │ isActive              │  │
│  └───────────────────────┘  │ │  └───────────────────────┘  │
└─────────────────────────────┘ └─────────────────────────────┘

┌─────────────────────────────┐
│   feishu_sync_records       │
│  ┌───────────────────────┐  │
│  │ id, reportPeriodId,   │  │
│  │ syncType, status,     │  │
│  │ recordCount,          │  │
│  │ newCount, updateCount,│  │
│  │ failedCount,          │  │
│  │ failedRecordIds, ...  │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

---

## 五、迁移策略

### 第一阶段：Schema 设计与 Prisma 接入

**目标：** 建立 Postgres 连接，创建表结构，不切换业务逻辑

**任务：**
1. Railway 创建 Postgres 实例
2. 安装 Prisma 依赖
3. 创建 `prisma/schema.prisma` 文件
4. 运行 `prisma migrate dev` 创建表结构
5. 生成 Prisma Client

**数据来源：**
- 案例数据：继续来自飞书
- AI 内容：继续使用本地 TypeScript 文件
- 发布快照：继续使用 JSON 文件

**验证：**
- Prisma 连接成功
- 表结构创建成功
- 可以手动插入测试数据

### 第二阶段：飞书数据同步到 Postgres

**目标：** 飞书数据同步到 Postgres，工作台仍可保留现有 TS 数据文件作为回退

**任务：**
1. 修改 `scripts/sync-feishu.mjs`，同步到 Postgres
2. 创建同步记录
3. 验证数据一致性
4. 保留 TypeScript 文件作为备份

**数据来源：**
- 案例数据：飞书 → Postgres（新增）+ 飞书 → TypeScript（保留）
- AI 内容：继续使用本地 TypeScript 文件
- 发布快照：继续使用 JSON 文件

**验证：**
- 飞书数据同步到 Postgres 成功
- TypeScript 文件仍然可用
- 数据一致性验证通过

### 第三阶段：工作台切换到 Postgres

**目标：** 案例选择、AI 草稿、正式 AI 内容、发布记录改为读写 Postgres

**任务：**
1. 修改工作台 API，读写 Postgres
2. 案例列表从 Postgres 读取
3. 案例状态更新写入 Postgres
4. AI 内容管理从 Postgres 读写
5. 发布功能从 Postgres 生成快照

**数据来源：**
- 案例数据：Postgres
- AI 内容：Postgres
- 发布快照：Postgres → JSON

**验证：**
- 工作台功能正常
- 数据读写正确
- TypeScript 文件不再使用

### 第四阶段：发布从 Postgres 生成 JSON 快照

**目标：** 发布时从 Postgres 生成 JSON 快照，逐步减少对 src/data/*.ts 运行期数据的依赖

**任务：**
1. 修改发布 API，从 Postgres 读取数据
2. 生成 JSON 快照
3. 验证快照内容正确
4. 移除对 TypeScript 数据文件的依赖

**数据来源：**
- 案例数据：Postgres
- AI 内容：Postgres
- 发布快照：Postgres → JSON

**验证：**
- 发布功能正常
- JSON 快照内容正确
- TypeScript 文件可以删除

---

## 六、环境变量

### 当前必须

| 变量 | 说明 |
|------|------|
| `WORKSTATION_PASSWORD` | 工作台登录口令 |
| `AUTH_SECRET` | Cookie 签名密钥 |
| `PUBLISH_BASE_URL` | 公网访问地址 |

### 按需配置

| 变量 | 说明 |
|------|------|
| `FEISHU_APP_ID` | 飞书应用 ID |
| `FEISHU_APP_SECRET` | 飞书应用密钥 |
| `FEISHU_APP_TOKEN` | 多维表格 token |
| `FEISHU_TABLE_ID` | 多维表格 ID |
| `DEEPSEEK_API_KEY` | DeepSeek API 密钥 |

### 未来新增

| 变量 | 说明 | 何时需要 |
|------|------|---------|
| `DATABASE_URL` | Postgres 连接字符串 | 第一阶段 |
| `WORKSTATION_DATA_SOURCE` | 工作台案例数据源：`postgres` 或 `legacy`；未配置默认 `legacy`，数据库故障时不自动回退 | 第三阶段 |

---

## 七、Prisma 配置

### schema.prisma

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ... 表定义见上文
```

### 安装依赖

```bash
npm install prisma @prisma/client
npx prisma init
```

### 运行迁移

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### Railway 配置

1. 在 Railway 项目中创建 Postgres 实例
2. 获取 `DATABASE_URL` 环境变量
3. 在应用中配置 `DATABASE_URL`
4. 运行迁移创建表结构

---

## 八、风险与缓解

### 风险 1：迁移过程中数据不一致

**缓解：**
- 分阶段迁移，每阶段验证
- 保留旧数据源作为备份
- 迁移脚本支持回滚

### 风险 2：Postgres 连接失败

**缓解：**
- Railway Postgres 有自动备份
- 实现连接池和重试机制
- 关键操作记录日志

### 风险 3：性能问题

**缓解：**
- 合理设计索引
- 使用连接池
- 监控查询性能

### 风险 4：数据丢失

**缓解：**
- Railway 自动备份
- 定期手动备份
- 发布快照独立存储

---

## 九、总结

### 选择 Prisma 的原因

1. 迁移工具成熟，适合 Railway Postgres
2. Schema 可读性强，便于团队协作
3. 自动生成 TypeScript 类型，减少手动维护
4. Railway 原生支持，配置简单

### 分阶段迁移路线

1. **第一阶段**：Schema 设计与 Prisma 接入（只建表，不切换业务）
2. **第二阶段**：飞书数据同步到 Postgres（双写，保留回退）
3. **第三阶段**：工作台切换到 Postgres（读写 Postgres）
4. **第四阶段**：发布从 Postgres 生成 JSON 快照（移除 TS 依赖）

### 下一步

1. ✅ Schema 审查完成 → [SCHEMA-REVIEW.md](SCHEMA-REVIEW.md)
2. 安装 Prisma 依赖
3. 创建 `prisma/schema.prisma` 文件
4. Railway 创建 Postgres 实例
5. 运行迁移创建表结构
