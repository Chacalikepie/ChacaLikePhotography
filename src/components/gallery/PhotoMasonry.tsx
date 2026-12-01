"use client";

import Link from "next/link";
import type { PublicPhoto } from "@/lib/photos/types";
import { Masonry } from "./Masonry";
import { PhotoImage } from "./PhotoImage";
import { useLightbox } from "./useLightbox";

const ratio = (p: PublicPhoto) => p.width / p.height;
const key = (p: PublicPhoto) => p.id;

/** Photos in masonry columns; clicking opens the lightbox (ctrl/cmd-click opens the photo page). */
export function PhotoMasonry({
  photos, gap = 8, minColumnWidth = 300, captions,
}: {
  photos: PublicPhoto[];
  gap?: number;
  minColumnWidth?: number;
  captions?: Record<string, string | undefined>;
}) {
  const lightbox = useLightbox(photos, captions);
  return (
    <>
      <Masonry
        items={photos}
        getKey={key}
        getRatio={ratio}
        gap={gap}
        minColumnWidth={minColumnWidth}
        minColumns={2}
        render={(p) => (
          <Link href={`/photo/${p.id}`} onClick={lightbox.onLinkClick(p.id)} className="group block overflow-hidden rounded-2xl bg-neutral-900 sm:rounded-none">
            <PhotoImage
              photo={p}
              sizes={`(max-width: 640px) 50vw, ${Math.round(minColumnWidth * 1.6)}px`}
              className="block h-auto w-full transition duration-500 group-hover:scale-[1.02]"
            />
          </Link>
        )}
      />
      {lightbox.element}
    </>
  );
}
