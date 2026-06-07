/**
 * DeepSeek API integration for generating and polishing case insights.
 *
 * The business context mirrors src/data/domain-knowledge.ts. Keep factual
 * conclusions grounded in the current report cases rather than this template.
 */

const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";

const DOMAIN_CONTEXT = `## 业务背景
- 营业客服部质控负责抄表数据审签复核、疑似问题现场复核、案例记录跟进、业务培训及跨部门协同。
- 抄表员负责现场读取水表、核对表况、拍摄真实清晰照片，并准确录入指数、用水状态、估数原因和异常备注。
- 防险表的安装、设备验收和技术结论不属于营业客服部质控或客服区职责，应按既定职责转交相关专业部门。
- 客服区和质控侧对防险表相关案例的职责包括抄收状态核对、异常发现、事实记录、跨部门协调和结果跟踪。
- 案例事实优先。领域知识只用于解释、归类和规范表达，不能替代本期案例证据。

## 已确认的质控方式
- 档案信息核对：现场核查。
- 抄表照片识别：系统审核。
- 水量波动原因核查：现场核查。
- 用水性质：现场核查。
- 账务工单：现场核查。

## 质控方式待业务确认的项目
估数开账核查、0水量核查、手工抄表核查、换表核查、机械表0水量核查、机械表异常水量核查、智能表核查、IC卡表巡检准确性核查、催缴痕迹。
以上项目可以依据案例事实描述发现的问题，但不得将未经确认的核查方式写成既定流程。

## 估数判断口径
- 估数是在无法取得可靠现场指数时，依据真实原因和已确认规则估算水量的正常业务手段，不等同于违规。
- 只有原因不实、类别不准确、缺少测算依据，或长期重复估数后未复核，才可归纳为估数质控风险。
- 当前明确的估算参考为前三个抄表周期平均水量、去年同期水量。
- “用户自报指数”“用户代缴水费”与估数的具体关系待业务确认，不得自行补充适用条件。

## 重点术语
- 进账：录入水表指数、用水状态等信息并形成当期账务数据的业务环节。
- 翻拍：上传照片并非本次真实现场拍摄，不能作为可靠复核证据。
- 解码：对远传或智能表数据、设备状态和现场指数进行核实校准。
- 不解码：远传数据异常后未按要求核实，直接使用可能有误的数据。
- 防险表：用于监测漏水或异常用水的辅助水表；是否计费、巡检或开账须以具体要求为准。
- 有表未验：现场存在水表但尚未完成验收或未纳入正常抄表管理，不等同于未开账。
- 未开账：水表尚未进入正常计费状态，是否构成问题需结合安装、验收、启用时间和业务记录判断。
- 用户自报指数：由用户提供的指数信息，能否采用及是否需要复核须按具体规则判断。

## 风险判断
- 高风险示例：翻拍、照片与指数不符、抄表错、无依据估数、未按现场指数开账、疑似违章。
- 中风险示例：无法确认指数、档案不符、表停、估数类别不准确、抄表状态不准确。
- “疑似违章”可关联水量波动、估数、0水量、换表和用水性质等多个项目，但只能表述为疑点，不能直接定性。`;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeInsightItem(item, groupName, index, enforceTitleLength) {
  if (!isPlainObject(item)) {
    throw new Error(`${groupName} 第 ${index + 1} 项不是对象`);
  }

  const title = typeof item.title === "string" ? item.title.trim() : "";
  const desc = typeof item.desc === "string" ? item.desc.trim() : "";
  if (!title || !desc) {
    throw new Error(`${groupName} 第 ${index + 1} 项缺少有效的 title 或 desc`);
  }
  if (enforceTitleLength && [...title].length > 20) {
    throw new Error(`${groupName} 第 ${index + 1} 项标题超过 20 个字符`);
  }

  return { title, desc };
}

function assertDepartmentBoundary(insights, context) {
  const forbiddenPatterns = [
    /(?:由|要求|责成|安排)(?:客服区|营业服务区|质控(?:部门|侧)?)[^。；]{0,24}(?:安装|验收|设备整改|计量技术处理)/,
    /(?:客服区|营业服务区|质控(?:部门|侧)?)[^。；]{0,16}(?:负责|完成|承担)[^。；]{0,16}(?:安装|验收|设备整改|计量技术处理)/,
    /(?:安装|验收|设备整改|计量技术处理)[^。；]{0,16}(?:纳入客服区|纳入营业服务区|纳入质控)/,
  ];
  const text = [...insights.rootCauses, ...insights.improvements]
    .map((item) => `${item.title}。${item.desc}`)
    .join("\n");

  if (forbiddenPatterns.some((pattern) => pattern.test(text))) {
    throw new Error(
      `${context}存在职责越界表述：防险表安装、验收、设备整改和技术处理应按既定职责转交相关专业部门`,
    );
  }

  const improvementText = insights.improvements
    .map((item) => `${item.title}。${item.desc}`)
    .join("\n");
  if (/计量部门/.test(improvementText)) {
    throw new Error(
      `${context}的“下一步改进措施”不得直接使用具体部门名称，请改为“相关专业部门”或“按职责转办”`,
    );
  }
}

/**
 * Validate and normalize an insights payload before it is used or written.
 */
export function validateInsightsPayload(payload, options = {}) {
  const {
    expectedLength,
    minItems = 2,
    maxItems = 6,
    enforceTitleLength = true,
    context = "DeepSeek 返回结果",
  } = options;

  if (!isPlainObject(payload)) {
    throw new Error(`${context}不是 JSON 对象`);
  }
  if (!Array.isArray(payload.rootCauses) || !Array.isArray(payload.improvements)) {
    throw new Error(`${context}缺少 rootCauses 或 improvements 数组`);
  }

  const count = payload.rootCauses.length;
  if (count !== payload.improvements.length) {
    throw new Error(`${context}中的问题与措施数量不一致`);
  }
  if (expectedLength !== undefined && count !== expectedLength) {
    throw new Error(`${context}条目数量发生变化，期望 ${expectedLength} 条，实际 ${count} 条`);
  }
  if (count < minItems || count > maxItems) {
    throw new Error(`${context}条目数量应在 ${minItems} 至 ${maxItems} 条之间`);
  }

  const normalized = {
    rootCauses: payload.rootCauses.map((item, index) =>
      normalizeInsightItem(item, "rootCauses", index, enforceTitleLength)),
    improvements: payload.improvements.map((item, index) =>
      normalizeInsightItem(item, "improvements", index, enforceTitleLength)),
  };
  assertDepartmentBoundary(normalized, context);
  return normalized;
}

/**
 * Parse a model response that may be wrapped in a Markdown code block.
 */
export function parseInsightsResponse(content, options = {}) {
  if (typeof content !== "string" || !content.trim()) {
    throw new Error(`${options.context ?? "DeepSeek 返回结果"}为空`);
  }

  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`${options.context ?? "DeepSeek 返回结果"}无法解析为 JSON`);
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${options.context ?? "DeepSeek 返回结果"}包含非法 JSON：${message}`);
  }

  return validateInsightsPayload(parsed, options);
}

const REQUEST_TIMEOUT_MS = 60000;
const MAX_RETRIES = 3;

async function requestDeepSeek(apiKey, prompt, temperature, maxTokens, actionName, retryCount = 0) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(DEEPSEEK_API_URL, {
      signal: controller.signal,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [{ role: "user", content: prompt }],
        temperature,
        max_tokens: maxTokens,
      }),
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const body = await response.text();
      if (response.status === 429 && retryCount < MAX_RETRIES) {
        const delay = Math.min(1000 * 2 ** retryCount, 10000);
        await new Promise((resolve) => setTimeout(resolve, delay));
        return requestDeepSeek(apiKey, prompt, temperature, maxTokens, actionName, retryCount + 1);
      }
      throw new Error(
        `DeepSeek ${actionName}请求失败：HTTP ${response.status} - ${body}`,
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error(`DeepSeek ${actionName}返回内容为空`);
    }
    return { content, usage: data.usage || null };
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === "AbortError" && retryCount < MAX_RETRIES) {
      const delay = Math.min(1000 * 2 ** retryCount, 10000);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return requestDeepSeek(apiKey, prompt, temperature, maxTokens, actionName, retryCount + 1);
    }
    throw err;
  }
}

/**
 * Generate root causes and matching improvements from the current cases.
 * @param {object} [knowledge] - Optional knowledge recall data
 * @param {string} knowledge.contextText - Formatted knowledge text for prompt injection
 * @param {string} [knowledge.version] - Knowledge version identifier
 */
export async function generateInsights(apiKey, cases, knowledge = null) {
  const caseSummary = cases.map((item, index) => {
    const volume = item.waterVolume !== null && item.waterVolume !== undefined
      ? `${item.waterVolume}吨`
      : (item.waterVolumeStatus || "未说明");
    const handling = item.handlingStatus ? ` | 处理：${item.handlingStatus}` : "";
    return `${index + 1}. [${item.problemType}] ${item.customerName}(${item.registrationNumber}) | ${item.area} | 水量：${volume} | ${item.description}${handling}`;
  }).join("\n");

  const byType = Object.entries(
    cases.reduce((accumulator, item) => {
      accumulator[item.problemType] = (accumulator[item.problemType] || 0) + 1;
      return accumulator;
    }, {}),
  ).sort((left, right) => right[1] - left[1]);

  const knowledgeSection = knowledge?.contextText
    ? `\n\n## 动态召回知识\n${knowledge.contextText}\n`
    : "";

  const prompt = `你是水务企业营业客服部的质控分析人员，负责撰写季度业务复盘材料。

${DOMAIN_CONTEXT}
${knowledgeSection}
## 本期案例
本期共有 ${cases.length} 个案例：
${caseSummary}

问题类型分布：${byType.map(([type, count]) => `${type}(${count}例)`).join("、")}

## 分析原则
1. 所有结论必须能由本期案例支撑，不能把知识库中的模板、风险标签或可能性直接套用为案例结论。
2. 事实不足时使用"可能、疑似、需进一步核实"等表述，不补造数字、制度、现场情况或处理结果。
3. 待业务确认的质控方式不得写成已经执行或必须执行的固定流程。
4. 不得把所有估数定性为违规，只分析案例中有事实依据的原因不实、类别错误、依据不足或长期重复估数。
5. 明确问题主体和责任边界；只有案例事实指向抄表作业时，才表述为抄表员操作问题。
6. 涉及防险表、有表未验或安装验收时，不得要求客服区或质控部门承担安装、验收、设备整改或计量技术责任。
7. 从本部门和客服区角度表述改进方向，重点围绕抄表员现场作业展开：异常发现、现场核查、记录反馈和跟踪闭环。涉及跨部门协同的问题再提及转办，不每项套用。
8. 不得出现"由客服区完成验收""营业服务区负责安装""质控部门负责设备整改"等职责越界句式。
9. 涉及跨部门职责分工时可简要描述“按职责转办并跟踪反馈”，不得在“下一步改进措施”中直接写具体部门名称。非跨部门问题应直接陈述事实，不套用转办措辞。

## 输出要求
生成"共性问题归纳"和"下一步改进措施"两组内容：
- 每组 2 至 6 条，且数量相同、逐条对应。
- 标题不超过 20 个字，描述尽量控制在 80 至 120 个中文字符。
- 共性问题应归纳反复出现的具体行为或流程现象，不讨论字段填写完整性。
- 改进措施是稳妥的下一步工作方向，不写成处罚通知，不擅自增加业务规定。
- 每句话只保留一个主要动作，避免堆叠"建议、推动、明确、逐步、建立、提升"等动作词。
- "推动"应写明事项或协同对象；"明确"后应接标准、职责或要求。
- 输出前逐句检查主谓宾、搭配和重复修饰，确保自然、通顺、可以直接朗读。

只返回以下严格 JSON，不要添加解释：
{
  "rootCauses": [{"title": "...", "desc": "..."}],
  "improvements": [{"title": "...", "desc": "..."}]
}`;

  const startTime = Date.now();
  const result = await requestDeepSeek(apiKey, prompt, 0.7, 2200, "生成");
  const durationMs = Date.now() - startTime;

  const insights = parseInsightsResponse(result.content, {
    minItems: 2,
    maxItems: 6,
    context: "DeepSeek 生成结果",
  });

  return {
    ...insights,
    usage: result.usage ? {
      promptTokens: result.usage.prompt_tokens,
      completionTokens: result.usage.completion_tokens,
      totalTokens: result.usage.total_tokens,
    } : null,
    durationMs,
    knowledgeVersion: knowledge?.version || null,
    prompt,
  };
}

/**
 * Polish confirmed wording without changing facts or item correspondence.
 */
export async function polishInsights(apiKey, insights) {
  const source = validateInsightsPayload(insights, {
    minItems: 1,
    maxItems: 20,
    enforceTitleLength: false,
    context: "待润色内容",
  });

  const prompt = `你是水务企业内部汇报材料的文字编辑。请检查并润色下列共性问题与改进措施。

${DOMAIN_CONTEXT}

要求：
1. 保留原有事实、业务含义、条目数量及两组内容的对应关系，不新增案例、数字、规则或结论。
2. 不把待业务确认的规则改写为确定流程，不把正常估数笼统改写为违规估数。
3. 修正不通顺、成分残缺、搭配不当和动作堆叠。
4. 同一句避免连续堆叠“建议、推动、明确、逐步、建立、提升”等多个动作。
5. 语气稳妥、自然，符合内部业务复盘，不写成处罚通知，也不过度使用套话。
6. 每个标题不超过 20 个字；每段描述尽量控制在 80 至 120 个字。
7. 防险表安装、验收和设备技术处理不属于本部门或客服区，应按既定职责转交相关专业部门；“下一步改进措施”不得直接写具体部门名称。本部门和客服区的措辞以案例事实为准，侧重发现、核查、记录、反馈和跟踪。
8. 若原文存在职责越界（如误写客服区承担安装验收），须按业务归属修正；非越界内容不应强制套用转办模板。
9. 只返回严格 JSON，不要解释。

原文：
${JSON.stringify(source)}

返回格式：
{
  "rootCauses": [{"title": "...", "desc": "..."}],
  "improvements": [{"title": "...", "desc": "..."}]
}`;

  const result = await requestDeepSeek(apiKey, prompt, 0.25, 2200, "润色");
  return parseInsightsResponse(result.content, {
    expectedLength: source.rootCauses.length,
    minItems: 1,
    maxItems: 20,
    context: "DeepSeek 润色结果",
  });
}

function toTsString(value) {
  return JSON.stringify(String(value ?? ""));
}

function appendInsightsArray(lines, exportName, items) {
  lines.push(`export const ${exportName} = [`);
  for (const item of items) {
    lines.push(`  { title: ${toTsString(item.title)}, desc: ${toTsString(item.desc)} },`);
  }
  lines.push("];", "");
}

/**
 * Generate TypeScript file content for ai-insights.ts.
 */
/**
 * Polish a single text paragraph for knowledge base entries.
 * Fixes typos, improves clarity, preserves meaning and terminology.
 */
export async function polishText(apiKey, text) {
  if (!text || !text.trim()) return text;
  const prompt = `你是一个水务公司质检文档润色助手。你的任务是：
1. 修正错别字和语法错误
2. 优化表达清晰度，保持简洁
3. 保留所有专业术语和业务关键词
4. 不增减事实信息，不改变原意
5. 保持原有风格和语气
6. 直接返回润色后的文本，不要添加任何解释、标记或引号

请润色以下文本：

${text}`;
  const result = await requestDeepSeek(apiKey, prompt, 0.3, 2000, "知识库润色");
  return (result.content || text).trim();
}

export function generateInsightsTs(insights) {
  const normalized = validateInsightsPayload(insights, {
    minItems: 1,
    maxItems: 20,
    enforceTitleLength: false,
    context: "待导出的 AI 内容",
  });
  const lines = [
    "// This file is auto-generated by prepare-report. Do not edit manually.",
    "",
  ];
  appendInsightsArray(lines, "rootCauses", normalized.rootCauses);
  appendInsightsArray(lines, "improvements", normalized.improvements);
  return lines.join("\n");
}

/**
 * Generate TypeScript file content for ai-insights-draft.ts.
 */
export function generateDraftTs(insights, reportPeriod) {
  const normalized = validateInsightsPayload(insights, {
    minItems: 1,
    maxItems: 20,
    enforceTitleLength: false,
    context: "待导出的 AI 草稿",
  });
  const lines = [
    "// This file is auto-generated by prepare-report. Do not edit manually.",
    "// This is a DRAFT - confirm via /ai-review before use.",
    "",
    "export const draftMeta = {",
    `  reportPeriod: ${toTsString(reportPeriod)},`,
    `  generatedAt: ${toTsString(new Date().toISOString())},`,
    "};",
    "",
  ];
  appendInsightsArray(lines, "rootCauses", normalized.rootCauses);
  appendInsightsArray(lines, "improvements", normalized.improvements);
  return lines.join("\n");
}
