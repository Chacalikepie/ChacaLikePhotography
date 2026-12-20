import type { Metadata } from "next";
import { AlbumMasonry } from "@/components/gallery/AlbumMasonry";
import { Eyebrow } from "@/components/site/Eyebrow";
import { TravelMap, type TravelPin } from "@/components/travel/TravelMap";
import { getAlbumCards } from "@/lib/albums/queries";
import { formatDateRange } from "@/lib/photos/format";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
export const revalidate = 3600;
export const metadata: Metadata = { title: "Travel · ChacaLikePhotography" };

export default async function TravelPage() {
  const albums = await getAlbumCards({ publishedOnly: true, travel: true });
  const pins: TravelPin[] = albums.map((a) => ({
    id: a.id,
    lat: a.pin!.lat,
    lng: a.pin!.lng,
    href: `/albums/${a.slug}`,
    title: a.title,
    location: a.location,
    dates: formatDateRange(a.startDate, a.endDate),
    cover: a.cover,
    locked: a.locked,
  }));

  return (
    <div className="space-y-12">
      <div className="space-y-8">
        <div>
          <Eyebrow>Places I&apos;ve been</Eyebrow>
          <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">Travel</h1>
        </div>
        <TravelMap pins={pins} />
      </div>

      {albums.length ? (
        <section className="space-y-6">
          <h2 className="font-serif text-2xl font-light tracking-tight sm:text-3xl">Trips</h2>
          <AlbumMasonry albums={albums} />
        </section>
      ) : (
        <p className="py-10 text-center text-neutral-500">No trips yet.</p>
      )}
    </div>
  );
}
