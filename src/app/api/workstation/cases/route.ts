import { NextRequest, NextResponse } from "next/server";
import {
  getWorkstationCases,
  saveWorkstationCaseSelections,
} from "@/lib/workstation-cases";
import { validateJson, WorkstationCasesBody } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const period = request.nextUrl.searchParams.get("period") || undefined;
    return NextResponse.json(await getWorkstationCases(period));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "读取案例失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await validateJson(request, WorkstationCasesBody);
    if (parsed.error) return parsed.error;
    const { reportPeriod, selectedCases } = parsed.data;

    const uniqueIds = new Set(selectedCases.map((item) => String(item.id)));
    if (uniqueIds.size !== selectedCases.length) {
      return NextResponse.json({ error: "selectedCases 包含重复案例" }, { status: 400 });
    }

    const result = await saveWorkstationCaseSelections(
      reportPeriod,
      selectedCases,
    );
    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "保存案例失败";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
