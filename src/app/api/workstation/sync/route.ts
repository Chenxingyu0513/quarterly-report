import { NextResponse } from "next/server";
import { syncFeishuData } from "@/lib/workstation";
import { addAuditLog } from "@/lib/audit-log";

export async function POST() {
  try {
    const result = await syncFeishuData();
    addAuditLog({
      action: "sync",
      operator: "system",
      details: result.success
        ? `飞书数据同步完成：${result.caseCount ?? 0} 条案例`
        : `飞书数据同步失败：${result.error ?? "未知错误"}`,
      result: result.success ? "success" : "error",
      errorMessage: result.success ? undefined : result.error,
    });
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    addAuditLog({
      action: "sync",
      operator: "system",
      details: `飞书数据同步异常`,
      result: "error",
      errorMessage: message,
    });
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
