"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { useLightbox } from "@/components/gallery/useLightbox";
import { blockCaptions, orderedPhotos, type LayoutProps } from "./common";

export function MasonryLayout({ blocks, photos, options, print }: LayoutProps) {
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const captions = useMemo(() => blockCaptions(blocks), [blocks]);
  const lightbox = useLightbox(list, captions);
  const gap = options.gap ?? 8;
  const columnWidth = options.columnWidth ?? 320;

  return (
    <>
      <div style={{ columnWidth: print ? undefined : columnWidth, columnCount: print ? 2 : undefined, columnGap: gap }}>
        {list.map((p) => {
          const img = (
            <PhotoImage
              photo={p}
              sizes={print ? "50vw" : `(max-width: 640px) 100vw, ${columnWidth * 1.5}px`}
              priority={!!print}
              className="block h-auto w-full"
            />
          );
          return (
            <div key={p.id} className="break-inside-avoid" style={{ marginBottom: gap }}>
              {print ? img : (
                <Link href={`/photo/${p.id}`} onClick={lightbox.onLinkClick(p.id)} className="block overflow-hidden bg-neutral-900">
                  {img}
                </Link>
              )}
            </div>
          );
        })}
      </div>
      {!print && lightbox.element}
    </>
  );
}
