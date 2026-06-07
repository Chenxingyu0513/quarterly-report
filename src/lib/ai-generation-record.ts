import "server-only";
import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";

type JsonValue = Prisma.InputJsonValue;

export interface CreateGenerationRecordInput {
  reportPeriodId: string;
  contentType: string;
  content: string;
  structuredData?: unknown;
  caseIds: string[];
  model?: string;
  prompt?: string | null;
  promptVersion?: string;
  knowledgeVersion?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  durationMs?: number;
  retryCount?: number;
  qualityStatus?: string;
  qualityLog?: unknown;
  errorMessage?: string;
  status?: string;
}

export interface GenerationRecord {
  id: string;
  reportPeriodId: string;
  contentType: string;
  content: string;
  structuredData: unknown;
  caseIds: string[];
  model: string | null;
  prompt: string | null;
  promptVersion: string | null;
  knowledgeVersion: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  durationMs: number | null;
  retryCount: number | null;
  qualityStatus: string | null;
  qualityLog: unknown;
  errorMessage: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function createGenerationRecord(
  input: CreateGenerationRecordInput,
): Promise<GenerationRecord> {
  const prisma = getPrisma();
  const record = await prisma.aiDraft.create({
    data: {
      reportPeriodId: input.reportPeriodId,
      contentType: input.contentType,
      content: input.content,
      structuredData: input.structuredData as JsonValue | undefined,
      caseIds: input.caseIds,
      model: input.model ?? null,
      prompt: input.prompt ?? null,
      promptVersion: input.promptVersion ?? null,
      knowledgeVersion: input.knowledgeVersion ?? null,
      promptTokens: input.promptTokens ?? null,
      completionTokens: input.completionTokens ?? null,
      totalTokens: input.totalTokens ?? null,
      durationMs: input.durationMs ?? null,
      retryCount: input.retryCount ?? null,
      qualityStatus: input.qualityStatus ?? null,
      qualityLog: input.qualityLog as JsonValue | undefined,
      errorMessage: input.errorMessage ?? null,
      status: input.status ?? "draft",
    },
  });
  return recordToGenerationRecord(record);
}

export async function updateGenerationRecord(
  id: string,
  data: Partial<CreateGenerationRecordInput> & {
    content?: string;
    qualityStatus?: string;
    qualityLog?: unknown;
    errorMessage?: string;
    status?: string;
  },
): Promise<GenerationRecord> {
  const prisma = getPrisma();
  const record = await prisma.aiDraft.update({
    where: { id },
    data: {
      ...(data.content !== undefined && { content: data.content }),
      ...(data.structuredData !== undefined && { structuredData: data.structuredData as JsonValue }),
      ...(data.qualityStatus !== undefined && { qualityStatus: data.qualityStatus }),
      ...(data.qualityLog !== undefined && { qualityLog: data.qualityLog as JsonValue }),
      ...(data.errorMessage !== undefined && { errorMessage: data.errorMessage }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.totalTokens !== undefined && { totalTokens: data.totalTokens }),
      ...(data.completionTokens !== undefined && { completionTokens: data.completionTokens }),
      ...(data.promptTokens !== undefined && { promptTokens: data.promptTokens }),
      ...(data.durationMs !== undefined && { durationMs: data.durationMs }),
    },
  });
  return recordToGenerationRecord(record);
}

export async function getGenerationRecords(
  reportPeriodId: string,
  contentType?: string,
): Promise<GenerationRecord[]> {
  const prisma = getPrisma();
  const records = await prisma.aiDraft.findMany({
    where: {
      reportPeriodId,
      ...(contentType && { contentType }),
    },
    orderBy: { createdAt: "desc" },
  });
  return records.map(recordToGenerationRecord);
}

export async function getLatestGenerationRecord(
  reportPeriodId: string,
  contentType: string,
): Promise<GenerationRecord | null> {
  const prisma = getPrisma();
  const record = await prisma.aiDraft.findFirst({
    where: { reportPeriodId, contentType },
    orderBy: { createdAt: "desc" },
  });
  return record ? recordToGenerationRecord(record) : null;
}

function recordToGenerationRecord(record: {
  id: string;
  reportPeriodId: string;
  contentType: string;
  content: string;
  structuredData: unknown;
  caseIds: string[];
  model: string | null;
  prompt: string | null;
  promptVersion: string | null;
  knowledgeVersion: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  durationMs: number | null;
  retryCount: number | null;
  qualityStatus: string | null;
  qualityLog: unknown;
  errorMessage: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): GenerationRecord {
  return record;
}

