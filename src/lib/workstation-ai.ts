import fs from "fs";
import path from "path";
import type { Prisma } from "@prisma/client";
import { loadEnv } from "./workstation-env";
import { getReportMeta, parseQualityIssues } from "./workstation-data";
import { getPrisma } from "./prisma";
import { addAuditLog } from "./audit-log";

const ROOT = /* turbopackIgnore: true */ process.cwd();
const OUTPUT_PATH = path.join(ROOT, "src", "data", "quality-issues.ts");
const RUNTIME_QUALITY_PATH = path.join(ROOT, "data", "runtime", "quality-issues.json");
const AI_DRAFT_PATH = path.join(ROOT, "src", "data", "ai-insights-draft.ts");

async function saveGenerationRecords(
  period: string,
  cases: Record<string, unknown>[],
  insights: {
    rootCauses: { title: string; desc: string }[];
    improvements: { title: string; desc: string }[];
    usage: { promptTokens: number; completionTokens: number; totalTokens: number } | null;
    durationMs: number;
    knowledgeVersion?: string | null;
    prompt?: string;
  },
  qualityPassed: boolean,
  qualitySummary: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const prisma = getPrisma();
    const periodRecord = await prisma.reportPeriod.findUnique({ where: { period } });
    if (!periodRecord) return { success: false, error: "找不到汇报期次" };

    const caseIds = cases.map((c) => String(c.id as number));
    const operations: Prisma.PrismaPromise<unknown>[] = [];

    if (insights.rootCauses.length > 0) {
      operations.push(prisma.aiDraft.create({
        data: {
          reportPeriodId: periodRecord.id,
          contentType: "chapter5",
          content: JSON.stringify(insights.rootCauses),
          caseIds,
          model: "deepseek-chat",
          prompt: insights.prompt ?? null,
          knowledgeVersion: insights.knowledgeVersion ?? null,
          promptTokens: insights.usage?.promptTokens ?? null,
          completionTokens: insights.usage?.completionTokens ?? null,
          totalTokens: insights.usage?.totalTokens ?? null,
          durationMs: insights.durationMs,
          retryCount: 0,
          qualityStatus: qualityPassed ? "passed" : "failed",
          qualityLog: qualitySummary ? { summary: qualitySummary } : undefined,
          status: qualityPassed ? "draft" : "failed",
        },
      }));
    }

    if (insights.improvements.length > 0) {
      operations.push(prisma.aiDraft.create({
        data: {
          reportPeriodId: periodRecord.id,
          contentType: "chapter6",
          content: JSON.stringify(insights.improvements),
          caseIds,
          model: "deepseek-chat",
          prompt: insights.prompt ?? null,
          knowledgeVersion: insights.knowledgeVersion ?? null,
          promptTokens: null,
          completionTokens: null,
          totalTokens: null,
          durationMs: insights.durationMs,
          retryCount: 0,
          status: qualityPassed ? "draft" : "failed",
        },
      }));
    }

    if (operations.length > 0) {
      await prisma.$transaction(operations);
    }

    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "数据库写入失败";
    try {
      addAuditLog({
        action: "ai_generation_record",
        operator: "system",
        details: `AI 生成记录写入失败：${message}`,
        result: "error",
        errorMessage: message,
        reportPeriod: period,
      });
    } catch { /* audit log is best-effort */ }
    return { success: false, error: message };
  }
}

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
  warning?: string;
}> {
  try {
    const env = loadEnv();
    const deepseekKey = env.DEEPSEEK_API_KEY;

    if (!deepseekKey) {
      return { success: false, error: "未配置 DEEPSEEK_API_KEY" };
    }

    if (!fs.existsSync(OUTPUT_PATH) && !fs.existsSync(RUNTIME_QUALITY_PATH)) {
      return { success: false, error: "请先完成数据准备" };
    }

    const reportMeta = getReportMeta();
    if (!reportMeta.reportPeriod) {
      return { success: false, error: "未找到汇报期次信息" };
    }

    const { generateInsights, generateDraftTs } = await import("../../scripts/lib/deepseek.mjs");

    let allCases: Record<string, unknown>[];
    if (fs.existsSync(RUNTIME_QUALITY_PATH)) {
      allCases = JSON.parse(fs.readFileSync(RUNTIME_QUALITY_PATH, "utf-8"));
    } else {
      const content = fs.readFileSync(OUTPUT_PATH, "utf-8");
      allCases = parseQualityIssues(content);
    }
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

    // Dual-write runtime JSON for production persistence
    const runtimeDir = path.join(ROOT, "data", "runtime");
    if (!fs.existsSync(runtimeDir)) fs.mkdirSync(runtimeDir, { recursive: true });
    fs.writeFileSync(
      path.join(runtimeDir, "ai-insights-draft.json"),
      JSON.stringify({
        rootCauses: insights.rootCauses,
        improvements: insights.improvements,
        reportPeriod: reportMeta.reportPeriod,
        generatedAt: new Date().toISOString(),
      }, null, 2),
      "utf-8",
    );

    // Save generation records to database (awaited, with transaction)
    const recordResult = await saveGenerationRecords(
      reportMeta.reportPeriod, cases, insights, qualityPassed, qualitySummary,
    );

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
      warning: recordResult.success ? undefined : `成本记录写入失败：${recordResult.error}`,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: message };
  }
}
