import "server-only";

import type { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";

type JsonValue = Prisma.InputJsonValue;

export interface KnowledgeCategorySummary {
  slug: string;
  name: string;
  description: string | null;
  icon: string;
  sortOrder: number;
  entryCount: number;
}

export interface KnowledgeEntrySummary {
  slug: string;
  name: string;
  aliases: string[];
  riskLevel: string | null;
  status: string;
  version: number;
  categorySlug: string;
  categoryName: string;
  sortOrder: number;
  updatedAt: Date;
}

export interface KnowledgeEntryDetail extends KnowledgeEntrySummary {
  content: string;
  structuredData: unknown;
  applicableDepartments: string[];
  applicablePeriods: string[];
  evidenceSource: string | null;
  relatedEntryIds: string[];
  sourceId: string | null;
  changeReason: string | null;
  effectiveDate: Date | null;
  createdBy: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
}

interface ListEntriesOptions {
  categorySlug?: string;
  status?: string;
  search?: string;
  riskLevel?: string;
}

export async function getCategories(): Promise<KnowledgeCategorySummary[]> {
  const prisma = getPrisma();
  const categories = await prisma.knowledgeCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { entries: true } },
    },
  });
  return categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    description: c.description,
    icon: c.icon,
    sortOrder: c.sortOrder,
    entryCount: c._count.entries,
  }));
}

export async function getEntries(options: ListEntriesOptions = {}): Promise<KnowledgeEntrySummary[]> {
  const prisma = getPrisma();
  const where: Record<string, unknown> = {};

  if (options.categorySlug) {
    const category = await prisma.knowledgeCategory.findUnique({ where: { slug: options.categorySlug } });
    if (category) where.categoryId = category.id;
  }
  if (options.status) where.status = options.status;
  if (options.riskLevel) where.riskLevel = options.riskLevel;
  if (options.search) {
    where.OR = [
      { name: { contains: options.search } },
      { content: { contains: options.search } },
    ];
  }

  const entries = await prisma.knowledgeEntry.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: {
      category: { select: { slug: true, name: true } },
    },
  });

  return entries.map((e) => ({
    slug: e.slug,
    name: e.name,
    aliases: e.aliases,
    riskLevel: e.riskLevel,
    status: e.status,
    version: e.version,
    categorySlug: e.category.slug,
    categoryName: e.category.name,
    sortOrder: e.sortOrder,
    updatedAt: e.updatedAt,
  }));
}

export async function getEntry(slug: string): Promise<KnowledgeEntryDetail | null> {
  const prisma = getPrisma();
  const entry = await prisma.knowledgeEntry.findUnique({
    where: { slug },
    include: {
      category: { select: { slug: true, name: true } },
    },
  });
  if (!entry) return null;

  return {
    slug: entry.slug,
    name: entry.name,
    aliases: entry.aliases,
    riskLevel: entry.riskLevel,
    status: entry.status,
    version: entry.version,
    categorySlug: entry.category.slug,
    categoryName: entry.category.name,
    sortOrder: entry.sortOrder,
    updatedAt: entry.updatedAt,
    content: entry.content,
    structuredData: entry.structuredData,
    applicableDepartments: entry.applicableDepartments,
    applicablePeriods: entry.applicablePeriods,
    evidenceSource: entry.evidenceSource,
    relatedEntryIds: entry.relatedEntryIds,
    sourceId: entry.sourceId,
    changeReason: entry.changeReason,
    effectiveDate: entry.effectiveDate,
    createdBy: entry.createdBy,
    reviewedBy: entry.reviewedBy,
    reviewedAt: entry.reviewedAt,
    createdAt: entry.createdAt,
  };
}

export async function createEntry(data: {
  categorySlug: string;
  slug: string;
  name: string;
  content: string;
  aliases?: string[];
  riskLevel?: string;
  status?: string;
  structuredData?: unknown;
  createdBy?: string;
}) {
  const prisma = getPrisma();
  const category = await prisma.knowledgeCategory.findUnique({ where: { slug: data.categorySlug } });
  if (!category) throw new Error(`分类不存在: ${data.categorySlug}`);

  const existing = await prisma.knowledgeEntry.findUnique({ where: { slug: data.slug } });
  if (existing) throw new Error(`条目 slug 已存在: ${data.slug}`);

  return prisma.knowledgeEntry.create({
    data: {
      categoryId: category.id,
      slug: data.slug,
      name: data.name,
      content: data.content,
      aliases: data.aliases || [],
      riskLevel: data.riskLevel || null,
      status: data.status || "draft",
      version: 1,
      structuredData: data.structuredData as JsonValue | undefined,
      createdBy: data.createdBy || null,
    },
    include: {
      category: { select: { slug: true, name: true } },
    },
  });
}

export async function updateEntry(
  slug: string,
  data: {
    name?: string;
    content?: string;
    aliases?: string[];
    riskLevel?: string;
    structuredData?: unknown;
    changeReason?: string;
    createdBy?: string;
  },
) {
  const prisma = getPrisma();
  const existing = await prisma.knowledgeEntry.findUnique({ where: { slug } });
  if (!existing) throw new Error(`条目不存在: ${slug}`);

  return prisma.knowledgeEntry.update({
    where: { slug },
    data: {
      name: data.name,
      content: data.content,
      aliases: data.aliases,
      riskLevel: data.riskLevel ?? null,
      structuredData: data.structuredData as JsonValue,
      changeReason: data.changeReason,
      createdBy: data.createdBy,
      // Bump version on content change
      ...(data.content ? { version: existing.version + 1 } : {}),
    },
    include: {
      category: { select: { slug: true, name: true } },
    },
  });
}

export async function updateEntryStatus(slug: string, status: string, reviewedBy?: string) {
  const prisma = getPrisma();
  const existing = await prisma.knowledgeEntry.findUnique({ where: { slug } });
  if (!existing) throw new Error(`条目不存在: ${slug}`);

  return prisma.knowledgeEntry.update({
    where: { slug },
    data: {
      status,
      reviewedBy: status === "review" ? reviewedBy || null : existing.reviewedBy,
      reviewedAt: status === "review" ? new Date() : existing.reviewedAt,
    },
    include: {
      category: { select: { slug: true, name: true } },
    },
  });
}

export async function deleteEntry(slug: string) {
  const prisma = getPrisma();
  const existing = await prisma.knowledgeEntry.findUnique({ where: { slug } });
  if (!existing) throw new Error(`条目不存在: ${slug}`);

  await prisma.knowledgeEntry.delete({ where: { slug } });
  return { success: true };
}

export async function batchUpdateEntryStatus(slugs: string[], status: string, reviewedBy?: string) {
  const prisma = getPrisma();
  const entries = await prisma.knowledgeEntry.findMany({ where: { slug: { in: slugs } } });
  if (entries.length === 0) return { updated: 0 };

  const result = await prisma.knowledgeEntry.updateMany({
    where: { slug: { in: slugs } },
    data: {
      status,
      ...(status === "review" ? { reviewedBy: reviewedBy || null, reviewedAt: new Date() } : {}),
    },
  });
  return { updated: result.count };
}

export async function batchDeleteEntries(slugs: string[]) {
  const prisma = getPrisma();
  const result = await prisma.knowledgeEntry.deleteMany({
    where: { slug: { in: slugs } },
  });
  return { deleted: result.count };
}
