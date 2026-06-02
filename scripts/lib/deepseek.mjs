/**
 * DeepSeek API integration for generating case analysis insights.
 *
 * Used by prepare-report.mjs to generate root cause analysis
 * and improvement recommendations from case data.
 */

const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";

/**
 * 领域知识上下文 — 注入到 AI prompt 中，让总结更专业
 * 与 src/data/domain-knowledge.ts 内容保持同步
 */
const DOMAIN_CONTEXT = `## 背景说明
本次汇报的主题是客服区抄表员的日常抄收质量问题。客服区质控部门的职能是对抄表员上传的抄表照片进行营业系统审签，对存在各类问题的水表进行现场复核确认。案例中发现的问题均属于抄表员在日常抄收作业中的操作问题，不属于质控部门的问题。质控部门的角色是发现问题、记录问题、推动改进。

## 抄表员日常工作流程
1. 按抄表周期到现场找到水表
2. 读取水表指数（表盘读数）
3. 拍摄水表现场照片
4. 在营业系统录入指数并上传照片（进账）

## 案例中可能出现的专业术语
- 进账：抄表员将水表指数录入营业系统并上传照片的过程，是抄表工作的最终产出环节
- 水表指数：水表表盘上显示的累计用水量读数，单位为吨
- 估数：抄表员未到现场实际读取水表，而是凭经验或历史数据估算一个指数进账，属于严重违规行为
- 翻拍：抄表员未现场拍摄水表照片，而是对已有照片或手机屏幕进行翻拍后上传，用于应付复核
- 压车/压井：水表井被车辆或物体压住，导致抄表员无法打开井盖查看水表
- 防险表：在主水表之外额外安装的备用检测水表，用于监测管网是否有漏水或异常用水，一般不参与正常计费但需定期巡查
- 远传水表：带有远程数据传输功能的智能水表，可自动上传用水数据，但抄表员仍需到现场确认数据真实性
- 解码：对远传水表的远程传输数据进行核实校准，当远传数据与现场不一致时需到现场解码确认
- 不解码：远传水表数据异常时，抄表员未到现场核实，直接使用可能有误的远传数据
- 表停：水表因故障或老化停止转动，无法正常计量
- 盘破：水表表盘破裂或损坏，无法正常读取指数
- 落表：将水表从营业系统中注销，通常因水表报废、用户销户或长期无用水
- 大表低流量：大口径水表长期处于极低用水量，可能是水表不转或管道不过水
- 开账：在营业系统中为水表建立计费档案并开始正常抄表计费
- 未开账：水表已安装但未在系统中建立计费档案，导致用水量未被计量
- 找不到表：抄表员在规定位置无法找到水表，可能被掩埋、移位或从未安装
- 口径：水表的管道直径（如DN15、DN50、DN200），口径越大通常用水量越大
- 特业水表：用于特种行业（洗浴、餐饮、施工等）的水表，执行较高水价
- 小价水表：执行居民生活用水价格的水表，水价低于特业
- 私自改管：未经供水企业批准，用户自行改动水表管道，可能影响计量
- 合规性排查：对水表安装、管道连接、用水性质等是否符合规定进行检查
- 内审：营业系统内部审核流程，对抄表数据合理性进行校验
- 换表：更换旧水表或故障水表
- 截门：水表前后的阀门，用于控制水流
- 缩径：将大口径管道改为小口径以匹配实际用水量

## 问题类型含义
- 翻拍：抄表员未现场拍摄水表照片，而是翻拍已有照片上传。典型表现：未到水表现场、翻拍旧照片或屏幕截图
- 水量异常不解码：远传水表数据出现异常，抄表员未到现场解码核实。典型表现：发现水量异常后未去现场、直接使用可能有误的远传数据
- 长期不开账：水表已安装但长期未在系统中开账计费。典型表现：水表处于未开账状态数月甚至数年
- 有表未验：水表已安装但长期处于未验收状态。典型表现：长期找不到表、现场锁门或废弃、找到后发现从未开过账
- 随意估数：抄表员未实际读取水表就估算指数进账。典型表现：压车/找不到表时直接估数、未二次到现场复核
- 错抄/误读：抄表员读取水表指数时看错数字。典型表现：多看或少看若干吨、内审时被退回改正
- 合规性排查：水表安装或用水方式存在合规性问题。典型表现：特业表与小价表混用、商户私自改管
- 其他：不属于以上分类的其他抄收质量问题`;

/**
 * Call DeepSeek API with case data to generate insights.
 * @param {string} apiKey - DeepSeek API key
 * @param {Array} cases - Array of case objects from quality-issues
 * @returns {{ rootCauses: Array<{title: string, desc: string}>, improvements: Array<{title: string, desc: string}> }}
 */
export async function generateInsights(apiKey, cases) {
  const caseSummary = cases.map((c, i) => {
    const vol = c.waterVolume !== null ? `${c.waterVolume}吨` : c.waterVolumeStatus;
    return `${i + 1}. [${c.problemType}] ${c.customerName}(${c.registrationNumber}) | ${c.area} | 水量: ${vol} | ${c.description}${c.handlingStatus ? ` | 处理: ${c.handlingStatus}` : ""}`;
  }).join("\n");

  const stats = {
    total: cases.length,
    byType: Object.entries(
      cases.reduce((acc, c) => { acc[c.problemType] = (acc[c.problemType] || 0) + 1; return acc; }, {}),
    ).sort((a, b) => b[1] - a[1]),
    noHandling: cases.filter((c) => !c.handlingStatus).length,
    unquantified: cases.filter((c) => c.waterVolumeStatus.includes("暂无法量化")).length,
    noDate: cases.filter((c) => !c.reviewDate).length,
  };

  const prompt = `你是一个水务公司客服区的质控分析师，负责撰写季度汇报材料。以下是本季度复核发现的${stats.total}个抄收质量案例数据：

${DOMAIN_CONTEXT}

## 本季度案例数据
${caseSummary}

问题类型分布：${stats.byType.map(([t, n]) => `${t}(${n}例)`).join("、")}

请根据以上案例的"情况说明/备注"内容，结合背景说明和术语定义，分析这些案例中反复出现的共性问题。重点关注：
- 案例中描述的具体违规行为或操作问题（如翻拍、估数、不开账、不验表等）
- 这些问题反映出的抄表员操作习惯或流程缺陷
- 不同案例之间的共同点和规律
- 使用专业术语描述问题（如"进账""防险表""远传水表""解码"等），避免泛化表述
- 明确以"抄表员"为问题主体，不要将问题归咎于质控部门

生成两部分内容：

1. 共性问题归纳：从案例描述中提炼反复出现的抄表员操作问题。条目数量根据案例中实际归纳出的独立共性问题维度来决定，不要机械凑数——有几个值得单独成条的共性问题就写几条（通常 2~6 条）。要具体引用案例中的实际情况，使用专业术语（如"防险表""进账""估数""解码"等），不要讨论元数据完整性（如是否填了处理状态、复核时间等）。每条 title 不超过 20 个字，desc 控制在 80-120 个中文字符。语言要像业务复盘，避免"AI式根因分析"。描述中要明确指出是抄表员的问题。

2. 下一步改进措施：针对上述共性问题提出下一步工作方向，条目数量与共性问题归纳一致（逐条呼应）。每条 title 不超过 20 个字，desc 控制在 80-120 个中文字符。

改进措施的措辞要求：
- 这是"下一步工作方向"，不是"整改通知"或"处罚清单"。
- 措辞要严谨、委婉、宏观，符合国企内部汇报材料的表达习惯。
- 禁止使用以下过硬表述："立即""严禁""扣罚""停水整改""限期处理""48小时内""自动报警""追缴差价""必须做某动作"。
- 推荐使用以下措辞：
  * "建议进一步完善……"
  * "推动相关部门协同……"
  * "结合实际逐步优化……"
  * "逐步完善……"
  * "探索建立……"
  * "持续跟踪……"
  * "形成常态化管理机制……"
  * "提升问题发现和闭环处置能力……"
  * "建议""推动""联合相关部门""完善协同机制""逐步建立""纳入后续跟踪""形成闭环管理""结合实际推进"
- 内容要笼统一些、稳妥一些，不要写得过于具体。
- 强调多部门协同、机制建设、流程完善，而非单方面处罚。
- 改进措施要与共性问题逐条呼应，但表达要更像"下一步工作方向"。
- 每条建议控制在 80-120 字，适合一页汇报展示。

返回严格JSON格式：
{
  "rootCauses": [
    {"title": "问题标题（20字以内）", "desc": "80-120字的具体描述"}
  ],
  "improvements": [
    {"title": "改进措施标题（20字以内）", "desc": "80-120字的工作方向描述"}
  ]
}

rootCauses 和 improvements 的数组长度必须相同，通常 2~6 条。只返回JSON，不要其他文字。`;

  const res = await fetch(DEEPSEEK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 2000,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`DeepSeek API 请求失败: HTTP ${res.status} - ${errText}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("DeepSeek API 返回内容为空");
  }

  // Extract JSON from response (handle markdown code blocks)
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`DeepSeek API 返回内容无法解析为 JSON:\n${content}`);
  }

  const parsed = JSON.parse(jsonMatch[0]);

  if (!parsed.rootCauses?.length || !parsed.improvements?.length) {
    throw new Error("DeepSeek API 返回的 JSON 缺少 rootCauses 或 improvements 字段");
  }

  return parsed;
}

/**
 * Generate TypeScript file content for ai-insights.ts
 */
export function generateInsightsTs(insights) {
  const lines = [];
  lines.push("// This file is auto-generated by prepare-report. Do not edit manually.");
  lines.push("");
  lines.push("export const rootCauses = [");
  for (const item of insights.rootCauses) {
    const title = (item.title || "").replace(/"/g, '\\"');
    const desc = (item.desc || "").replace(/"/g, '\\"');
    lines.push(`  { title: "${title}", desc: "${desc}" },`);
  }
  lines.push("];");
  lines.push("");
  lines.push("export const improvements = [");
  for (const item of insights.improvements) {
    const title = (item.title || "").replace(/"/g, '\\"');
    const desc = (item.desc || "").replace(/"/g, '\\"');
    lines.push(`  { title: "${title}", desc: "${desc}" },`);
  }
  lines.push("];");
  lines.push("");

  return lines.join("\n");
}

/**
 * Generate TypeScript file content for ai-insights-draft.ts
 * Includes metadata (generatedAt, reportPeriod)
 */
export function generateDraftTs(insights, reportPeriod) {
  const lines = [];
  lines.push("// This file is auto-generated by prepare-report. Do not edit manually.");
  lines.push("// This is a DRAFT — confirm via /ai-review before use.");
  lines.push("");
  lines.push(`export const draftMeta = {`);
  lines.push(`  reportPeriod: "${(reportPeriod || "").replace(/"/g, '\\"')}",`);
  lines.push(`  generatedAt: "${new Date().toISOString()}",`);
  lines.push(`};`);
  lines.push("");
  lines.push("export const rootCauses = [");
  for (const item of insights.rootCauses) {
    const title = (item.title || "").replace(/"/g, '\\"');
    const desc = (item.desc || "").replace(/"/g, '\\"');
    lines.push(`  { title: "${title}", desc: "${desc}" },`);
  }
  lines.push("];");
  lines.push("");
  lines.push("export const improvements = [");
  for (const item of insights.improvements) {
    const title = (item.title || "").replace(/"/g, '\\"');
    const desc = (item.desc || "").replace(/"/g, '\\"');
    lines.push(`  { title: "${title}", desc: "${desc}" },`);
  }
  lines.push("];");
  lines.push("");

  return lines.join("\n");
}
