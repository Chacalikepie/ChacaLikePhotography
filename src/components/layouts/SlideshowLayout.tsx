"use client";

import { useMemo } from "react";
import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import Inline from "yet-another-react-lightbox/plugins/inline";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import "yet-another-react-lightbox/plugins/thumbnails.css";
import { toSlides } from "@/components/gallery/useLightbox";
import { blockCaptions, orderedPhotos, type LayoutProps } from "./common";
import { FullBleedLayout } from "./FullBleedLayout";

export function SlideshowLayout(props: LayoutProps) {
  const { blocks, photos, print } = props;
  const list = useMemo(() => orderedPhotos(blocks, photos), [blocks, photos]);
  const slides = useMemo(() => toSlides(list, blockCaptions(blocks)), [list, blocks]);

  // A slideshow can't be printed; one photo per page is the closest equivalent.
  if (print) return <FullBleedLayout {...props} />;
  if (!slides.length) return null;

  return (
    <div className="overflow-hidden rounded-lg bg-black">
      <Lightbox
        slides={slides}
        plugins={[Inline, Thumbnails, Captions, Fullscreen]}
        inline={{ style: { width: "100%", aspectRatio: "3 / 2", maxHeight: "85vh" } }}
        carousel={{ finite: slides.length < 3, padding: 0, spacing: 0, imageFit: "contain" }}
        thumbnails={{ border: 0, borderRadius: 4, padding: 0, gap: 8, width: 96, height: 64, vignette: true }}
        captions={{ descriptionTextAlign: "center" }}
        styles={{ container: { backgroundColor: "#000" }, thumbnailsContainer: { backgroundColor: "#000" } }}
      />
    </div>
  );
}
