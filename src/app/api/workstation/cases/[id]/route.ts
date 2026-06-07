import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const prisma = getPrisma();
    const caseRecord = await prisma.case.findUnique({
      where: { id },
      include: {
        photos: { orderBy: { sortOrder: "asc" } },
        events: { orderBy: { createdAt: "desc" } },
        selectionStates: {
          orderBy: { changedAt: "desc" },
          take: 1,
        },
      },
    });

    if (!caseRecord) {
      return NextResponse.json({ error: "案例不存在" }, { status: 404 });
    }

    return NextResponse.json({ case: caseRecord });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "获取案例详情失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { handlingStatus, reviewDate, reportChapter, description, installationAddress } = body;

    const prisma = getPrisma();
    const caseRecord = await prisma.case.findUnique({ where: { id } });
    if (!caseRecord) {
      return NextResponse.json({ error: "案例不存在" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    if (handlingStatus !== undefined) updateData.handlingStatus = handlingStatus;
    if (reviewDate !== undefined) updateData.reviewDate = new Date(reviewDate);
    if (reportChapter !== undefined) updateData.reportChapter = reportChapter;
    if (description !== undefined) updateData.description = description;
    if (installationAddress !== undefined) updateData.installationAddress = installationAddress;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "没有需要更新的字段" }, { status: 400 });
    }

    const updated = await prisma.case.update({
      where: { id },
      data: updateData,
      include: {
        photos: { orderBy: { sortOrder: "asc" } },
        events: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ case: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "更新案例失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
