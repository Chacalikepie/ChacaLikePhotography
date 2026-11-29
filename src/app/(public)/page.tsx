import Link from "next/link";
import { Gallery } from "@/components/gallery/Gallery";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { getPublicPhotos } from "@/lib/photos/public";

export const dynamic = "force-dynamic";

// Featured albums and favourites join this page in phase 4.
export default async function Home() {
  const photos = await getPublicPhotos({ take: 25 });
  const [hero, ...recent] = photos;

  if (!hero) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-4xl font-semibold tracking-tight">ChacaLikesPhotography</h1>
        <p className="mt-3 text-neutral-400">Photos coming soon.</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <Link href={`/photo/${hero.id}`} className="relative block overflow-hidden rounded-xl bg-neutral-900">
        <PhotoImage
          photo={hero}
          sizes="(max-width: 1280px) 100vw, 1280px"
          priority
          className="max-h-[75vh] w-full object-cover"
        />
      </Link>

      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">Recent</h2>
        <Link href="/timeline" className="text-sm text-neutral-400 hover:text-white">See all by date →</Link>
      </div>
      <Gallery sections={[{ key: "recent", photos: recent }]} />
    </div>
  );
}
