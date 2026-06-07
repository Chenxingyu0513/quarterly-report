-- AlterTable
ALTER TABLE "ai_confirmed_insights" ADD COLUMN     "knowledgeVersion" TEXT;

-- AlterTable
ALTER TABLE "ai_drafts" ADD COLUMN     "completionTokens" INTEGER,
ADD COLUMN     "durationMs" INTEGER,
ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "knowledgeVersion" TEXT,
ADD COLUMN     "prompt" TEXT,
ADD COLUMN     "promptTokens" INTEGER,
ADD COLUMN     "qualityLog" JSONB,
ADD COLUMN     "qualityStatus" TEXT,
ADD COLUMN     "retryCount" INTEGER,
ADD COLUMN     "totalTokens" INTEGER;

-- CreateIndex
CREATE INDEX "ai_drafts_status_idx" ON "ai_drafts"("status");
