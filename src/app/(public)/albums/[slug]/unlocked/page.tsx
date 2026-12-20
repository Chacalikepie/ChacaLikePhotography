import type { Metadata } from "next";
import { AlbumView, albumMetadata } from "../AlbumView";

// Not cached: it reads the visitor's access cookie. The middleware sends visitors here
// (keeping the /albums/[slug] address) once they've entered a private album's password.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return albumMetadata((await params).slug, { readCookie: true });
}

export default async function UnlockedAlbumPage({ params }: Props) {
  return <AlbumView slug={(await params).slug} readCookie />;
}
