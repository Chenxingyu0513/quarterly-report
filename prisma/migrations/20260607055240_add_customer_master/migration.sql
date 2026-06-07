-- CreateTable
CREATE TABLE "customer_master" (
    "registrationNumber" TEXT NOT NULL,
    "customerName" TEXT,
    "area" TEXT,
    "installationAddress" TEXT,
    "source" TEXT NOT NULL DEFAULT 'oracle',
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "batchId" TEXT,
    "isValid" BOOLEAN NOT NULL DEFAULT true,
    "invalidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_master_pkey" PRIMARY KEY ("registrationNumber")
);

-- CreateIndex
CREATE INDEX "customer_master_area_idx" ON "customer_master"("area");

-- CreateIndex
CREATE INDEX "customer_master_customerName_idx" ON "customer_master"("customerName");
