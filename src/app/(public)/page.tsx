import Link from "next/link";
import { AlbumCardGrid } from "@/components/gallery/AlbumCardGrid";
import { Gallery } from "@/components/gallery/Gallery";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { getAlbumCards } from "@/lib/albums/queries";
import { getPublicPhotos } from "@/lib/photos/public";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [albums, favourites] = await Promise.all([
    getAlbumCards({ publishedOnly: true, take: 6 }),
    getPublicPhotos({ favouritesOnly: true, take: 30 }),
  ]);
  // Favourites if you've picked some, otherwise the most recent photos.
  const photos = favourites.length ? favourites : await getPublicPhotos({ take: 25 });
  const [hero, ...rest] = photos;

  if (!hero && !albums.length) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-4xl font-semibold tracking-tight">ChacaLikesPhotography</h1>
        <p className="mt-3 text-neutral-400">Photos coming soon.</p>
      </div>
    );
  }

  return (
    <div className="space-y-14">
      {hero && (
        <Link href={`/photo/${hero.id}`} className="relative block overflow-hidden rounded-xl bg-neutral-900">
          <PhotoImage photo={hero} sizes="(max-width: 1280px) 100vw, 1280px" priority className="max-h-[75vh] w-full object-cover" />
        </Link>
      )}

      {albums.length > 0 && (
        <section className="space-y-5">
          <SectionHeading title="Albums" href="/albums" linkLabel="All albums →" />
          <AlbumCardGrid albums={albums} hrefFor={(a) => `/albums/${a.slug}`} />
        </section>
      )}

      {rest.length > 0 && (
        <section className="space-y-5">
          <SectionHeading title={favourites.length ? "Favourites" : "Recent"} href="/timeline" linkLabel="See all by date →" />
          <Gallery sections={[{ key: "home", photos: rest }]} />
        </section>
      )}
    </div>
  );
}

function SectionHeading({ title, href, linkLabel }: { title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="text-xl font-semibold">{title}</h2>
      <Link href={href} className="text-sm text-neutral-400 hover:text-white">{linkLabel}</Link>
    </div>
  );
}
