import type { Metadata } from "next";
import { AlbumView, albumMetadata } from "./AlbumView";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
// Rendered on first visit rather than at build time.
export const revalidate = 3600;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return albumMetadata((await params).slug, { readCookie: false });
}

export default async function AlbumPage({ params }: Props) {
  return <AlbumView slug={(await params).slug} readCookie={false} />;
}
