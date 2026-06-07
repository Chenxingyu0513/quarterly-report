import { NextRequest, NextResponse } from "next/server";
import { rollbackPublish } from "@/lib/workstation";
import { addAuditLog } from "@/lib/audit-log";
import { validateJson, RollbackBody } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, RollbackBody);
    if (parsed.error) return parsed.error;
    const { slug } = parsed.data;

    const result = rollbackPublish(slug);
    addAuditLog({
      action: "rollback",
      operator: "system",
      details: result.success ? `汇报「${slug}」已回滚到上一版本` : `回滚失败：${result.error ?? "未知错误"}`,
      result: result.success ? "success" : "error",
      errorMessage: result.success ? undefined : result.error,
    });

    return NextResponse.json(result, {
      status: result.success ? 200 : 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    addAuditLog({
      action: "rollback",
      operator: "system",
      details: "回滚操作异常",
      result: "error",
      errorMessage: message,
    });
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
