import { NextResponse } from "next/server";
import { generateAiDraft } from "@/lib/workstation";
import { getWorkstationCases } from "@/lib/workstation-cases";
import { addAuditLog } from "@/lib/audit-log";

export async function POST() {
  try {
    const cases = await getWorkstationCases();
    if (!cases.confirmation.valid) {
      addAuditLog({
        action: "generate_draft",
        operator: "system",
        details: "AI 初稿生成失败：案例选择未确认",
        result: "error",
        errorMessage: "本期案例选择尚未确认或已失效",
      });
      return NextResponse.json(
        { success: false, error: "本期案例选择尚未确认或已失效，请重新确认本期选择" },
        { status: 409 },
      );
    }
    const result = await generateAiDraft();
    addAuditLog({
      action: "generate_draft",
      operator: "system",
      details: result.success
        ? `AI 初稿生成完成：共性问题 ${result.rootCauses ?? 0} 条，改进建议 ${result.improvements ?? 0} 条`
        : `AI 初稿生成失败：${result.error ?? "未知错误"}`,
      result: result.success ? "success" : "error",
      reportPeriod: result.period,
      errorMessage: result.success ? undefined : result.error,
    });
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    addAuditLog({
      action: "generate_draft",
      operator: "system",
      details: `AI 初稿生成异常`,
      result: "error",
      errorMessage: message,
    });
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
