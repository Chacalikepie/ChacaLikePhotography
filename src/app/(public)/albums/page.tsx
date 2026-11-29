import type { Metadata } from "next";
import { AlbumCardGrid } from "@/components/gallery/AlbumCardGrid";
import { getAlbumCards } from "@/lib/albums/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Albums · ChacaLikesPhotography" };

export default async function AlbumsPage() {
  const albums = await getAlbumCards({ publishedOnly: true });
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold tracking-tight">Albums</h1>
      {albums.length ? (
        <AlbumCardGrid albums={albums} hrefFor={(a) => `/albums/${a.slug}`} />
      ) : (
        <p className="py-16 text-center text-neutral-500">No albums yet.</p>
      )}
    </div>
  );
}
