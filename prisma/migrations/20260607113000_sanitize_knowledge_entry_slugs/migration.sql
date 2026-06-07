UPDATE "knowledge_entries"
SET "slug" = 'problem-错抄-误读'
WHERE "slug" = 'problem-错抄/误读'
  AND NOT EXISTS (
    SELECT 1
    FROM "knowledge_entries"
    WHERE "slug" = 'problem-错抄-误读'
  );

UPDATE "knowledge_entry_versions"
SET "entrySlug" = 'problem-错抄-误读'
WHERE "entrySlug" = 'problem-错抄/误读';
