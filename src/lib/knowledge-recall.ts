import "server-only";
import { getPrisma } from "@/lib/prisma";

const MAX_CONTEXT_CHARS = 3000;

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  术语: ["名词", "定义", "术语"],
  质控项目: ["质控", "核查", "审核"],
  质控结果: ["结果", "结论"],
  问题类型: ["问题", "类型", "分类"],
  估数规则: ["估数", "估算"],
  职责边界: ["职责", "边界", "部门", "负责"],
  措辞: ["表述", "措辞", "用语"],
};

interface CategoryInfo {
  slug: string;
  name: string;
}

interface EntryWithContent {
  slug: string;
  name: string;
  content: string;
  riskLevel: string | null;
  categorySlug: string;
}

/**
 * Determine which knowledge categories are relevant based on case problem types.
 */
function detectRelevantCategories(problemTypes: string[]): string[] {
  const text = problemTypes.join("");
  const matched = new Set<string>();
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => text.includes(kw))) {
      matched.add(cat);
    }
  }
  return matched.size > 0 ? [...matched] : Object.keys(CATEGORY_KEYWORDS);
}

export interface RecalledKnowledge {
  contextText: string;
  entriesUsed: number;
  categoriesUsed: string[];
  version: string;
  truncated: boolean;
}

async function getCategories(): Promise<CategoryInfo[]> {
  const prisma = getPrisma();
  const cats = await prisma.knowledgeCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true },
  });
  return cats;
}

async function getPublishedEntriesWithContent(): Promise<EntryWithContent[]> {
  const prisma = getPrisma();
  const entries = await prisma.knowledgeEntry.findMany({
    where: { status: "published" },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { category: { select: { slug: true, name: true } } },
  });
  return entries.map((e) => ({
    slug: e.slug,
    name: e.name,
    content: e.content,
    riskLevel: e.riskLevel,
    categorySlug: e.category.slug,
  }));
}

export async function recallKnowledge(
  context: {
    problemTypes: string[];
    riskLevels?: string[];
  },
  options: { maxChars?: number } = {},
): Promise<RecalledKnowledge> {
  const maxChars = options.maxChars ?? MAX_CONTEXT_CHARS;
  const categorySlugs = detectRelevantCategories(context.problemTypes);

  const [allEntries, categories] = await Promise.all([
    getPublishedEntriesWithContent(),
    getCategories(),
  ]);
  const catNameMap = new Map(categories.map((c) => [c.slug, c.name]));

  const relevant = allEntries.filter((e) => {
    if (!categorySlugs.includes(e.categorySlug)) return false;
    if (context.riskLevels && context.riskLevels.length > 0 && e.riskLevel) {
      return context.riskLevels.includes(e.riskLevel);
    }
    return true;
  });

  const parts: string[] = [];
  let totalChars = 0;
  let truncated = false;

  for (const catSlug of categorySlugs) {
    if (totalChars >= maxChars) { truncated = true; break; }
    const catName = catNameMap.get(catSlug) || catSlug;
    const catEntries = relevant.filter((e) => e.categorySlug === catSlug);
    if (catEntries.length === 0) continue;

    const groupLines = [`## ${catName}`];
    for (const entry of catEntries) {
      const line = `- ${entry.name}：${entry.content}`;
      groupLines.push(line);
    }
    const groupText = groupLines.join("\n");
    if (totalChars + groupText.length > maxChars) {
      truncated = true;
      break;
    }
    parts.push(groupText);
    totalChars += groupText.length;
  }

  const version = `v${Date.now()}-${parts.length}cat`;

  return {
    contextText: parts.join("\n\n"),
    entriesUsed: relevant.length,
    categoriesUsed: categorySlugs,
    version,
    truncated,
  };
}

