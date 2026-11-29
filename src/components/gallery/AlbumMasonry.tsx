"use client";

import Link from "next/link";
import type { AlbumCard } from "@/lib/albums/queries";
import { formatDateRange } from "@/lib/photos/format";
import { Masonry } from "./Masonry";
import { PhotoImage } from "./PhotoImage";

const key = (a: AlbumCard) => a.id;
const ratio = (a: AlbumCard) => (a.cover ? a.cover.width / a.cover.height : 4 / 3);

/** Album covers at their own shapes, in masonry columns, with the title underneath. */
export function AlbumMasonry({ albums }: { albums: AlbumCard[] }) {
  return (
    <Masonry
      items={albums}
      getKey={key}
      getRatio={ratio}
      extraHeight={64}
      minColumnWidth={320}
      maxColumns={3}
      gap={20}
      render={(a) => (
        <Link href={`/albums/${a.slug}`} className="group block">
          <div className="overflow-hidden rounded-lg bg-neutral-900">
            {a.cover ? (
              <PhotoImage
                photo={a.cover}
                sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
                className="block h-auto w-full transition duration-700 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="aspect-[4/3]" />
            )}
          </div>
          <div className="mt-3">
            <h3 className="text-lg font-medium">{a.title}</h3>
            <p className="text-sm text-neutral-500">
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
