import Link from "next/link";
import { AlbumMasonry } from "@/components/gallery/AlbumMasonry";
import { Gallery } from "@/components/gallery/Gallery";
import { PhotoMasonry } from "@/components/gallery/PhotoMasonry";
import { getAlbumCards } from "@/lib/albums/queries";
import { formatTakenDate } from "@/lib/photos/format";
import { getHeroPhotos, getPublicPhotos } from "@/lib/photos/public";
import type { PublicPhoto } from "@/lib/photos/types";
import { getTagNamesFor } from "@/lib/tags/queries";
import { HeroPhoto } from "@/components/site/HeroPhoto";
import { PageSnap } from "@/components/site/PageSnap";
import { Eyebrow } from "@/components/site/Eyebrow";
import { Markdown } from "@/components/site/Markdown";
import { ScreenClip } from "@/components/site/ScreenClip";
import { getSetting } from "@/lib/settings/queries";

// Cached, and re-rendered at most once a minute, which picks a new random hero photo.
// The admin's changes also refresh it straight away (api/revalidate).
export const revalidate = 60;

export default async function Home() {
  const [hero, albums, highlights, intro] = await Promise.all([
    getHeroPhotos(),
    getAlbumCards({ publishedOnly: true, albumsPage: true }),
    getPublicPhotos({ scope: "homepage" }),
    getSetting("home.intro"),
  ]);
  // Tags for the hero photos' details view (they're public photos, so their tags are too).
  const heroIds = [...new Set([hero.landscape?.id, hero.portrait?.id].filter((x): x is string => !!x))];
  const [heroTags, recent] = await Promise.all([
    getTagNamesFor(heroIds),
    // No albums yet: show recent photos below the hero instead.
    albums.length ? [] : getPublicPhotos({ scope: "any", take: 30 }),
  ]);

  if (!hero.landscape && !albums.length && !highlights.length) {
    return (
      <div className="py-32 text-center">
        <h1 className="text-4xl font-serif font-medium">ChacaLikePhotography</h1>
        <p className="mt-3 text-neutral-400">Photos coming soon.</p>
      </div>
    );
  }

  // The intro opens the first section under the photo, so scrolling snaps to both together.
  const introBlock = intro ? (
    <Markdown text={intro} className="mx-auto max-w-prose space-y-4 pb-6 text-center font-serif text-lg font-light leading-relaxed text-neutral-300 sm:text-xl" />
  ) : null;

  // Each section below the photo is at most one screen tall (below the header, with a little
  // room at the bottom), so scrolling steps through them one screen at a time; anything
  // that doesn't fit fades out under a link to the full page (ScreenClip).
  const screen =
    "flex snap-start scroll-mt-36 flex-col gap-6 max-h-[calc(100svh-11rem)] sm:scroll-mt-28 sm:max-h-[calc(100svh-9rem)]";

  return (
    <div className="space-y-16">
      {/* Scrolling snaps from the photo to each section below. */}
      <PageSnap />
      {hero.landscape && hero.portrait && (
        <Hero landscape={hero.landscape} portrait={hero.portrait} tags={heroTags} next={highlights.length ? "#highlights" : "#albums"} />
      )}

      {/* Photos marked "Home" in the admin library, newest first, in justified rows. */}
      {highlights.length > 0 && (
        <section id="highlights" className={screen}>
          {introBlock}
          <div className="flex items-end justify-between gap-4">
            <div>
              <Eyebrow>Selected work</Eyebrow>
              <h2 className="font-serif text-3xl font-light tracking-tight sm:text-4xl">Highlights</h2>
            </div>
            <Link href="/favorites" className="text-sm text-neutral-400 hover:text-white">All favorites →</Link>
          </div>
          <ScreenClip more={{ href: "/favorites", label: "All favorites" }}>
            <Gallery sections={[{ key: "highlights", photos: highlights }]} rowHeight={260} gap={6} />
          </ScreenClip>
        </section>
      )}

      <section id="albums" className={screen}>
        {!highlights.length && introBlock}
        <div className="flex items-end justify-between gap-4">
          <div>
            <Eyebrow>{albums.length ? "Explore the stories" : "Latest"}</Eyebrow>
            <h2 className="font-serif text-3xl font-light tracking-tight sm:text-4xl">{albums.length ? "Albums" : "Recent photos"}</h2>
          </div>
          {albums.length ? (
            <Link href="/albums" className="text-sm text-neutral-400 hover:text-white">All albums →</Link>
          ) : (
            !highlights.length && <Link href="/favorites" className="text-sm text-neutral-400 hover:text-white">Favorites →</Link>
          )}
        </div>
        <ScreenClip more={albums.length ? { href: "/albums", label: "All albums" } : { href: "/favorites", label: "All favorites" }}>
          {albums.length ? <AlbumMasonry albums={albums} /> : <PhotoMasonry photos={recent} />}
        </ScreenClip>
      </section>
    </div>
  );
}

/**
 * Full-screen random photo behind the (transparent) header; click it for the whole photo
 * with its details (see HeroPhoto).
 */
function Hero({
  landscape, portrait, tags, next,
}: {
  landscape: PublicPhoto;
  portrait: PublicPhoto;
  tags: Record<string, string[]>;
  /** The section the ↓ arrow scrolls to. */
  next: string;
}) {
  const credit = (p: PublicPhoto) => p.title ?? formatTakenDate(p.takenAt);
  const same = landscape.id === portrait.id;
  return (
    // Break out of the page's max-width and top padding to fill the whole viewport.
    <section className="relative left-1/2 -mt-8 h-[100svh] w-screen -translate-x-1/2 snap-start overflow-hidden bg-neutral-900">
      <HeroPhoto landscape={landscape} portrait={portrait} tags={tags} />
      {/* Text over a photo: always a dark fade and white type, in either theme (keep-palette). */}
      <div className="keep-palette pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 to-transparent" />
      {[
        { photo: landscape, cls: same ? "" : "portrait:hidden" },
        ...(same ? [] : [{ photo: portrait, cls: "landscape:hidden" }]),
      ].map(({ photo, cls }) => (
        <Link
          key={photo.id}
          href={`/photo/${photo.id}`}
          className={`keep-palette absolute bottom-6 left-4 text-xs uppercase tracking-[0.2em] text-white/80 drop-shadow hover:text-white sm:left-6 sm:text-sm ${cls}`}
        >
          {credit(photo)}
        </Link>
      ))}
      <a
        href={next}
        aria-label={next === "#highlights" ? "Scroll to highlights" : "Scroll to albums"}
        className="keep-palette absolute bottom-5 left-1/2 -translate-x-1/2 animate-bounce rounded-full p-2 text-2xl text-white/80 hover:text-white"
      >
        ↓
      </a>
    </section>
  );
}
