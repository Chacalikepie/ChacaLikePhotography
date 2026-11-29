import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LayoutRenderer } from "@/components/layouts/LayoutRenderer";
import { AlbumHeader } from "@/components/layouts/AlbumHeader";
import { getPublishedAlbum } from "@/lib/albums/queries";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const album = await getPublishedAlbum((await params).slug);
  if (!album) return {};
  const og = album.cover?.sources[Math.min(1, album.cover.sources.length - 1)];
  return {
    title: `${album.state.title} · ChacaLikesPhotography`,
    description: album.state.description ?? undefined,
    openGraph: og ? { images: [{ url: og.src, width: og.width, height: og.height }] } : undefined,
  };
}

export default async function AlbumPage({ params }: Props) {
  const album = await getPublishedAlbum((await params).slug);
  if (!album) notFound();

  // Story albums are books: the cover page carries the title, so no separate header.
  if (album.state.layoutType === "STORY") return <LayoutRenderer album={album.state} photos={album.photos} />;

  return (
    <div className="space-y-10">
      <AlbumHeader album={album.state} />
      <LayoutRenderer album={album.state} photos={album.photos} />
    </div>
  );
}
