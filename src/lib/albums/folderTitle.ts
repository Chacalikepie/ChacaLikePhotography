/**
 * An album title (and location) from a folder name:
 *   "BurkeLake-Feb28" → "Burke Lake, Feb 28" (location "Burke Lake")
 *   "LA-June" → "LA, June"; "Japan" → "Japan"; "Misc" → "Misc" (no location)
 */
export function folderTitle(folder: string): { title: string; location: string | null } {
  const spaced = (s: string) =>
    s
      .replace(/[_]+/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2") // BurkeLake → Burke Lake (LA stays LA)
      .replace(/([a-z])(\d)/g, "$1 $2") // Feb28 → Feb 28 (but E2E stays E2E)
      .replace(/\s+/g, " ")
      .trim();
  const [place, ...rest] = folder.split("-").map(spaced).filter(Boolean);
  const title = [place, rest.join(" ")].filter(Boolean).join(", ") || folder;
  return { title, location: place && !/^misc/i.test(place) ? place : null };
}
