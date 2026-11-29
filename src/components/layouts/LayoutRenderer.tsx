"use client";

import { useMemo } from "react";
import type { AlbumState, PhotoMap } from "@/lib/albums/types";
import { Gallery } from "@/components/gallery/Gallery";
import { blockCaptions, orderedPhotos, type PrintBox } from "./common";
import { CustomGridLayout } from "./CustomGridLayout";
import { FullBleedLayout } from "./FullBleedLayout";
import { MasonryLayout } from "./MasonryLayout";
import { SlideshowLayout } from "./SlideshowLayout";
import { StoryLayout } from "./StoryLayout";

type Props = {
  album: Pick<AlbumState, "layoutType" | "layoutOptions" | "blocks">;
  photos: PhotoMap;
  /** Set for PDF export. */
  print?: PrintBox;
};

/**
 * The single place that turns an album's blocks into a page. The public album page,
 * the editor preview and the PDF print route all render through this.
 */
export function LayoutRenderer({ album, photos, print }: Props) {
  const { layoutType, layoutOptions: options, blocks } = album;
  const props = { blocks, photos, options, print };
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const captions = useMemo(() => blockCaptions(blocks), [blocks]);

  if (!list.length && !blocks.some((b) => b.type === "TEXT" || b.type === "HEADING" || b.type === "MAP")) {
    return <p className="py-16 text-center text-neutral-500">This album is empty.</p>;
  }

  switch (layoutType) {
    case "JUSTIFIED":
      return (
        <Gallery
          sections={[{ key: "album", photos: list }]}
          rowHeight={print ? 180 : options.rowHeight ?? 260}
          gap={options.gap ?? 6}
          interactive={!print}
          captions={captions}
        />
      );
    case "MASONRY":
      return <MasonryLayout {...props} />;
    case "SLIDESHOW":
      return <SlideshowLayout {...props} />;
    case "FULL_BLEED":
      return <FullBleedLayout {...props} />;
    case "CUSTOM_GRID":
      return <CustomGridLayout {...props} />;
    case "STORY":
      return <StoryLayout {...props} />;
  }
}
