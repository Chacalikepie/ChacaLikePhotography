"use client";

import Link from "next/link";
import type { AlbumCard } from "@/lib/albums/queries";
import { formatDateRange } from "@/lib/photos/format";
import { Masonry } from "./Masonry";
import { PhotoImage } from "./PhotoImage";

const key = (a: AlbumCard) => a.id;
const ratio = (a: AlbumCard) => (a.cover ? a.cover.width / a.cover.height : 4 / 3);

/** Album covers at their own shapes, in masonry columns, with the title over the bottom-left of the cover. */
export function AlbumMasonry({ albums }: { albums: AlbumCard[] }) {
  return (
    <Masonry
      items={albums}
      getKey={key}
      getRatio={ratio}
      minColumnWidth={320}
      maxColumns={3}
      gap={20}
      render={(a) => (
        <Link href={`/albums/${a.slug}`} className="group relative block overflow-hidden rounded-lg bg-neutral-900">
          {a.cover ? (
            <PhotoImage
              photo={a.cover}
              sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
              className="block h-auto w-full transition duration-700 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="aspect-[4/3]" />
          )}
          {/* Title over the bottom-left of the cover, on a soft shadow so it reads on any photo. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-4 pb-4 pt-16 text-white sm:px-5 sm:pb-5">
            <h3 className="text-xl font-semibold drop-shadow">{a.title}</h3>
            <p className="text-sm text-white/80">
              {[a.location, formatDateRange(a.startDate, a.endDate), `${a.photoCount} photo${a.photoCount === 1 ? "" : "s"}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </Link>
      )}
    />
  );
}
