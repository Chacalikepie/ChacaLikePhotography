import Link from "next/link";
import { AlbumMasonry } from "@/components/gallery/AlbumMasonry";
import { PhotoMasonry } from "@/components/gallery/PhotoMasonry";
import { getAlbumCards } from "@/lib/albums/queries";
import { formatTakenDate, toSrcSet } from "@/lib/photos/format";
import { getHeroPhotos, getPublicPhotos } from "@/lib/photos/public";
import type { PublicPhoto } from "@/lib/photos/types";

// A new random photo on every visit.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [hero, albums] = await Promise.all([getHeroPhotos(), getAlbumCards({ publishedOnly: true })]);
  // No albums yet: show recent photos below the hero instead.
  const recent = albums.length ? [] : await getPublicPhotos({ take: 30 });

  if (!hero.landscape && !albums.length) {
    return (
      <div className="py-32 text-center">
        <h1 className="text-4xl font-semibold tracking-tight">ChacaLikesPhotography</h1>
        <p className="mt-3 text-neutral-400">Photos coming soon.</p>
      </div>
    );
  }

  return (
    <div className="space-y-16">
      {hero.landscape && hero.portrait && <Hero landscape={hero.landscape} portrait={hero.portrait} />}

      <section id="albums" className="scroll-mt-28 space-y-6">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-semibold tracking-tight">{albums.length ? "Albums" : "Recent photos"}</h2>
          <Link href="/photos" className="text-sm text-neutral-400 hover:text-white">All photos →</Link>
        </div>
        {albums.length ? <AlbumMasonry albums={albums} /> : <PhotoMasonry photos={recent} />}
      </section>
    </div>
  );
}

/**
 * Full-screen random photo behind the (transparent) header. One <picture>, so the browser
 * downloads only the photo for the current screen shape: the portrait pick on portrait
 * screens (phones), the landscape pick otherwise.
 */
function Hero({ landscape, portrait }: { landscape: PublicPhoto; portrait: PublicPhoto }) {
  const credit = (p: PublicPhoto) => p.title ?? formatTakenDate(p.takenAt);
  const same = landscape.id === portrait.id;
  return (
    // Break out of the page's max-width and top padding to fill the whole viewport.
    <section className="relative left-1/2 -mt-8 h-[100svh] w-screen -translate-x-1/2 overflow-hidden bg-neutral-900">
      <picture>
        {!same && <source media="(orientation: portrait)" srcSet={toSrcSet(portrait.sources)} sizes="100vw" />}
        <img
          src={landscape.sources.at(-1)!.src}
          srcSet={toSrcSet(landscape.sources)}
          sizes="100vw"
          alt={landscape.alt}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-neutral-950/80 to-transparent" />
      {[
        { photo: landscape, cls: same ? "" : "portrait:hidden" },
        ...(same ? [] : [{ photo: portrait, cls: "landscape:hidden" }]),
      ].map(({ photo, cls }) => (
        <Link
          key={photo.id}
          href={`/photo/${photo.id}`}
          className={`absolute bottom-6 left-4 text-sm text-white/80 drop-shadow hover:text-white sm:left-6 ${cls}`}
        >
          {credit(photo)}
        </Link>
      ))}
      <a
        href="#albums"
        aria-label="Scroll to albums"
        className="absolute bottom-5 left-1/2 -translate-x-1/2 animate-bounce rounded-full p-2 text-2xl text-white/80 hover:text-white"
      >
        ↓
      </a>
    </section>
  );
}
