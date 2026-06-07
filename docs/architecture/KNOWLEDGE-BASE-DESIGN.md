# 抄表质控领域知识库设计

> 目标：将经过业务校正的抄表质控知识沉淀为可复用的领域知识层，辅助案例归类和 AI 汇报生成。

---

## 当前落地状态

当前项目并未使用早期设想的 `data/knowledge-base/*.json` 作为运行时知识源，实际结构如下：

| 层级 | 当前文件 | 职责 |
|------|---------|------|
| 领域知识源 | `src/data/domain-knowledge.ts` | 维护部门职责、术语、质控项目、质控结果、风险等级、用水状态和估数口径 |
| AI 上下文 | `scripts/lib/deepseek.mjs` | 将经过筛选和压缩的业务边界注入生成、润色提示词，并校验模型返回结构 |
| 设计说明 | 本文档 | 记录业务口径、数据关系、维护原则和后续演进方案 |
| 未来持久化层 | PostgreSQL 知识表 | 在需要管理界面、检索和复杂关联时承载结构化知识 |

TypeScript 文件是当前阶段的权威运行时知识源。AI 上下文不是第二份独立规则库，只是知识源的提示词镜像；修改关键口径时，两处必须同步复核。

未来迁移到 PostgreSQL 后，数据库将成为结构化知识源，TypeScript 层改为类型、查询适配和兼容导出。迁移前不建设知识库管理页面，也不让 AI 直接写入知识表。

## 核心业务范围

知识库覆盖三类业务：

1. **抄表质控**：照片真实性、指数一致性、水量波动、0 水量、估数开账、手工抄表、换表和特殊表具。
2. **客户与档案信息质控**：用户名称、电话、合同、装表位置、水表型号、口径、表身号和锁封状态。
3. **收费账务质控**：催缴痕迹、用水性质、收费标准和账务工单原因。

系统审核适合进行照片、指数和记录的初筛；现场核查适合确认档案、水量原因、用水性质和疑似违章。原始材料未明确质控方式的项目统一标记为 `pending-confirmation`，不得推断为“系统审核 + 现场闭环”等既定流程。

## 关键业务口径

### 估数

估数是无法取得可靠现场指数时，依据真实原因和已确认规则估算水量的正常业务手段，不等同于违规。只有以下情况可以归纳为估数质控风险：

- 估数原因不真实或与现场证据不符。
- 估数类别选择不准确。
- 估算水量缺少合理依据。
- 长期重复估数后未进行必要复核。

当前明确的估算参考只有“前三个抄表周期平均水量”和“去年同期水量”。“同类用户区间”“现场修正”等材料中的建议未确认为正式规则，不写入既定口径。

### 容易混淆的术语

- **防险表**：用于监测漏水或异常用水的辅助水表；是否参与计费、巡检或开账以具体管理要求为准。
- **有表未验**：现场存在水表但尚未完成验收或未纳入正常抄表管理，不等同于未开账。
- **未开账**：水表尚未进入正常计费状态，是否构成问题需结合安装、验收、启用时间和业务记录判断。
- **用户自报指数**：用户提供的指数信息，能否采用及是否需要复核须按具体业务规则判断。

### 多项目关联与风险

同一质控结果可以关联多个质控项目，例如“疑似违章”可能出现在水量波动、估数、0 水量、换表或用水性质核查中。数据结构使用：

```ts
{
  relatedProjects: string[];
  description: string;
  riskLevel?: "low" | "medium" | "high";
  aliases?: string[];
}
```

质控项目必须显式记录方法状态：

```ts
{
  methods: string[];
  methodStatus: "confirmed" | "pending-confirmation";
}
```

风险等级用于筛选和提示，不直接替代案例结论。“疑似违章”只能表述为待核实疑点，不能由标签直接定性。

---

## 一、知识库内容范围

### 1. 术语库

| 类别 | 示例 |
|------|------|
| 名词解释 | 防险表、翻拍、估数、远传水表、解码、有表未验 |
| 常见缩写 | QC（质量控制）、DMA（分区计量） |
| 标准叫法 | "抄表员"而非"抄表的"、"进账"而非"录入" |
| 行业规范 | 《城镇供水服务规范》、《水表安装验收标准》 |

### 2. 问题类型库

| 字段 | 说明 |
|------|------|
| 类型名称 | 如"翻拍"、"估数"、"不解码" |
| 定义 | 该问题类型的标准定义 |
| 典型表现 | 案例中常见的描述方式 |
| 风险点 | 该问题可能导致的后果 |
| 严重程度 | 高/中/低 |
| 常见关联 | 与其他问题类型的关联 |

### 3. 原因归纳库

| 字段 | 说明 |
|------|------|
| 原因类别 | 如"操作不规范"、"设备故障"、"管理缺位" |
| 适用问题类型 | 该原因适用于哪些问题类型 |
| 典型表述 | 适合写进汇报的专业表述 |
| 案例特征 | 什么特征的案例通常归因于此 |

### 4. 整改建议库

| 字段 | 说明 |
|------|------|
| 建议类别 | 如"培训强化"、"流程优化"、"技术升级" |
| 适用问题类型 | 该建议适用于哪些问题类型 |
| 具体措施 | 可执行的具体措施描述 |
| 预期效果 | 实施后预期达到的效果 |
| 正式表述 | 适合写进汇报的专业表述 |

---

## 二、数据结构设计

### 目录结构

```
data/knowledge-base/
├── README.md              # 知识库使用说明
├── terminology.json       # 术语库
├── problem-types.json     # 问题类型库
├── root-causes.json       # 原因归纳库
├── improvements.json      # 整改建议库
└── templates/             # 表述模板
    ├── root-cause-templates.md
    └── improvement-templates.md
```

### 术语库结构 (terminology.json)

```json
{
  "version": "1.0",
  "lastUpdated": "2026-06-02",
  "terms": [
    {
      "id": "term-001",
      "name": "防险表",
      "aliases": [],
      "definition": "用于监测管网漏水或异常用水的辅助水表，具体计费和巡检要求以业务规定为准",
      "category": "设备",
      "relatedTerms": ["term-002"],
      "usage": "不能在缺少规则依据时推断其计费、巡检或开账方式"
    },
    {
      "id": "term-002",
      "name": "翻拍",
      "aliases": ["假照片", "伪照片"],
      "definition": "抄表员未到现场，而是拍摄已有照片或屏幕照片应付复核的行为",
      "category": "违规行为",
      "relatedTerms": ["term-003"],
      "usage": "在汇报中应明确指出'翻拍照片'而非笼统说'照片问题'"
    }
  ]
}
```

### 问题类型库结构 (problem-types.json)

```json
{
  "version": "1.0",
  "lastUpdated": "2026-06-02",
  "problemTypes": [
    {
      "id": "pt-001",
      "name": "翻拍",
      "definition": "抄表员未到水表现场，翻拍已有照片或屏幕照片应付复核",
      "typicalExpressions": [
        "翻拍照片",
        "照片与实际不符",
        "未到现场拍摄"
      ],
      "riskPoints": [
        "无法发现水表实际问题",
        "掩盖水表故障或异常",
        "影响水量统计准确性"
      ],
      "severity": "high",
      "relatedTypes": ["pt-002"],
      "commonRootCauses": ["rc-001", "rc-003"],
      "commonImprovements": ["imp-001", "imp-004"]
    }
  ]
}
```

### 原因归纳库结构 (root-causes.json)

```json
{
  "version": "1.0",
  "lastUpdated": "2026-06-02",
  "rootCauses": [
    {
      "id": "rc-001",
      "category": "操作不规范",
      "name": "抄表员操作规范性不足",
      "applicableProblemTypes": ["pt-001", "pt-002", "pt-003"],
      "typicalExpressions": [
        "操作规范性不足",
        "未按标准流程执行",
        "现场工作不扎实"
      ],
      "caseCharacteristics": [
        "多次出现同类问题",
        "同一抄表员反复出现问题",
        "问题集中在特定区域"
      ],
      "formalDescription": "抄表员在现场作业时未严格按照操作规范执行，导致进账数据与实际用水量存在偏差"
    }
  ]
}
```

### 整改建议库结构 (improvements.json)

```json
{
  "version": "1.0",
  "lastUpdated": "2026-06-02",
  "improvements": [
    {
      "id": "imp-001",
      "category": "培训强化",
      "name": "强化抄表操作规范培训",
      "applicableProblemTypes": ["pt-001", "pt-002"],
      "specificMeasures": [
        "开展专项培训，明确操作标准",
        "建立考核机制，定期抽查",
        "组织经验交流，分享规范操作"
      ],
      "expectedEffect": "提升抄表员操作规范性，减少违规行为",
      "formalDescription": "建议将相关问题作为下一季度培训重点，明确操作标准和进账要求，结合实际逐步提升抄表质量"
    }
  ]
}
```

---

## 三、AI 生成接入方式

### 设计原则

1. **案例事实优先**：AI 生成必须基于本期真实案例，知识库只提供解释、分类和表达边界。
2. **禁止模板代替结论**：风险标签、典型表现和建议句式不能直接套用为案例事实。
3. **待确认规则不确定化**：`pending-confirmation` 项目不得写成已执行或必须执行的固定流程。
4. **估数不预设违规**：必须有原因不实、类别错误、依据不足或长期重复等案例证据。
5. **事实不足时降级表达**：使用“可能、疑似、需进一步核实”，不得补造制度、数字、现场情况和处理结果。
6. **返回结构先校验再写入**：两组数组必须存在、数量一致、条目完整且数量合理；非法 JSON 或结构异常直接拒绝写入草稿。
7. **语句通顺检查**：限制“建议、推动、明确、逐步、建立、提升”等动作词堆叠，并检查主谓宾和搭配。

### 注入策略

当前实现由 `scripts/lib/deepseek.mjs` 注入一份经过压缩的稳定业务上下文，并在提示词中附加本期案例。未来知识条目迁入 PostgreSQL 后，再按案例类型、别名和关联项目做动态筛选。以下筛选代码属于后续设计，不代表当前运行时已经依赖 JSON 文件。

#### 第一步：案例分析

```typescript
// 分析当前案例集的特征
function analyzeCaseCharacteristics(issues: QualityIssue[]) {
  const problemTypes = [...new Set(issues.map(i => i.problemType))];
  const descriptions = issues.map(i => i.description);
  
  return {
    problemTypes,
    keywords: extractKeywords(descriptions),
    caseCount: issues.length,
    hasKeyCases: issues.some(i => i.isKeyCase)
  };
}
```

#### 第二步：知识筛选

```typescript
// 根据案例特征筛选相关知识
function filterRelevantKnowledge(characteristics: CaseCharacteristics) {
  const relevantTerms = terminology.terms.filter(t => 
    characteristics.keywords.some(k => 
      t.name.includes(k) || t.aliases?.some(a => a.includes(k))
    )
  );
  
  const relevantProblemTypes = problemTypes.problemTypes.filter(pt =>
    characteristics.problemTypes.includes(pt.name)
  );
  
  const relevantRootCauses = rootCauses.rootCauses.filter(rc =>
    rc.applicableProblemTypes.some(ptId => 
      relevantProblemTypes.some(pt => pt.id === ptId)
    )
  );
  
  const relevantImprovements = improvements.improvements.filter(imp =>
    imp.applicableProblemTypes.some(ptId =>
      relevantProblemTypes.some(pt => pt.id === ptId)
    )
  );
  
  return {
    terms: relevantTerms.slice(0, 10),  // 限制数量
    problemTypes: relevantProblemTypes,
    rootCauses: relevantRootCauses.slice(0, 5),
    improvements: relevantImprovements.slice(0, 5)
  };
}
```

#### 第三步：Prompt 构建

```typescript
function buildPromptWithKnowledge(
  issues: QualityIssue[],
  knowledge: RelevantKnowledge
) {
  const systemPrompt = `你是一个专业的抄收质量分析专家。

## 参考知识

### 行业术语
${knowledge.terms.map(t => `- ${t.name}：${t.definition}`).join('\n')}

### 问题类型定义
${knowledge.problemTypes.map(pt => `- ${pt.name}：${pt.definition}\n  风险点：${pt.riskPoints.join('、')}`).join('\n')}

### 常见原因
${knowledge.rootCauses.map(rc => `- ${rc.name}：${rc.formalDescription}`).join('\n')}

### 整改建议
${knowledge.improvements.map(imp => `- ${imp.name}：${imp.formalDescription}`).join('\n')}

## 重要原则
1. 必须基于提供的案例数据生成内容，不能脱离事实
2. 参考知识仅用于提升表述的专业性，不能直接套用
3. 每个观点必须有具体案例支撑
4. 待业务确认的规则不能写成确定流程
5. 估数本身不等同于违规，结论必须有案例依据
6. 使用行业标准术语，但要结合具体案例场景`;

  const userPrompt = `请基于以下案例数据，生成第五章"共性问题归纳"的内容。

## 案例数据
${issues.map(i => `- ${i.customerName}：${i.problemType}，${i.description}`).join('\n')}

## 要求
1. 提炼3-5个共性问题
2. 每个问题必须有具体案例支撑
3. 使用专业术语，但要结合案例实际
4. 分析要深入，不能停留在表面描述`;

  return { systemPrompt, userPrompt };
}
```

### 注入限制

| 知识类型 | 最大注入数量 | 说明 |
|---------|------------|------|
| 术语 | 10 个 | 避免 prompt 过长 |
| 问题类型 | 当前案例涉及的 | 必须精准匹配 |
| 原因归纳 | 5 个 | 选择最相关的 |
| 整改建议 | 5 个 | 选择最相关的 |

当前静态上下文虽然不是逐条动态筛选，但只保留稳定的职责、边界和重点术语，不注入未经确认的具体处理流程。模型返回后由 `parseInsightsResponse()` 和 `validateInsightsPayload()` 校验；校验失败时保留现有草稿，不落盘。

---

## 四、使用场景

### 场景 1：第五章"共性问题归纳"

**当前问题：** AI 生成时缺乏行业背景，表述不够专业

**知识库参与方式：**
- 注入相关问题类型的定义和风险点
- 提供原因归纳的正式表述
- 参考典型案例的经验总结

**预期效果：**
- 问题描述更专业
- 原因分析更深入
- 表述更符合行业规范

### 场景 2：第六章"下一步改进措施"

**当前问题：** AI 生成的建议可能过于笼统

**知识库参与方式：**
- 注入相关整改建议的具体措施
- 提供预期效果的参考
- 参考正式表述方式

**预期效果：**
- 建议更具体可执行
- 表述更正式专业
- 逻辑更清晰

### 场景 3：案例详情页（未来扩展）

**知识库参与方式：**
- 为专业术语提供解释
- 为问题类型提供背景说明
- 为整改建议提供参考

**实现方式：**
- 在案例详情页增加"知识卡片"
- 鼠标悬停时显示术语解释
- 点击可查看详细说明

### 场景 4：年度复盘（未来扩展）

**知识库参与方式：**
- 提供历年趋势对比的框架
- 提供行业标准参考
- 提供最佳实践案例

---

## 五、人工可维护性

### 维护方式

1. **维护当前 TypeScript 知识源**
   - 在 `src/data/domain-knowledge.ts` 中修改结构化知识。
   - 关键职责、规则边界和术语变更后，同步检查 `scripts/lib/deepseek.mjs` 的压缩上下文。
   - 保持 `problemTypeDefinitions`、`toneGuidelines` 等现有导出兼容。

2. **PostgreSQL 与工作台知识管理入口（未来扩展）**
   - 在工作台增加"知识管理"区块
   - 提供可视化编辑界面
   - 支持版本、审核状态和导入/导出

### 维护规范

1. **新增知识条目**
   - 使用唯一的标准名称，并记录必要别名。
   - 仅加入材料或业务人员已经确认的规则。
   - 未确认的质控方式标记为 `pending-confirmation`。

2. **修改知识条目**
   - 保持既有导出名称和调用兼容。
   - 检查关联项目、风险等级和 AI 上下文是否同步。
   - 记录修改依据，避免将建议误写为既定规定。

3. **删除知识条目**
   - 确认无质控项目、结果或页面继续引用。
   - 删除占位符和错误定义时保留修改依据。

### 质量检查

1. **格式检查**
   - TypeScript、ES Module 语法和项目构建通过。
   - 必填字段完整，关联项目存在。
   - AI 模拟返回的正常和异常结构均符合预期。

2. **内容检查**
   - 表述专业准确
   - 无错别字
   - 逻辑清晰

3. **一致性检查**
   - 术语使用一致
   - 分类准确
   - 无重复条目

---

## 六、实施计划

### 当前阶段：TypeScript 知识库与 AI 上下文

**状态：** 已落地并持续校正

- `src/data/domain-knowledge.ts` 维护结构化业务知识。
- `scripts/lib/deepseek.mjs` 维护压缩后的 AI 业务上下文、生成和润色提示词。
- 保留 `problemTypeDefinitions`、`toneGuidelines` 和现有 AI 导出函数兼容性。
- 使用模拟返回校验正常、缺字段、数量不一致和非法 JSON，不调用真实 API。

### 下一阶段：效果验证与动态筛选

**目标：** 验证知识库对生成质量的提升

**任务：**
1. 对比有/无知识库的生成效果
2. 收集用户反馈
3. 继续确认标记为 `pending-confirmation` 的业务方式
4. 根据案例类型、别名和关联项目筛选最相关知识
5. 优化知识库内容和注入长度

### 长期阶段：PostgreSQL 与管理能力

**目标：** 扩展知识库的应用场景

**任务：**
1. 将确认后的结构化知识迁入 PostgreSQL
2. 增加知识版本、审核状态和变更记录
3. 建设知识管理界面和案例详情知识卡片
4. 支持年度复盘和趋势分析

---

## 七、风险与应对

### 风险 1：知识库内容质量不高

**应对：**
- 建立内容审核机制
- 定期更新和优化
- 收集使用反馈

### 风险 2：AI 过度依赖模板

**应对：**
- 严格限制注入数量
- 强调案例事实优先
- 定期检查生成质量

### 风险 3：知识库维护成本高

**应对：**
- 简化维护流程
- 提供维护工具
- 建立激励机制

### 风险 4：知识库与案例数据不匹配

**应对：**
- 建立知识更新机制
- 定期检查相关性
- 及时补充新知识
