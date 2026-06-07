-- AlterTable
ALTER TABLE "case_photos" ADD COLUMN     "fileHash" TEXT,
ADD COLUMN     "fileSize" INTEGER;

-- AlterTable
ALTER TABLE "cases" ADD COLUMN     "handlingStatus" TEXT,
ADD COLUMN     "installationAddress" TEXT,
ADD COLUMN     "reportChapter" TEXT,
ADD COLUMN     "reviewDate" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "case_events" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "operator" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "case_events_caseId_idx" ON "case_events"("caseId");

-- CreateIndex
CREATE INDEX "case_events_eventType_idx" ON "case_events"("eventType");

-- CreateIndex
CREATE INDEX "case_photos_fileHash_idx" ON "case_photos"("fileHash");

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
