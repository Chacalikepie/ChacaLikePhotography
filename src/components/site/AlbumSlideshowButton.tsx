"use client";

import { useMemo } from "react";
import { blockCaptions, orderedPhotos } from "@/components/layouts/common";
import { useLightbox } from "@/components/gallery/useLightbox";
import type { AlbumBlock, PhotoMap } from "@/lib/albums/types";

/**
 * "Play slideshow" on the public album page: opens the album's photos in the viewer,
 * in album order with album captions, and auto-advances. Space pauses/resumes;
 * full screen is the toolbar toggle.
 */
export function AlbumSlideshowButton({ blocks, photos }: { blocks: AlbumBlock[]; photos: PhotoMap }) {
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const captions = useMemo(() => blockCaptions(blocks), [blocks]);
  const lightbox = useLightbox(list, captions);

  if (list.length < 2) return null;

  return (
    <div className="-mt-4 mb-5! flex justify-start">
      <button
        type="button"
        onClick={lightbox.play}
        className="inline-flex items-center gap-1.5 text-xs text-neutral-500 transition-colors hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-3 w-3 fill-current">
          <path d="M8 5v14l11-7z" />
        </svg>
        Play slideshow
      </button>
      {lightbox.element}
    </div>
  );
}
