"use client";

import Link from "next/link";
import type { AlbumCard } from "@/lib/albums/queries";
import { formatDateRange } from "@/lib/photos/format";
import { Masonry } from "./Masonry";
import { LockIcon } from "@/components/site/AlbumUnlock";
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
      minColumns={2}
      maxColumns={3}
      gap={20}
      render={(a) => (
        <Link href={`/albums/${a.slug}`} className="group relative block overflow-hidden rounded-2xl bg-neutral-900 sm:rounded-lg">
          {a.cover ? (
            <PhotoImage
              photo={a.cover}
              sizes="(max-width: 1100px) 50vw, 33vw"
              className="block h-auto w-full transition duration-700 group-hover:scale-[1.03]"
            />
          ) : (
            // Locked albums (and ones with no photos yet) get a plain tile.
            // keep-palette: stays dark in light mode, so the white title reads on it.
            <div className="keep-palette flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-neutral-700 to-neutral-900">
              {a.locked && <LockIcon className="h-10 w-10 text-neutral-500 transition-colors group-hover:text-neutral-300" />}
            </div>
          )}
          {/* Title over the bottom-left of the cover, with no fade over the photo. White text
              with a shadow behind the letters keeps it readable on any photo, in either theme
              (keep-palette stops light mode turning the text dark). */}
          <div
            className="keep-palette pointer-events-none absolute bottom-0 left-0 px-2.5 pb-2.5 text-white sm:px-5 sm:pb-5"
            style={{ textShadow: "0 1px 3px rgb(0 0 0 / 0.8), 0 0 14px rgb(0 0 0 / 0.55)" }}
          >
            <h3 className="font-serif text-base font-medium leading-tight sm:text-2xl">
              {a.title}
              {a.locked && <span className="sr-only"> (password protected)</span>}
            </h3>
            <p className="text-[11px] text-white/90 sm:text-sm">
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
