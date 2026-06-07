export function sanitizeKnowledgeSlugPart(value: string): string {
  return value
    .trim()
    .replace(/[\\/]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function knowledgeEntryApiPath(slug: string, suffix = ""): string {
  const encodedSlug = encodeURIComponent(slug);
  return `/api/knowledge/entries/${encodedSlug}${suffix}`;
}
