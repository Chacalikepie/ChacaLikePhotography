"use client";

import Link from "next/link";
import { useMemo } from "react";
import { DEFAULT_GRID_COLUMNS, GRID_BLOCK_TYPES, ensureGridPlacement, paginateGrid } from "@/lib/albums/blocks";
import type { AlbumBlock, PhotoMap } from "@/lib/albums/types";
import { gridRowsPerPage } from "@/lib/print/pages";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { useLightbox } from "@/components/gallery/useLightbox";
import { blockCaptions, pageHeight, type LayoutProps } from "./common";
import { TextContent } from "./TextContent";

/**
 * Square-celled grid where each block has an x/y/w/h position set in the editor.
 * On phones it collapses to one column in reading order (top-to-bottom, left-to-right).
 */
export function CustomGridLayout({ blocks, photos, options, print }: LayoutProps) {
  const cols = options.gridColumns ?? DEFAULT_GRID_COLUMNS;
  const gap = options.gap ?? 8;
  const placed = useMemo(
    () =>
      ensureGridPlacement(blocks, cols).filter(
        (b) => GRID_BLOCK_TYPES.includes(b.type) && (b.type !== "PHOTO" || (b.photoId && photos[b.photoId])),
      ),
    [blocks, cols, photos],
  );
  const reading = useMemo(
    () => [...placed].sort((a, b) => a.gridY! - b.gridY! || a.gridX! - b.gridX!),
    [placed],
  );
  const lightboxPhotos = useMemo(
    () => reading.filter((b) => b.type === "PHOTO").map((b) => photos[b.photoId!]),
    [reading, photos],
  );
  const lightbox = useLightbox(lightboxPhotos, useMemo(() => blockCaptions(blocks), [blocks]));

  if (print) {
    const rows = gridRowsPerPage(print, cols, gap);
    return (
      <>
        {paginateGrid(placed, rows).map((page, i) => (
          <section key={i} className="print-page" style={{ height: pageHeight(print) }}>
            <Grid blocks={page} photos={photos} cols={cols} gap={gap} print />
          </section>
        ))}
      </>
    );
  }

  return (
    <>
      {/* Desktop/tablet: the arranged grid. */}
      <div className="hidden sm:block">
        <Grid blocks={placed} photos={photos} cols={cols} gap={gap} onOpen={lightbox.onLinkClick} />
      </div>
      {/* Phones: one column, natural aspect ratios. */}
      <div className="flex flex-col sm:hidden" style={{ gap }}>
        {reading.map((b) =>
          b.type === "PHOTO" ? (
            <Link key={b.id} href={`/photo/${b.photoId}`} onClick={lightbox.onLinkClick(b.photoId!)}>
              <PhotoImage photo={photos[b.photoId!]} sizes="100vw" className="block h-auto w-full" />
            </Link>
          ) : (
            <TextContent key={b.id} block={b} />
          ),
        )}
      </div>
      {lightbox.element}
    </>
  );
}

function Grid({
  blocks, photos, cols, gap, print, onOpen,
}: {
  blocks: AlbumBlock[];
  photos: PhotoMap;
  cols: number;
  gap: number;
  print?: boolean;
  onOpen?: (id: string) => (e: React.MouseEvent) => void;
}) {
  return (
    // Square cells: each row is as tall as one column is wide (container query units).
    <div className="[container-type:inline-size]">
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridAutoRows: `calc((100cqw - ${(cols - 1) * gap}px) / ${cols})`,
          gap,
        }}
      >
        {blocks.map((b) => {
          const area = {
            gridColumn: `${b.gridX! + 1} / span ${b.gridW}`,
            gridRow: `${b.gridY! + 1} / span ${b.gridH}`,
          };
          if (b.type !== "PHOTO") {
            return (
              <div key={b.id} style={area} className="flex min-h-0 flex-col justify-center overflow-hidden">
                <TextContent block={b} />
              </div>
            );
          }
          const photo = photos[b.photoId!];
          const img = (
            <PhotoImage
              photo={photo}
              sizes={print ? "50vw" : `${Math.round((b.gridW! / cols) * 100)}vw`}
              priority={print}
              className="h-full w-full object-cover"
            />
          );
          return print || !onOpen ? (
            <div key={b.id} style={area} className="overflow-hidden">{img}</div>
          ) : (
            <Link key={b.id} href={`/photo/${photo.id}`} onClick={onOpen(photo.id)} style={area} className="overflow-hidden bg-neutral-900">
              {img}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
