# 数据架构设计

> 定义项目的数据分层、职责边界和演进路线

---

## 一、数据分层架构

### 当前架构（v1）

```
┌─────────────────────────────────────────────────────────────┐
│                        飞书多维表格                          │
│                   （唯一数据源 + 采集入口）                    │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      本地 TypeScript 文件                     │
│              quality-issues.ts / ai-insights.ts              │
│                    （运行时业务数据源）                        │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  data/published-reports/                     │
│                   （已发布冻结快照）                          │
└─────────────────────────────────────────────────────────────┘
```

### 目标架构（v2）

```
┌─────────────────────────────────────────────────────────────┐
│                        飞书多维表格                          │
│              （采集入口 / 协作入口 / 原始素材源）               │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Postgres 数据库                         │
│                    （正式业务数据层）                          │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐            │
│  │   案例主数据  │ │  AI 内容管理 │ │  发布记录    │            │
│  └─────────────┘ └─────────────┘ └─────────────┘            │
│  ┌─────────────┐ ┌─────────────┐                            │
│  │   知识库     │ │  用户会话    │                            │
│  └─────────────┘ └─────────────┘                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  data/published-reports/                     │
│              （已发布冻结快照 / 只读归档）                      │
└─────────────────────────────────────────────────────────────┘
```

---

## 二、各层职责边界

### 1. 飞书（采集层）

**职责：**
- 收集案例素材（问题描述、现场图片、水表信息）
- 提供协作编辑入口（多人同时编辑、评论）
- 作为原始输入源（不存储业务状态）

**不负责：**
- 不存储案例审核状态（纳入/排除）
- 不存储 AI 生成内容
- 不存储发布记录
- 不作为业务查询数据源

**数据流向：** 飞书 → Postgres（单向同步）

### 2. Postgres（业务层）

**职责：**
- 案例主数据（完整案例信息）
- 案例状态管理（纳入/排除、重点/典型标记）
- AI 内容管理（草稿、确认版本、版本历史）
- 发布记录（发布时间、期次、快照路径）
- 知识库条目（术语、问题类型、原因归纳、整改建议）
- 用户会话（可选，用于审计）

**不负责：**
- 不存储已发布快照的完整内容（由 JSON 文件承担）
- 不替代飞书的协作功能

**数据流向：** 飞书同步入 → 工作台读写 → 发布时生成快照

### 3. JSON 快照（归档层）

**职责：**
- 保存已发布版本的完整快照
- 供 `/reports/[slug]` 只读访问
- 发布后默认冻结，不受后续修改影响

**不负责：**
- 不作为编辑数据源
- 不存储业务状态
- 不支持复杂查询

**数据流向：** Postgres → 发布时生成 → 只读访问

### 4. 知识库（辅助层）

**职责：**
- 提供行业术语参考
- 提供问题类型定义
- 提供原因归纳模板
- 提供整改建议参考

**不负责：**
- 不覆盖真实案例事实
- 不替代案例具体描述
- 不强制套用模板

**数据流向：** 人工维护 → AI 生成时召回 → 辅助表达

---

## 三、为什么选择 Postgres

### 对比分析

| 维度 | Postgres | SQLite | JSON 文件 |
|------|----------|--------|-----------|
| 部署环境 | Railway 原生支持 | 需要文件挂载 | 需要文件挂载 |
| 并发能力 | 优秀 | 有限 | 无 |
| 数据查询 | SQL 全功能 | SQL 子集 | 需要全量加载 |
| 迁移工具 | Prisma/Drizzle | 有限 | 无 |
| 备份恢复 | Railway 自动备份 | 手动 | 手动 |
| 扩展性 | 优秀 | 有限 | 无 |
| 云部署适配 | 原生 | 需要 Volume | 需要 Volume |

### 选择 Postgres 的原因

1. **Railway 原生支持**：一键创建，自动备份，无需管理服务器
2. **关系型数据模型**：案例、AI 内容、发布记录之间有关联关系
3. **查询能力**：支持复杂查询、聚合、排序、过滤
4. **迁移工具成熟**：Prisma/Drizzle 提供类型安全的 ORM
5. **并发安全**：多人同时操作不会冲突
6. **长期演进**：支持后续扩展（用户权限、审计日志、知识图谱）

### SQLite 不作为长期主库的原因

1. **文件挂载问题**：Railway 需要 Persistent Volume，增加复杂度
2. **并发限制**：写操作会锁库，多人操作会冲突
3. **迁移困难**：没有成熟的云迁移工具
4. **备份复杂**：需要手动备份文件
5. **查询能力弱**：不支持完整的 SQL 功能

### JSON 快照继续保留的原因

1. **发布冻结**：发布后内容不变，适合文件存储
2. **简单可靠**：无需数据库连接，直接读取文件
3. **部署简单**：可以独立部署，不依赖数据库
4. **历史归档**：每个期次独立目录，便于备份和迁移

---

## 四、数据流设计

### 1. 飞书同步流

```
飞书多维表格
    │
    ▼
sync-feishu.mjs
    │
    ▼
Postgres: cases 表
    │
    ▼
工作台显示案例列表
```

### 2. 案例审核流

```
工作台显示案例
    │
    ▼
用户标记：纳入/排除、重点/典型
    │
    ▼
Postgres: cases 表更新状态
```

### 3. AI 内容生成流

```
用户点击"生成 AI 草稿"
    │
    ▼
调用 DeepSeek API
    │
    ▼
Postgres: ai_contents 表（草稿状态）
    │
    ▼
工作台显示草稿
    │
    ▼
用户编辑/确认
    │
    ▼
Postgres: ai_contents 表（确认状态）
```

### 4. 发布流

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
Postgres: publications 表记录发布
```

### 5. 已发布页访问流

```
用户访问 /reports/[slug]
    │
    ▼
读取 data/published-reports/[slug]/ 下的 JSON 文件
    │
    ▼
渲染页面（不查询数据库）
```

---

## 五、Postgres Schema 设计（草案）

> 详细的表结构设计请参考 [POSTGRES-SCHEMA-DESIGN.md](POSTGRES-SCHEMA-DESIGN.md)

### 核心表

#### 1. cases（案例主数据）

```sql
CREATE TABLE cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feishu_record_id VARCHAR(64) UNIQUE,  -- 飞书记录 ID，用于同步
  customer_name VARCHAR(128) NOT NULL,
  area VARCHAR(64),
  problem_type VARCHAR(64) NOT NULL,
  description TEXT,
  water_volume DECIMAL(12, 2),
  water_volume_status VARCHAR(32),
  is_included BOOLEAN DEFAULT true,      -- 是否纳入报告
  is_key_case BOOLEAN DEFAULT false,     -- 是否重点案例
  is_typical BOOLEAN DEFAULT false,      -- 是否典型案例
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cases_included ON cases(is_included);
CREATE INDEX idx_cases_problem_type ON cases(problem_type);
CREATE INDEX idx_cases_feishu_id ON cases(feishu_record_id);
```

#### 2. case_images（案例图片）

```sql
CREATE TABLE case_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES cases(id) ON DELETE CASCADE,
  feishu_file_key VARCHAR(128),
  local_path VARCHAR(256),
  url VARCHAR(512),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_case_images_case_id ON case_images(case_id);
```

#### 3. ai_contents（AI 内容管理）

```sql
CREATE TABLE ai_contents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type VARCHAR(32) NOT NULL,     -- 'chapter5' | 'chapter6' | 'summary'
  status VARCHAR(16) NOT NULL DEFAULT 'draft',  -- 'draft' | 'confirmed' | 'rejected'
  content TEXT NOT NULL,
  model VARCHAR(64),                      -- 使用的 AI 模型
  prompt_version VARCHAR(16),             -- prompt 版本
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ai_contents_type ON ai_contents(content_type);
CREATE INDEX idx_ai_contents_status ON ai_contents(status);
```

#### 4. publications（发布记录）

```sql
CREATE TABLE publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period VARCHAR(32) NOT NULL UNIQUE,    -- '2026-q1'
  title VARCHAR(256),
  department VARCHAR(128),
  snapshot_path VARCHAR(256),            -- 'data/published-reports/2026-q1'
  case_count INTEGER,
  key_case_count INTEGER,
  typical_case_count INTEGER,
  total_water_volume DECIMAL(14, 2),
  published_at TIMESTAMPTZ DEFAULT NOW(),
  published_by VARCHAR(64)
);

CREATE INDEX idx_publications_period ON publications(period);
```

#### 5. knowledge_terms（知识库 - 术语）

```sql
CREATE TABLE knowledge_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(64) NOT NULL UNIQUE,
  aliases TEXT[],                         -- 别名数组
  definition TEXT NOT NULL,
  category VARCHAR(32),
  usage TEXT,                             -- 使用说明
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_knowledge_terms_category ON knowledge_terms(category);
```

#### 6. knowledge_problem_types（知识库 - 问题类型）

```sql
CREATE TABLE knowledge_problem_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(64) NOT NULL UNIQUE,
  definition TEXT NOT NULL,
  typical_expressions TEXT[],
  risk_points TEXT[],
  severity VARCHAR(16),                  -- 'high' | 'medium' | 'low'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 7. knowledge_root_causes（知识库 - 原因归纳）

```sql
CREATE TABLE knowledge_root_causes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(32) NOT NULL,
  name VARCHAR(64) NOT NULL,
  applicable_problem_types UUID[],       -- 关联问题类型 ID
  typical_expressions TEXT[],
  case_characteristics TEXT[],
  formal_description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 8. knowledge_improvements（知识库 - 整改建议）

```sql
CREATE TABLE knowledge_improvements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(32) NOT NULL,
  name VARCHAR(64) NOT NULL,
  applicable_problem_types UUID[],       -- 关联问题类型 ID
  specific_measures TEXT[],
  expected_effect TEXT,
  formal_description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 六、分阶段迁移路线

### 第一阶段：Schema 设计（当前）

**目标：** 明确数据模型，不急着全量迁移

**任务：**
- [x] 设计数据架构文档
- [ ] 设计 Postgres Schema
- [ ] 确定 Prisma/Drizzle 选型
- [ ] 创建 migration 脚本

**数据来源：**
- 案例数据：继续来自飞书
- AI 内容：继续使用本地文件
- 发布快照：继续使用 JSON 文件

### 第二阶段：Postgres 接入

**目标：** 建立 Postgres 连接，迁移核心数据

**任务：**
- [ ] Railway 创建 Postgres 实例
- [ ] 配置 DATABASE_URL 环境变量
- [ ] 运行 migration 创建表结构
- [ ] 迁移案例选择状态（纳入/排除）
- [ ] 迁移 AI 草稿和确认内容
- [ ] 迁移发布记录

**数据来源：**
- 案例数据：飞书同步到 Postgres
- AI 内容：存储到 Postgres
- 发布快照：从 Postgres 生成 JSON

### 第三阶段：工作台切换

**目标：** 工作台逐步改为读取 Postgres

**任务：**
- [ ] 案例列表从 Postgres 读取
- [ ] 案例状态更新写入 Postgres
- [ ] AI 内容管理从 Postgres 读写
- [ ] 发布功能从 Postgres 生成快照
- [ ] 移除对 TypeScript 数据文件的依赖

**数据来源：**
- 案例数据：Postgres
- AI 内容：Postgres
- 发布快照：Postgres → JSON

### 第四阶段：知识库接入

**目标：** 知识库接入 Postgres，AI 生成时召回相关知识

**任务：**
- [ ] 知识库数据迁入 Postgres
- [ ] AI 生成时根据案例类型召回相关知识
- [ ] 知识库管理界面
- [ ] 知识库与案例关联分析

---

## 七、环境变量规划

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
| `DATABASE_URL` | Postgres 连接字符串 | 第二阶段 |
| `WORKSTATION_DATA_SOURCE` | 工作台案例数据源：`postgres` 或 `legacy`；未配置默认 `legacy` | 案例层切换时 |
| `REDIS_URL` | Redis 缓存（可选） | 性能优化时 |

---

## 八、与现有系统的兼容性

### TypeScript 数据文件

**当前状态：** `src/data/quality-issues.ts` 等文件是运行时数据源

**迁移策略：**
- 第一阶段：保持现状，继续使用
- 第二阶段：创建同步脚本，飞书 → Postgres → TypeScript 文件
- 第三阶段：工作台直接读取 Postgres，移除 TypeScript 文件依赖
- 第四阶段：TypeScript 文件仅用于本地开发测试

### JSON 快照

**当前状态：** `data/published-reports/` 保存已发布快照

**迁移策略：**
- 继续保留，不改变
- 发布时从 Postgres 生成 JSON 快照
- 已发布页继续读取 JSON 快照
- 不将已发布内容存入 Postgres（避免重复）

### 飞书同步

**当前状态：** `scripts/sync-feishu.mjs` 同步飞书数据到 TypeScript 文件

**迁移策略：**
- 第一阶段：保持现状
- 第二阶段：修改同步脚本，飞书 → Postgres
- 第三阶段：同步脚本作为定时任务运行

---

## 九、风险与缓解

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

## 十、总结

### 数据分层原则

1. **飞书**：采集入口，不承担业务状态管理
2. **Postgres**：正式业务数据层，承担所有业务状态
3. **JSON 快照**：已发布冻结快照，只读归档
4. **知识库**：AI 生成辅助层，不覆盖案例事实

### 选择 Postgres 的原因

1. Railway 原生支持，运维简单
2. 关系型数据模型，适合业务场景
3. 查询能力强大，支持复杂业务逻辑
4. 迁移工具成熟，开发效率高
5. 并发安全，支持多人协作

### JSON 快照继续保留的原因

1. 发布后内容不变，适合文件存储
2. 简单可靠，无需数据库连接
3. 便于备份和迁移
4. 支持独立部署

### 下一步

1. ✅ 设计详细的 Postgres Schema → [POSTGRES-SCHEMA-DESIGN.md](POSTGRES-SCHEMA-DESIGN.md)
2. ✅ 选择 ORM 工具 → Prisma
3. 创建 migration 脚本
4. 在 Railway 创建 Postgres 实例
5. 开始第一阶段迁移
