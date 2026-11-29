"use client";

import { useMemo } from "react";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { PhotoMasonry } from "@/components/gallery/PhotoMasonry";
import { blockCaptions, orderedPhotos, type LayoutProps } from "./common";

export function MasonryLayout({ blocks, photos, options, print }: LayoutProps) {
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const captions = useMemo(() => blockCaptions(blocks), [blocks]);
  const gap = options.gap ?? 8;

  // Print: two plain CSS columns that flow across pages.
  if (print) {
    return (
      <div style={{ columnCount: 2, columnGap: gap }}>
        {list.map((p) => (
          <div key={p.id} className="break-inside-avoid" style={{ marginBottom: gap }}>
            <PhotoImage photo={p} sizes="50vw" priority className="block h-auto w-full" />
          </div>
        ))}
      </div>
    );
  }

  return <PhotoMasonry photos={list} gap={gap} minColumnWidth={options.columnWidth ?? 320} captions={captions} />;
}
