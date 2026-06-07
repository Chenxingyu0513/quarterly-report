import { NextResponse } from "next/server";
import { getEnvStatus, getDataStatus, getReportMeta, getLastPublishInfo, getPublishedCount, hasBackup } from "@/lib/workstation";
import { getPublishStatus } from "@/lib/publish-status";

export async function GET() {
  try {
    const envStatus = getEnvStatus();
    const dataStatus = getDataStatus();
    const reportMeta = getReportMeta();
    const lastPublish = getLastPublishInfo();
    const publishedCount = getPublishedCount();
    const lastHasBackup = lastPublish.slug ? hasBackup(lastPublish.slug) : false;

    const publishStatus = getPublishStatus();

    return NextResponse.json({
      env: envStatus,
      data: dataStatus,
      reportMeta,
      archive: {
        publishedCount,
        lastPublish: {
          ...lastPublish,
          hasBackup: lastHasBackup,
        },
      },
      lastPublishAttempt: publishStatus,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
