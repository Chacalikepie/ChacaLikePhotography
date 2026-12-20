/**
 * Filtered views of cached pages. A page that reads the URL's ?query can't be cached, so the
 * middleware rewrites /wildlife?group=birds to /wildlife/f/<code>, where the code packs the
 * known filters (sorted, base64url) into one path segment, and that page reads them back.
 * Edge-safe: used by the middleware.
 */
export const FILTER_KEYS = {
  "/favorites": ["tag", "year", "sort", "view"],
  "/wildlife": ["group", "sort"],
  "/journal": ["category"],
} as const;

export type FilterPage = keyof typeof FILTER_KEYS;

/** The cached path for these filters, or null when none apply (the plain page). */
export function filterPath(page: FilterPage, search: URLSearchParams): string | null {
  const kept = new URLSearchParams();
  for (const k of [...FILTER_KEYS[page]].sort()) {
    const v = search.get(k);
    if (v) kept.set(k, v.slice(0, 200));
  }
  const qs = kept.toString();
  return qs ? `${page}/f/${toBase64Url(qs)}` : null;
}

type Filters<P extends FilterPage> = Partial<Record<(typeof FILTER_KEYS)[P][number], string>>;

/** The filters packed into a /…/f/<code> path, as a plain record (unknown keys dropped). */
export function readFilters<P extends FilterPage>(page: P, code: string | undefined): Filters<P> {
  const out: Record<string, string> = {};
  if (!code) return out as Filters<P>;
  let qs: URLSearchParams;
  try {
    qs = new URLSearchParams(fromBase64Url(decodeURIComponent(code)));
  } catch {
    return out as Filters<P>;
  }
  for (const k of FILTER_KEYS[page]) {
    const v = qs.get(k);
    if (v) out[k] = v;
  }
  return out as Filters<P>;
}

// btoa/atob with UTF-8, URL-safe: works on the edge and in Node.
function toBase64Url(s: string) {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
