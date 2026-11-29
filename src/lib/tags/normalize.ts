// Pure tag helpers (no DB), shared by server actions and the tag input.

export const MAX_TAG_LENGTH = 40;
export const MAX_TAGS_PER_PHOTO = 30;

/** Tidy what was typed: trim, collapse spaces, drop a leading "#", cap the length. */
export function cleanTagName(raw: string): string {
  return raw.trim().replace(/^#+/, "").replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH);
}

/**
 * URL form of a tag: "Street Photography" → "street-photography", "Café" → "cafe".
 * Letters and digits from any script are kept, so "京都" stays "京都".
 * Tags with the same slug are the same tag, which makes matching case-insensitive.
 */
export function tagSlug(name: string): string {
  return cleanTagName(name)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // accents
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/** Clean a list of typed names, dropping empties and duplicates (case-insensitive). */
export function cleanTagNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = cleanTagName(raw);
    const slug = tagSlug(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push(name);
  }
  return out.slice(0, MAX_TAGS_PER_PHOTO);
}

/** Split typed text on commas, so "beach, sunset" adds two tags. */
export function splitTagInput(text: string): string[] {
  return text.split(",").map(cleanTagName).filter(Boolean);
}
