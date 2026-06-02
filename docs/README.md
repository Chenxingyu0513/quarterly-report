# docs 目录说明

当前 `docs/` 目录按用途分为五类：

- `docs/deployment/`
  - 面向部署与运维
  - Railway 部署指南、公网部署方案、部署清单、状态报告

- `docs/architecture/`
  - 面向架构设计
  - 数据架构设计、知识库设计

- `docs/setup/`
  - 面向初始化配置与外部系统接入
  - 例如飞书字段、客户基础信息、同步前置条件

- `docs/qa/`
  - 面向验收留档
  - 例如截图矩阵、人工验收产物、回归检查结果

- `docs/archive/`
  - 面向阶段性规格、历史设计结论、归档记录
  - 不作为日常使用说明入口

---

## 当前文件分工

### 部署相关

- [deployment/RAILWAY-DEPLOY.md](deployment/RAILWAY-DEPLOY.md)
  - Railway 完整部署指南

- [deployment/PRODUCTION-DEPLOY.md](deployment/PRODUCTION-DEPLOY.md)
  - 公网部署方案（含 Railway 和传统服务器）

- [deployment/DEPLOY-CHECKLIST.md](deployment/DEPLOY-CHECKLIST.md)
  - 部署执行清单（可打印）

- [deployment/DEPLOY-STATUS.md](deployment/DEPLOY-STATUS.md)
  - 当前部署状态报告

- [deployment/PATH-VERIFICATION.md](deployment/PATH-VERIFICATION.md)
  - 路径校验报告

### 架构设计

- [architecture/DATA-ARCHITECTURE.md](architecture/DATA-ARCHITECTURE.md)
  - 数据架构设计（分层、职责边界、演进路线）

- [architecture/POSTGRES-SCHEMA-DESIGN.md](architecture/POSTGRES-SCHEMA-DESIGN.md)
  - Postgres Schema 设计（表结构、字段、迁移策略）

- [architecture/KNOWLEDGE-BASE-DESIGN.md](architecture/KNOWLEDGE-BASE-DESIGN.md)
  - 知识库设计（内容、结构、AI 调用）

- [architecture/SCHEMA-REVIEW.md](architecture/SCHEMA-REVIEW.md)
  - Postgres Schema 实现前审查报告

- [architecture/VERCEL-PUBLIC-ARCHIVE-DESIGN.md](architecture/VERCEL-PUBLIC-ARCHIVE-DESIGN.md)
  - Vercel 公开归档站模式设计（本地生成，云端展示）

- [public-archive-mode.md](public-archive-mode.md)
  - 公开归档模式使用说明（触发条件、路由规则、本地模拟）

### 配置指南

- [setup/feishu-sync.md](setup/feishu-sync.md)
  - 飞书同步、字段配置、客户基础信息说明

### 质量保证

- [qa/screenshots](qa/screenshots)
  - 当前验收截图矩阵

### 历史文档

- [archive/specs/2026-06-02-archive-site-productization-design.md](archive/specs/2026-06-02-archive-site-productization-design.md)
  - 阶段性归档站产品化规格

- [archive/HANDOVER.md](archive/HANDOVER.md)
  - 项目交接文档

---

## 不在 docs 中的正式入口文档

- [README.md](../README.md)
  - 项目概览与快速开始

- [使用说明.md](../使用说明.md)
  - 日常操作手册

- [DEPLOY.md](../DEPLOY.md)
  - 部署与运维说明

- [DESIGN_SPEC.md](../DESIGN_SPEC.md)
  - 设计与验收规范

---

## 目录结构

```
docs/
├── README.md                    # 本文档
├── deployment/                  # 部署相关文档
│   ├── RAILWAY-DEPLOY.md       # Railway 部署指南
│   ├── PRODUCTION-DEPLOY.md    # 公网部署方案
│   ├── DEPLOY-CHECKLIST.md     # 部署执行清单
│   ├── DEPLOY-STATUS.md        # 部署状态报告
│   └── PATH-VERIFICATION.md    # 路径校验报告
├── architecture/                # 架构设计文档
│   ├── DATA-ARCHITECTURE.md    # 数据架构设计
│   ├── POSTGRES-SCHEMA-DESIGN.md # Postgres Schema 设计
│   ├── SCHEMA-REVIEW.md        # Schema 实现前审查报告
│   ├── KNOWLEDGE-BASE-DESIGN.md # 知识库设计
│   └── VERCEL-PUBLIC-ARCHIVE-DESIGN.md # Vercel 公开归档站设计
├── setup/                       # 配置指南
│   └── feishu-sync.md          # 飞书同步配置
├── qa/                          # 质量保证
│   └── screenshots/            # 截图验证
└── archive/                     # 历史文档
    ├── HANDOVER.md             # 交接文档
    ├── specs/                  # 历史规格说明
    └── development/            # 开发过程文档
        ├── plans/
        └── specs/
```

---

## 文档维护规范

### 新增文档

1. 部署相关文档放入 `deployment/`
2. 架构设计文档放入 `architecture/`
3. 配置指南放入 `setup/`
4. 质量保证文档放入 `qa/`
5. 历史文档放入 `archive/`

### 文档命名

- 使用大写字母和连字符：`DATA-ARCHITECTURE.md`
- 使用英文，避免中文文件名
- 保持简洁明了

### 文档更新

- 重要变更需更新本索引
- 保持文档之间的链接有效
- 定期清理过时文档
