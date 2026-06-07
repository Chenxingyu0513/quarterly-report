-- CreateTable
CREATE TABLE "user_operation_logs" (
    "id" TEXT NOT NULL,
    "reportPeriodId" TEXT,
    "action" TEXT NOT NULL,
    "detail" TEXT,
    "operator" TEXT,
    "ipAddress" TEXT,
    "status" TEXT NOT NULL DEFAULT 'success',
    "errorMessage" TEXT,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_operation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_operation_logs_reportPeriodId_idx" ON "user_operation_logs"("reportPeriodId");

-- CreateIndex
CREATE INDEX "user_operation_logs_action_idx" ON "user_operation_logs"("action");

-- CreateIndex
CREATE INDEX "user_operation_logs_createdAt_idx" ON "user_operation_logs"("createdAt");
