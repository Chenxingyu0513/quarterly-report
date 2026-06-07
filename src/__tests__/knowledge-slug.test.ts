import { describe, expect, it } from "vitest";
import { knowledgeEntryApiPath, sanitizeKnowledgeSlugPart } from "@/lib/knowledge-slug";

describe("knowledge slug helpers", () => {
  it("removes path separators from imported problem types", () => {
    expect(sanitizeKnowledgeSlugPart("错抄/误读")).toBe("错抄-误读");
  });

  it("encodes non-ASCII slugs in API paths", () => {
    expect(knowledgeEntryApiPath("problem-错抄-误读", "/versions")).toBe(
      "/api/knowledge/entries/problem-%E9%94%99%E6%8A%84-%E8%AF%AF%E8%AF%BB/versions",
    );
  });
});
