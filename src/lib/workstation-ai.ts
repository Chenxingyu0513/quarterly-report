import fs from "fs";
import path from "path";
import { loadEnv } from "./workstation-env";
import { getReportMeta, parseQualityIssues } from "./workstation-data";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const AI_DRAFT_PATH = path.join(ROOT, "src", "data", "ai-insights-draft.ts");

export async function generateAiDraft(): Promise<{
  success: boolean;
  rootCauses?: number;
  improvements?: number;
  caseCount?: number;
  keyCases?: number;
  typicalCases?: number;
  qualityPassed?: boolean;
  qualitySummary?: string;
  knowledgeVersion?: string;
  period?: string;
  error?: string;
}> {
  try {
    const env = loadEnv();
    const deepseekKey = env.DEEPSEEK_API_KEY;

    if (!deepseekKey) {
      return { success: false, error: "未配置 DEEPSEEK_API_KEY" };
    }

    if (!fs.existsSync(OUTPUT_PATH)) {
      return { success: false, error: "请先完成数据准备" };
    }

    const reportMeta = getReportMeta();
    if (!reportMeta.reportPeriod) {
      return { success: false, error: "未找到汇报期次信息" };
    }

    const { generateInsights, generateDraftTs } = await import("../../scripts/lib/deepseek.mjs");

    const content = fs.readFileSync(OUTPUT_PATH, "utf-8");
    const allCases = parseQualityIssues(content);
    const cases = allCases.filter((c) => c.includedInReport === true);

    if (cases.length === 0) {
      return { success: false, error: "没有纳入汇报的案例，请先在案例选择中保存" };
    }

    let knowledge = null;
    try {
      const problemTypes = [...new Set(cases.map((c) => c.problemType as string).filter(Boolean))];
      const { recallKnowledge } = await import("./knowledge-recall");
      knowledge = await recallKnowledge({ problemTypes });
    } catch {
      // Knowledge recall is optional
    }

    const insights = await generateInsights(deepseekKey, cases, knowledge ? {
      contextText: knowledge.contextText,
      version: knowledge.version,
    } : undefined);

    let qualityPassed = true;
    let qualitySummary = "";
    try {
      const { runAllQualityChecks } = await import("./quality-checks");
      const qualityReport = runAllQualityChecks(
        { rootCauses: insights.rootCauses, improvements: insights.improvements },
        { caseCount: cases.length },
      );
      qualityPassed = qualityReport.passed;
      qualitySummary = qualityReport.summary;
    } catch {
      qualitySummary = "质检模块不可用（跳过）";
    }

    const draftTs = generateDraftTs(insights, reportMeta.reportPeriod);
    fs.writeFileSync(AI_DRAFT_PATH, draftTs, "utf-8");

    return {
      success: true,
      rootCauses: insights.rootCauses.length,
      improvements: insights.improvements.length,
      caseCount: cases.length,
      keyCases: cases.filter((c) => c.isKeyCase === true).length,
      typicalCases: cases.filter((c) => c.isTypicalCase === true).length,
      qualityPassed,
      qualitySummary,
      knowledgeVersion: insights.knowledgeVersion || undefined,
      period: reportMeta.reportPeriod,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: message };
  }
}
