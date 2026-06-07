import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const prisma = getPrisma();
    const events = await prisma.caseEvent.findMany({
      where: { caseId: id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ events });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "获取事件失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { eventType, content, operator } = body;

    if (!eventType || !content) {
      return NextResponse.json({ error: "缺少必要参数: eventType, content" }, { status: 400 });
    }

    const validTypes = ["review", "handling", "collaboration", "close", "merge", "split", "note"];
    if (!validTypes.includes(eventType)) {
      return NextResponse.json({ error: `无效的事件类型，可选: ${validTypes.join(", ")}` }, { status: 400 });
    }

    const prisma = getPrisma();
    const caseRecord = await prisma.case.findUnique({ where: { id } });
    if (!caseRecord) {
      return NextResponse.json({ error: "案例不存在" }, { status: 404 });
    }

    const event = await prisma.caseEvent.create({
      data: { caseId: id, eventType, content, operator: operator ?? null },
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "创建事件失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
