// Journal post bodies: Markdown, plus photo embeds on lines of their own (pure, no DB).
//
//   [[photo ID]]                one photo, the width of the text
//   [[photo ID | A caption]]    …with a caption under it
//   [[row ID ID ID]]            photos side by side, wider than the text
//   [[wide ID]]                 one photo across the whole page
//
// IDs are library photo ids. Photos that aren't public (or were deleted) are skipped on the site.

export type EmbedKind = "photo" | "row" | "wide";

export type Segment =
  | { kind: "text"; text: string }
  | { kind: EmbedKind; ids: string[]; caption: string | null };

const EMBED = /^\s*\[\[\s*(photo|row|wide)\s+([^\]|]+?)\s*(?:\|\s*([^\]]*?)\s*)?\]\]\s*$/i;

/** Split a body into Markdown text and photo embeds, in order. Empty text between embeds is dropped. */
export function parseBody(body: string): Segment[] {
  const out: Segment[] = [];
  let text: string[] = [];
  const flush = () => {
    const t = text.join("\n");
    if (t.trim()) out.push({ kind: "text", text: t.replace(/^\s*\n|\n\s*$/g, "") });
    text = [];
  };
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    const m = EMBED.exec(line);
    if (!m) { text.push(line); continue; }
    const ids = m[2].split(/[\s,]+/).filter(Boolean);
    if (!ids.length) { text.push(line); continue; }
    flush();
    const kind = m[1].toLowerCase() as EmbedKind;
    out.push({ kind, ids: kind === "row" ? ids : ids.slice(0, 1), caption: m[3]?.trim() || null });
  }
  flush();
  return out;
}

/** Every photo id embedded in a body, once each, in order. */
export function embeddedIds(body: string): string[] {
  return [...new Set(parseBody(body).flatMap((s) => (s.kind === "text" ? [] : s.ids)))];
}

/** The embed line for some photos, e.g. "[[row a b c]]". */
export function embedLine(kind: EmbedKind, ids: string[]): string {
  return `[[${kind} ${ids.join(" ")}]]`;
}

/**
 * A short plain-text excerpt: the first paragraph of text, without Markdown marks, cut at a
 * word near `max` characters. Used on the Journal page when a post has no summary.
 */
export function excerpt(body: string, max = 220): string {
  const first = parseBody(body)
    .filter((s): s is { kind: "text"; text: string } => s.kind === "text")
    .flatMap((s) => s.text.split(/\n\s*\n/))
    .map((p) => p.trim())
    .find((p) => p && !/^#{1,6}\s/.test(p));
  if (!first) return "";
  const plain = first
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // links → their text
    .replace(/^\s*(?:[-*+]|\d+\.|>)\s+/gm, "") // list and quote marks
    .replace(/[*_~`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[\s,;:.–—-]+$/, "")}…`;
}

/** URL form of a post title: "A Morning at the Marsh!" → "a-morning-at-the-marsh". */
export function postSlug(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}
