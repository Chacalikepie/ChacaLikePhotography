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
          {/* Title over the bottom-left of the cover, with no fade over the photo. White text
              with a shadow behind the letters keeps it readable on any photo, in either theme
              (keep-palette stops light mode turning the text dark). */}
          <div
            className="keep-palette pointer-events-none absolute bottom-0 left-0 px-4 pb-4 text-white sm:px-5 sm:pb-5"
            style={{ textShadow: "0 1px 3px rgb(0 0 0 / 0.8), 0 0 14px rgb(0 0 0 / 0.55)" }}
          >
            <h3 className="font-serif text-2xl font-medium">{a.title}</h3>
            <p className="text-sm text-white/90">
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
