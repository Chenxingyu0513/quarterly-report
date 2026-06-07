import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { publishReport } from "@/lib/workstation";
import { getPrisma } from "@/lib/prisma";
import { addAuditLog } from "@/lib/audit-log";
import { savePublishStatus, cleanupStaleTemp, cleanupStaleSyncProgress } from "@/lib/publish-status";

const PUBLISHED_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "published-reports");

function getRequestBaseUrl(request: NextRequest) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");
  const protocol = forwardedProto || request.nextUrl.protocol.replace(":", "");
  return host ? `${protocol}://${host}` : request.nextUrl.origin;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Clean up stale temp/bak directories and sync progress before publishing
    cleanupStaleTemp(24);
    cleanupStaleSyncProgress(1);

    const result = await publishReport(getRequestBaseUrl(request));
    if (!result.success) {
      savePublishStatus({
        slug: result.slug || "unknown",
        period: result.period || "unknown",
        success: false,
        failedStage: result.failedStage,
        error: result.error,
        timestamp: new Date().toISOString(),
        previousVersionRestored: result.failedStage === "switch" || result.failedStage === "verification",
      });
      return NextResponse.json(result, {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const publishedDir = path.join(PUBLISHED_DIR, result.slug!);

    // Write Publication record to database
    try {
      const prisma = getPrisma();
      const reportJson = JSON.parse(
        fs.readFileSync(path.join(publishedDir, "report.json"), "utf-8"),
      );
      const reportPeriod = reportJson.reportMeta?.reportPeriod || result.period;

      // Find matching report period record
      const periodRecord = await prisma.reportPeriod.findFirst({
        where: { period: { contains: reportPeriod } },
        orderBy: { createdAt: "desc" },
      });

      await prisma.publication.create({
        data: {
          reportPeriodId: periodRecord?.id || "unknown",
          period: result.period!,
          slug: result.slug!,
          version: 1,
          isLatest: true,
          snapshotPath: publishedDir,
          reportJsonPath: path.join(publishedDir, "report.json"),
          aiInsightsPath: path.join(publishedDir, "ai-insights.json"),
          metaPath: path.join(publishedDir, "meta.json"),
          pdfPath: path.join(publishedDir, "report.pdf"),
          imagesDir: path.join(publishedDir, "images"),
          caseCount: result.caseCount || 0,
          keyCaseCount: result.keyCases || 0,
          typicalCaseCount: result.typicalCases || 0,
          totalWaterVolume: result.totalWaterVolume || null,
          publishedAt: new Date(result.publishedAt || Date.now()),
        },
      });
    } catch {
      // DB recording is non-critical — don't fail the publish
    }

    const response = Object.fromEntries(
      Object.entries(result).filter(([k]) => k !== "path"),
    );
    savePublishStatus({
      slug: result.slug!,
      period: result.period!,
      success: true,
      timestamp: new Date().toISOString(),
    });
    addAuditLog({
      action: "publish",
      operator: "system",
      details: `汇报已发布 ${result.period}（${result.caseCount ?? 0} 例）`,
      result: "success",
      reportPeriod: result.period,
    });
    return NextResponse.json(
      response,
      { headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    addAuditLog({
      action: "publish",
      operator: "system",
      details: "发布失败",
      result: "error",
      errorMessage: message,
    });
    return NextResponse.json(
      { success: false, error: message },
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  }
}
