import "server-only";

/**
 * Validate a path segment (slug/filename) against path traversal attacks.
 * Only allows alphanumeric chars, hyphens, underscores, dots, and colons.
 */
export function isValidPathSegment(segment: string): boolean {
  if (!segment || segment.length > 200) return false;
  if (segment.includes("..") || segment.includes("/") || segment.includes("\\")) return false;
  return /^[a-zA-Z0-9一-鿿._\-\/:]+$/.test(segment);
}

/**
 * Validate a filename for attachment download.
 * Blocks path traversal, shell injection chars, and executable extensions.
 */
export function isValidFilename(filename: string): boolean {
  if (!filename || filename.length > 300) return false;
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) return false;
  if (/[<>:"|?*\x00-\x1f]/.test(filename)) return false;
  const blockedExtensions = [".exe", ".bat", ".cmd", ".sh", ".ps1", ".vbs", ".scr", ".hta", ".msi"];
  const ext = filename.toLowerCase().slice(filename.lastIndexOf("."));
  if (blockedExtensions.includes(ext)) return false;
  return true;
}

/**
 * Validate a slug against allowed characters.
 */
export function isValidSlug(slug: string): boolean {
  if (!slug || slug.length > 100) return false;
  return /^[a-zA-Z0-9-]+$/.test(slug);
}
