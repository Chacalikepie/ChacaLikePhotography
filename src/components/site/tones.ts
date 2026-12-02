/**
 * The site's colours (defined in globals.css). Ochre is THE accent: everything you interact
 * with (nav underline, selected chips, section labels, focus) uses it. The supporting earth
 * colours around it are decoration only, used to tell things apart: tags, wildlife groups,
 * the footer stripe. Class names are written out in full so Tailwind finds them.
 */

/** A selected chip / toggle, and an unselected one. */
export const CHIP_ON = "border-accent bg-accent text-neutral-950";
export const CHIP_OFF = "border-neutral-800 text-neutral-300 hover:border-accent/60 hover:text-white";

export type Support = "olive" | "terracotta" | "saffron" | "clay";

/** The supporting colours, in the order they're handed out. */
export const SUPPORT: Support[] = ["olive", "terracotta", "saffron", "clay"];

/** Backgrounds (dots, bars, stripes) in each supporting colour. */
export const SUPPORT_BG: Record<Support | "ochre", string> = {
  ochre: "bg-ochre",
  olive: "bg-olive",
  terracotta: "bg-terracotta",
  saffron: "bg-saffron",
  clay: "bg-clay",
};

/** A stable supporting colour for a name (e.g. a tag slug): the same tag is always the same colour. */
export function supportFor(key: string): Support {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return SUPPORT[Math.abs(h) % SUPPORT.length];
}

/** The supporting colour for the nth item in a fixed list (e.g. wildlife groups in field-guide order). */
export const supportAt = (i: number): Support => SUPPORT[i % SUPPORT.length];
