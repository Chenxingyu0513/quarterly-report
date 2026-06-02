# 行业知识库增强设计方案

> 目标：将行业经验沉淀为可被 AI 调用的领域知识层，提升第五章/第六章生成质量。

---

## 存储方案说明

### 第一阶段：JSON/Markdown 文件

- 知识库数据存储在 `data/knowledge-base/` 目录
- 使用 JSON 格式存储结构化数据
- 使用 Markdown 存储表述模板
- 便于人工编辑和版本控制
- 适合当前阶段快速迭代

### 长期方案：Postgres 数据库

- 知识库数据迁入 Postgres
- 支持更复杂的关联查询
- 支持知识库与案例的关联分析
- 支持知识库管理界面
- 详见 [DATA-ARCHITECTURE.md](architecture/DATA-ARCHITECTURE.md)

### AI 调用原则

- **案例事实优先**：AI 生成必须基于真实案例数据
- **领域知识辅助**：知识库提供术语、定义、风险点参考
- **规范表达参考**：知识库提供专业表述模板
- **不允许模板覆盖**：知识库模板不能替代案例具体描述

---

## 一、知识库内容范围

### 1. 术语库

| 类别 | 示例 |
|------|------|
| 名词解释 | 防险表、翻拍、估数进账、远传水表、解码 |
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
      "aliases": ["风险表", "问题表"],
      "definition": "因安装位置、使用环境等因素导致抄表困难或存在安全隐患的水表",
      "category": "设备",
      "relatedTerms": ["term-002"],
      "usage": "在汇报中应使用'防险表'而非'风险表'"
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

1. **案例事实优先**：AI 生成必须基于真实案例数据，知识库只提供表述参考
2. **精准注入**：根据案例类型筛选相关知识，而非全量注入
3. **避免模板化**：知识库提供参考表述，但不允许 AI 直接套模板
4. **可控扩展**：知识库增长时，注入策略可调整

### 注入策略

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
4. 使用行业标准术语，但要结合具体案例场景`;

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

1. **直接编辑 JSON 文件**
   - 知识库存放在 `data/knowledge-base/` 目录
   - 使用 JSON 格式，易于编辑和版本控制
   - 每个文件有 `version` 和 `lastUpdated` 字段

2. **工作台知识管理入口（未来扩展）**
   - 在工作台增加"知识管理"区块
   - 提供可视化编辑界面
   - 支持导入/导出

### 维护规范

1. **新增知识条目**
   - 确保 `id` 唯一
   - 填写所有必填字段
   - 更新 `lastUpdated` 时间

2. **修改知识条目**
   - 保持 `id` 不变
   - 更新 `version` 版本号
   - 记录修改原因

3. **删除知识条目**
   - 确认无其他条目引用
   - 记录删除原因

### 质量检查

1. **格式检查**
   - JSON 格式正确
   - 必填字段完整
   - 引用的 `id` 存在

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

### 第一阶段：知识库基础建设

**目标：** 建立知识库数据结构和基础内容

**任务：**
1. 创建 `data/knowledge-base/` 目录结构
2. 编写术语库（至少 20 个核心术语）
3. 编写问题类型库（覆盖当前所有问题类型）
4. 编写原因归纳库（至少 5 个常见原因）
5. 编写整改建议库（至少 5 个常见建议）

**预计时间：** 2-3 天

### 第二阶段：AI 生成接入

**目标：** 让知识库参与第五章/第六章生成

**任务：**
1. 实现知识筛选逻辑
2. 修改 AI 生成 prompt
3. 测试生成效果
4. 调优注入策略

**预计时间：** 2-3 天

### 第三阶段：效果验证与优化

**目标：** 验证知识库对生成质量的提升

**任务：**
1. 对比有/无知识库的生成效果
2. 收集用户反馈
3. 优化知识库内容
4. 调整注入策略

**预计时间：** 持续迭代

### 第四阶段：扩展功能

**目标：** 扩展知识库的应用场景

**任务：**
1. 案例详情页知识卡片
2. 年度复盘框架
3. 知识管理界面
4. 趋势分析支持

**预计时间：** 后续规划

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
