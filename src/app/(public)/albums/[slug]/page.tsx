import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LayoutRenderer } from "@/components/layouts/LayoutRenderer";
import { AlbumHeader } from "@/components/layouts/AlbumHeader";
import { AlbumHero } from "@/components/layouts/AlbumHero";
import { AlbumSlideshowButton } from "@/components/site/AlbumSlideshowButton";
import { AlbumUnlock } from "@/components/site/AlbumUnlock";
import { getPublishedAlbum } from "@/lib/albums/queries";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const album = await getPublishedAlbum((await params).slug);
  if (!album) return {};
  if (album.locked) return { title: `${album.title} · ChacaLikePhotography`, robots: { index: false } };
  const og = album.cover?.sources[Math.min(1, album.cover.sources.length - 1)];
  return {
    title: `${album.state.title} · ChacaLikePhotography`,
    description: album.state.description ?? undefined,
    openGraph: og ? { images: [{ url: og.src, width: og.width, height: og.height }] } : undefined,
  };
}

export default async function AlbumPage({ params }: Props) {
  const album = await getPublishedAlbum((await params).slug);
  if (!album) notFound();
  if (album.locked) return <AlbumUnlock slug={album.slug} title={album.title} />;

  // Story albums are books: the cover page carries the title, so no separate header.
  if (album.state.layoutType === "STORY") return <LayoutRenderer album={album.state} photos={album.photos} />;

  return (
    <div className="space-y-10">
      {album.cover ? <AlbumHero album={album.state} cover={album.cover} /> : <AlbumHeader album={album.state} />}
      <AlbumSlideshowButton blocks={album.state.blocks} photos={album.photos} />
      <LayoutRenderer album={album.state} photos={album.photos} />
    </div>
  );
}
