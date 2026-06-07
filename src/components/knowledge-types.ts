// ── Types ─────────────────────────────────────────────────────

export interface Category {
  slug: string;
  name: string;
  description: string | null;
  icon: string;
  sortOrder: number;
  entryCount: number;
}

export interface EntrySummary {
  slug: string;
  name: string;
  aliases: string[];
  riskLevel: string | null;
  status: string;
  version: number;
  categorySlug: string;
  categoryName: string;
  sortOrder: number;
  updatedAt: string;
}

export interface EntryDetail extends EntrySummary {
  content: string;
  structuredData: unknown;
  createdAt: string;
  changeReason: string | null;
  createdBy: string | null;
}
