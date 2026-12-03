/** Gear names as cameras record them in EXIF, tidied for display. Client-safe. */

export type GearItem = { key: string; kind: "camera" | "lens"; label: string; count: number };

const COMPANY = /\s*(,?\s*(corporation|corp\.?|co\.,?\s*ltd\.?|inc\.?|ltd\.?|imaging|optical|digital solutions))+$/i;

/** "NIKON CORPORATION" → "Nikon", "OLYMPUS IMAGING CORP." → "Olympus", "Canon" stays. */
export function tidyMake(make: string): string {
  const m = make.trim().replace(COMPANY, "").trim();
  if (m.length > 3 && m === m.toUpperCase()) return m[0] + m.slice(1).toLowerCase();
  return m;
}

/** A camera's display name: "Canon EOS R7", "Nikon Z 6", "Sony ILCE-7M4". */
export function cameraLabel(make: string | null, model: string | null): string | null {
  const mk = make ? tidyMake(make) : "";
  const md = (model ?? "").trim();
  if (!md) return mk || null;
  if (!mk) return md;
  // Models often repeat the make ("Canon EOS R7", "NIKON Z 6"): use it once, nicely cased.
  if (md.toLowerCase().startsWith(mk.toLowerCase())) return `${mk}${md.slice(mk.length)}`;
  return `${mk} ${md}`;
}

export const gearKey = (kind: GearItem["kind"], label: string) => `${kind}:${label}`;
