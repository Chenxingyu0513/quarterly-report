
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "report_periods" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "title" TEXT,
    "department" TEXT,
    "year" INTEGER NOT NULL,
    "quarter" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "publishedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases" (
    "id" TEXT NOT NULL,
    "feishuRecordId" TEXT,
    "reportPeriodId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerNo" TEXT,
    "area" TEXT,
    "problemType" TEXT NOT NULL,
    "description" TEXT,
    "waterVolume" DOUBLE PRECISION,
    "waterVolumeStatus" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "sourceData" JSONB,
    "feishuUpdatedAt" TIMESTAMP(3),
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_photos" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "feishuFileKey" TEXT,
    "feishuMediaId" TEXT,
    "url" TEXT,
    "localPath" TEXT,
    "isSnapshot" BOOLEAN NOT NULL DEFAULT false,
    "snapshotPath" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_selection_states" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "reportPeriodId" TEXT NOT NULL,
    "isIncluded" BOOLEAN NOT NULL DEFAULT true,
    "isKeyCase" BOOLEAN NOT NULL DEFAULT false,
    "isTypical" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "changedBy" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_selection_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_drafts" (
    "id" TEXT NOT NULL,
    "reportPeriodId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "structuredData" JSONB,
    "caseIds" TEXT[],
    "model" TEXT,
    "promptVersion" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_confirmed_insights" (
    "id" TEXT NOT NULL,
    "reportPeriodId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "structuredData" JSONB,
    "sourceDraftId" TEXT,
    "confirmedBy" TEXT,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_confirmed_insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publications" (
    "id" TEXT NOT NULL,
    "reportPeriodId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "snapshotPath" TEXT NOT NULL,
    "reportJsonPath" TEXT,
    "aiInsightsPath" TEXT,
    "metaPath" TEXT,
    "pdfPath" TEXT,
    "imagesDir" TEXT,
    "caseCount" INTEGER NOT NULL,
    "keyCaseCount" INTEGER NOT NULL,
    "typicalCaseCount" INTEGER NOT NULL,
    "totalWaterVolume" DOUBLE PRECISION,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feishu_sync_records" (
    "id" TEXT NOT NULL,
    "reportPeriodId" TEXT NOT NULL,
    "syncType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "recordCount" INTEGER NOT NULL,
    "newCount" INTEGER NOT NULL DEFAULT 0,
    "updateCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "failedRecordIds" TEXT[],
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feishu_sync_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "report_periods_period_key" ON "report_periods"("period");

-- CreateIndex
CREATE INDEX "cases_reportPeriodId_idx" ON "cases"("reportPeriodId");

-- CreateIndex
CREATE INDEX "cases_problemType_idx" ON "cases"("problemType");

-- CreateIndex
CREATE UNIQUE INDEX "cases_feishuRecordId_reportPeriodId_key" ON "cases"("feishuRecordId", "reportPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "cases_id_reportPeriodId_key" ON "cases"("id", "reportPeriodId");

-- CreateIndex
CREATE INDEX "case_photos_caseId_idx" ON "case_photos"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "case_selection_states_caseId_reportPeriodId_key" ON "case_selection_states"("caseId", "reportPeriodId");

-- CreateIndex
CREATE INDEX "ai_drafts_reportPeriodId_idx" ON "ai_drafts"("reportPeriodId");

-- CreateIndex
CREATE INDEX "ai_drafts_contentType_idx" ON "ai_drafts"("contentType");

-- CreateIndex
CREATE INDEX "ai_confirmed_insights_reportPeriodId_idx" ON "ai_confirmed_insights"("reportPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "ai_confirmed_insights_reportPeriodId_contentType_key" ON "ai_confirmed_insights"("reportPeriodId", "contentType");

-- CreateIndex
CREATE INDEX "publications_reportPeriodId_idx" ON "publications"("reportPeriodId");

-- CreateIndex
CREATE INDEX "publications_period_idx" ON "publications"("period");

-- CreateIndex
CREATE UNIQUE INDEX "publications_slug_version_key" ON "publications"("slug", "version");

-- CreateIndex
CREATE INDEX "feishu_sync_records_reportPeriodId_idx" ON "feishu_sync_records"("reportPeriodId");

-- CreateIndex
CREATE INDEX "feishu_sync_records_status_idx" ON "feishu_sync_records"("status");

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_reportPeriodId_fkey" FOREIGN KEY ("reportPeriodId") REFERENCES "report_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_photos" ADD CONSTRAINT "case_photos_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_selection_states" ADD CONSTRAINT "case_selection_states_caseId_reportPeriodId_fkey" FOREIGN KEY ("caseId", "reportPeriodId") REFERENCES "cases"("id", "reportPeriodId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_drafts" ADD CONSTRAINT "ai_drafts_reportPeriodId_fkey" FOREIGN KEY ("reportPeriodId") REFERENCES "report_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_confirmed_insights" ADD CONSTRAINT "ai_confirmed_insights_reportPeriodId_fkey" FOREIGN KEY ("reportPeriodId") REFERENCES "report_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_confirmed_insights" ADD CONSTRAINT "ai_confirmed_insights_sourceDraftId_fkey" FOREIGN KEY ("sourceDraftId") REFERENCES "ai_drafts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_reportPeriodId_fkey" FOREIGN KEY ("reportPeriodId") REFERENCES "report_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feishu_sync_records" ADD CONSTRAINT "feishu_sync_records_reportPeriodId_fkey" FOREIGN KEY ("reportPeriodId") REFERENCES "report_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

