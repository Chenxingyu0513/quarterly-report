import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

function getDeepSeekPricing() {
  const prompt = parseFloat(process.env.DEEPSEEK_PROMPT_PRICE_PER_M || "1.0");
  const completion = parseFloat(process.env.DEEPSEEK_COMPLETION_PRICE_PER_M || "2.0");
  const source = process.env.DEEPSEEK_PRICE_SOURCE || "https://platform.deepseek.com/api-docs/pricing";
  const effectiveDate = process.env.DEEPSEEK_PRICE_EFFECTIVE_DATE || "2026-06-07";
  return { prompt, completion, source, effectiveDate };
}

export async function GET() {
  try {
    const prisma = getPrisma();

    const records = await prisma.aiDraft.findMany({
      select: {
        id: true,
        contentType: true,
        model: true,
        promptTokens: true,
        completionTokens: true,
        totalTokens: true,
        durationMs: true,
        retryCount: true,
        qualityStatus: true,
        status: true,
        createdAt: true,
        reportPeriod: { select: { period: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Aggregate cost
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalDurationMs = 0;
    let generationCount = 0;

    // Per-period aggregation
    const periodMap = new Map<string, {
      period: string;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      durationMs: number;
      count: number;
    }>();

    // Deduplicate: rootCauses + improvements share the same prompt,
    // so only count rootCauses token usage
    const rootCauseRecords = records.filter((r) => r.contentType === "chapter5");

    for (const r of rootCauseRecords) {
      totalPromptTokens += r.promptTokens || 0;
      totalCompletionTokens += r.completionTokens || 0;
      totalDurationMs += r.durationMs || 0;
      generationCount++;
    }

    for (const r of rootCauseRecords) {
      const period = r.reportPeriod?.period || "unknown";
      const entry = periodMap.get(period) || {
        period,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        durationMs: 0,
        count: 0,
      };
      entry.promptTokens += r.promptTokens || 0;
      entry.completionTokens += r.completionTokens || 0;
      entry.totalTokens += (r.promptTokens || 0) + (r.completionTokens || 0);
      entry.durationMs += r.durationMs || 0;
      entry.count++;
      periodMap.set(period, entry);
    }

    const pricing = getDeepSeekPricing();
    const promptCost = (totalPromptTokens / 1_000_000) * pricing.prompt;
    const completionCost = (totalCompletionTokens / 1_000_000) * pricing.completion;
    const totalCost = promptCost + completionCost;

    return NextResponse.json({
      pricing: {
        model: "deepseek-chat",
        promptPricePerM: pricing.prompt,
        completionPricePerM: pricing.completion,
        source: pricing.source,
        effectiveDate: pricing.effectiveDate,
        isEstimate: true,
      },
      summary: {
        totalGenerations: generationCount,
        totalPromptTokens,
        totalCompletionTokens,
        totalTokens: totalPromptTokens + totalCompletionTokens,
        avgDurationMs: generationCount > 0 ? Math.round(totalDurationMs / generationCount) : 0,
        estimatedCostYuan: Math.round(totalCost * 100) / 100,
        estimatedCost: `${totalCost.toFixed(4)} 元 (约 ¥${totalCost.toFixed(2)})`,
      },
      byPeriod: Array.from(periodMap.values()).sort((a, b) => b.period.localeCompare(a.period)),
      recentRecords: rootCauseRecords.slice(0, 10).map((r) => ({
        id: r.id,
        period: r.reportPeriod?.period || "unknown",
        model: r.model,
        promptTokens: r.promptTokens,
        completionTokens: r.completionTokens,
        totalTokens: r.totalTokens,
        durationMs: r.durationMs,
        retryCount: r.retryCount,
        qualityStatus: r.qualityStatus,
        status: r.status,
        createdAt: r.createdAt?.toISOString(),
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
