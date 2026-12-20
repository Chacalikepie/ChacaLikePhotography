import type { Metadata } from "next";
import { AlbumMasonry } from "@/components/gallery/AlbumMasonry";
import { getAlbumCards } from "@/lib/albums/queries";
import { Eyebrow } from "@/components/site/Eyebrow";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
export const revalidate = 3600;
export const metadata: Metadata = { title: "Albums · ChacaLikePhotography" };

export default async function AlbumsPage() {
  const albums = await getAlbumCards({ publishedOnly: true, albumsPage: true });
  return (
    <div className="space-y-8">
      <div>
        <Eyebrow>Explore the stories</Eyebrow>
        <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">Albums</h1>
      </div>
      {albums.length ? (
        <AlbumMasonry albums={albums} />
      ) : (
        <p className="py-16 text-center text-neutral-500">No albums yet.</p>
      )}
    </div>
  );
}
