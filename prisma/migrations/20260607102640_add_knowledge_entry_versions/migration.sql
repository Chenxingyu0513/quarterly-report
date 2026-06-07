-- CreateTable
CREATE TABLE "knowledge_entry_versions" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "entrySlug" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "structuredData" JSONB,
    "changeReason" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "knowledge_entry_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "knowledge_entry_versions_entryId_idx" ON "knowledge_entry_versions"("entryId");

-- CreateIndex
CREATE INDEX "knowledge_entry_versions_entrySlug_idx" ON "knowledge_entry_versions"("entrySlug");

-- AddForeignKey
ALTER TABLE "knowledge_entry_versions" ADD CONSTRAINT "knowledge_entry_versions_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "knowledge_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
