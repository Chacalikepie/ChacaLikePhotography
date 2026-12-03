import Link from "next/link";
import { AlbumMasonry } from "@/components/gallery/AlbumMasonry";
import { Gallery } from "@/components/gallery/Gallery";
import { PhotoMasonry } from "@/components/gallery/PhotoMasonry";
import { getAlbumCards } from "@/lib/albums/queries";
import { formatTakenDate } from "@/lib/photos/format";
import { getHeroPhotos, getPublicPhotos } from "@/lib/photos/public";
import type { PublicPhoto } from "@/lib/photos/types";
import { getPhotoTags } from "@/lib/tags/queries";
import { HeroPhoto } from "@/components/site/HeroPhoto";
import { PageSnap } from "@/components/site/PageSnap";
import { Eyebrow } from "@/components/site/Eyebrow";

// A new random photo on every visit.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [hero, albums, highlights] = await Promise.all([
    getHeroPhotos(),
    getAlbumCards({ publishedOnly: true, albumsPage: true }),
    getPublicPhotos({ scope: "homepage" }),
  ]);
  // No albums yet: show recent photos below the hero instead.
  const recent = albums.length ? [] : await getPublicPhotos({ scope: "any", take: 30 });
  // Tags for the hero photos' details view (they're public photos, so their tags are too).
  const heroIds = [...new Set([hero.landscape?.id, hero.portrait?.id].filter((x): x is string => !!x))];
  const heroTags = Object.fromEntries(
    await Promise.all(heroIds.map(async (id) => [id, (await getPhotoTags(id)).map((t) => t.name)] as const)),
  );

  if (!hero.landscape && !albums.length && !highlights.length) {
    return (
      <div className="py-32 text-center">
        <h1 className="text-4xl font-serif font-medium">ChacaLikePhotography</h1>
        <p className="mt-3 text-neutral-400">Photos coming soon.</p>
      </div>
    );
  }

  return (
    <div className="space-y-16">
      {/* Scrolling snaps from the photo to each section below. */}
      <PageSnap />
      {hero.landscape && hero.portrait && (
        <Hero landscape={hero.landscape} portrait={hero.portrait} tags={heroTags} next={highlights.length ? "#highlights" : "#albums"} />
      )}

      {/* Photos marked "Home" in the admin library, newest first, in justified rows. */}
      {highlights.length > 0 && (
        <section id="highlights" className="snap-start scroll-mt-28 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <Eyebrow>Selected work</Eyebrow>
              <h2 className="font-serif text-3xl font-light tracking-tight sm:text-4xl">Highlights</h2>
            </div>
            <Link href="/favorites" className="text-sm text-neutral-400 hover:text-white">All favorites →</Link>
          </div>
          <Gallery sections={[{ key: "highlights", photos: highlights }]} rowHeight={260} gap={6} />
        </section>
      )}

      <section id="albums" className="snap-start scroll-mt-28 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <Eyebrow>{albums.length ? "Explore the stories" : "Latest"}</Eyebrow>
            <h2 className="font-serif text-3xl font-light tracking-tight sm:text-4xl">{albums.length ? "Albums" : "Recent photos"}</h2>
          </div>
          {!highlights.length && <Link href="/favorites" className="text-sm text-neutral-400 hover:text-white">Favorites →</Link>}
        </div>
        {albums.length ? <AlbumMasonry albums={albums} /> : <PhotoMasonry photos={recent} />}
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
