import Link from "next/link";
import { getAlbumCards } from "@/lib/albums/queries";
import { getSocialLinks } from "@/lib/about/queries";
import { SocialLinks } from "./SocialIcons";
import { SUPPORT_BG, supportAt } from "./tones";
import { Wordmark } from "./Wordmark";

/**
 * Site footer. Its stripe is a small chart of what's here: one segment per public album,
 * sized by its photo count and in a supporting colour, with a key underneath. Each segment
 * and key entry links to its album. Password-protected albums are left out.
 */
export async function SiteFooter() {
  const [socials, cards] = await Promise.all([
    getSocialLinks(),
    getAlbumCards({ publishedOnly: true, albumsPage: true }),
  ]);
  const albums = cards
    .filter((a) => !a.locked && a.photoCount > 0)
    .sort((a, b) => b.photoCount - a.photoCount)
    .map((a, i) => ({ ...a, colour: SUPPORT_BG[supportAt(i)] }));
  const plural = (n: number) => `${n} photo${n === 1 ? "" : "s"}`;

  return (
    <footer className="mx-auto mt-16 w-full max-w-7xl px-4 pb-10 sm:px-6">
      {albums.length > 0 && (
        <nav aria-label="Albums by number of photos" className="mb-6 space-y-3">
          {/* The stripe: segments grow from a hairline to a bar on hover. */}
          <div className="flex h-3 items-center gap-0.5">
            {albums.map((a) => (
              <Link
                key={a.id}
                href={`/albums/${a.slug}`}
                title={`${a.title}: ${plural(a.photoCount)}`}
                aria-hidden
                tabIndex={-1}
                className={`h-1 rounded-full transition-[height] duration-200 hover:h-3 ${a.colour}`}
                style={{ flexGrow: a.photoCount, flexBasis: 0 }}
              />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-500">
            {albums.map((a) => (
              <li key={a.id}>
                <Link href={`/albums/${a.slug}`} className="inline-flex items-center gap-1.5 hover:text-white">
                  <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${a.colour}`} />
                  {a.title} <span className="text-neutral-600">{a.photoCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-neutral-800 pt-6">
        <span className="font-serif text-lg text-neutral-300">
          <Wordmark />
        </span>
        <div className="flex items-center gap-6">
          <SocialLinks links={socials} iconClassName="h-5 w-5" />
          <span className="text-xs text-neutral-500">© {new Date().getFullYear()}</span>
        </div>
      </div>
    </footer>
  );
}
