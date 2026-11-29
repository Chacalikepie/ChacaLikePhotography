"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { AlbumBlock, PhotoMap } from "@/lib/albums/types";
import { formatTakenDate } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { useLightbox } from "@/components/gallery/useLightbox";
import { blockCaptions, orderedPhotos, type LayoutProps } from "./common";
import { MapView } from "./MapView";
import { TextContent } from "./TextContent";

const WIDTH = { normal: "max-w-3xl", wide: "max-w-5xl", full: "max-w-none" } as const;

/** A trip told top to bottom: headings, text, photos, photo pairs, maps and day markers. */
export function StoryLayout({ blocks, photos, print }: LayoutProps) {
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const lightbox = useLightbox(list, useMemo(() => blockCaptions(blocks), [blocks]));
  const open = print ? undefined : lightbox.onLinkClick;

  // A photo may take at most ~80% of a printed page, leaving room for a heading or caption.
  const maxPhotoHeight = print ? `${(print.heightMm * 0.8).toFixed(1)}mm` : undefined;

  return (
    <article className="flex flex-col gap-10 print:gap-[8mm]">
      {keepWithNext(blocks).map((group) => (
        // Each group is unbreakable in print, so a heading or day marker is never left
        // alone at the bottom of a page.
        <div key={group[0].id} className="flex flex-col gap-10 break-inside-avoid print:gap-[5mm]">
          {group.map((b) => (
            <StoryBlock key={b.id} block={b} photos={photos} print={!!print} maxPhotoHeight={maxPhotoHeight} onOpen={open} />
          ))}
        </div>
      ))}
      {!print && lightbox.element}
    </article>
  );
}

/** Group headings and day markers with the block after them. */
export function keepWithNext(blocks: AlbumBlock[]): AlbumBlock[][] {
  const groups: AlbumBlock[][] = [];
  let pending: AlbumBlock[] = [];
  for (const b of blocks) {
    pending.push(b);
    if (b.type !== "HEADING" && b.type !== "DATE_MARKER") {
      groups.push(pending);
      pending = [];
    }
  }
  if (pending.length) groups.push(pending);
  return groups;
}

function StoryBlock({
  block: b, photos, print, maxPhotoHeight, onOpen,
}: {
  block: AlbumBlock;
  photos: PhotoMap;
  print: boolean;
  maxPhotoHeight?: string;
  onOpen?: (id: string) => (e: React.MouseEvent) => void;
}) {
  switch (b.type) {
    case "HEADING":
    case "TEXT":
      return <TextContent block={b} className="mx-auto max-w-3xl" />;

    case "DIVIDER":
      return <div className="mx-auto w-24 border-t border-neutral-700 print:border-neutral-400" />;

    case "DATE_MARKER":
      return (
        <div className="mx-auto flex max-w-3xl items-baseline gap-3 border-b border-neutral-800 pb-2 print:border-neutral-300">
          {b.data.label && <span className="text-sm font-semibold uppercase tracking-widest">{b.data.label}</span>}
          {b.data.date && (
            <span className="text-sm text-neutral-500">{formatTakenDate(`${b.data.date}T00:00:00.000Z`)}</span>
          )}
        </div>
      );

    case "PHOTO": {
      const photo = b.photoId ? photos[b.photoId] : undefined;
      if (!photo) return null;
      const size = b.data.size ?? "wide";
      const full = size === "full" && !print;
      return (
        <figure className={full ? "relative left-1/2 w-screen max-w-[100vw] -translate-x-1/2" : `mx-auto w-full ${WIDTH[size]}`}>
          <PhotoLink photo={photo} onOpen={onOpen}>
            <PhotoImage
              photo={photo}
              sizes={full ? "100vw" : size === "wide" ? "(max-width: 1024px) 100vw, 1024px" : "(max-width: 768px) 100vw, 768px"}
              priority={print}
              className={print ? "mx-auto block h-auto w-auto max-w-full object-contain" : "block h-auto w-full"}
              style={print ? { maxHeight: maxPhotoHeight } : undefined}
            />
          </PhotoLink>
          <Caption text={b.data.caption ?? photo.caption} />
        </figure>
      );
    }

    case "PHOTO_GROUP": {
      const group = (b.data.photoIds ?? []).map((id) => photos[id]).filter((p): p is PublicPhoto => !!p);
      if (!group.length) return null;
      return (
        <figure className="mx-auto w-full max-w-5xl">
          {/* One justified row: widths follow each photo's aspect ratio so heights match. */}
          <div className="flex gap-2">
            {group.map((p) => {
              const ratio = p.width / p.height;
              return (
                <div key={p.id} style={{ flex: `${ratio} 1 0%` }}>
                  <PhotoLink photo={p} onOpen={onOpen}>
                    <PhotoImage photo={p} sizes={`${Math.round(100 / group.length)}vw`} priority={print} className="block h-auto w-full" />
                  </PhotoLink>
                </div>
              );
            })}
          </div>
          <Caption text={b.data.caption} />
        </figure>
      );
    }

    case "MAP": {
      if (b.data.lat == null || b.data.lng == null) return null;
      return (
        <figure className="mx-auto w-full max-w-5xl">
          <div className={`overflow-hidden rounded-lg ${print ? "h-[90mm]" : "h-[420px]"}`}>
            <MapView lat={b.data.lat} lng={b.data.lng} zoom={b.data.zoom ?? 6} markers={b.data.markers ?? []} interactive={!print} />
          </div>
          <Caption text={b.data.caption} />
        </figure>
      );
    }
  }
}

function PhotoLink({
  photo, onOpen, children,
}: {
  photo: PublicPhoto;
  onOpen?: (id: string) => (e: React.MouseEvent) => void;
  children: React.ReactNode;
}) {
  if (!onOpen) return <>{children}</>;
  return (
    <Link href={`/photo/${photo.id}`} onClick={onOpen(photo.id)} className="block bg-neutral-900">
      {children}
    </Link>
  );
}

function Caption({ text }: { text?: string | null }) {
  return text ? <figcaption className="mt-2 text-center text-sm text-neutral-400 print:text-neutral-600">{text}</figcaption> : null;
}
