"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { PublicPhoto } from "@/lib/photos/types";
import { PhotoImage } from "./PhotoImage";
import { useLightbox } from "./useLightbox";

export type GallerySection = { key: string; label?: string; sublabel?: string; photos: PublicPhoto[] };

type Props = {
  sections: GallerySection[];
  rowHeight?: number; // target row height in px; rows stretch to fill the width
  gap?: number;
  /** false for print: no links, no lightbox, eager images. */
  interactive?: boolean;
  captions?: Record<string, string | undefined>;
};

/**
 * Justified rows (photos keep their aspect ratio and each row fills the width). Rows are
 * at most 140px tall on phones, so several photos share a row there too; on phones the
 * photos also get rounded corners and 8px gaps (Pinterest-style).
 * with one lightbox that spans every section, so arrow keys walk the whole page.
 */
export function Gallery({ sections, rowHeight = 240, gap = 6, interactive = true, captions }: Props) {
  const flat = useMemo(() => sections.flatMap((s) => s.photos), [sections]);
  const lightbox = useLightbox(flat, captions);

  return (
    <>
      {sections.map((section) => (
        <section key={section.key} className="mb-10 last:mb-0">
          {section.label && (
            <h2 className="mb-3 font-serif text-xl font-medium">
              {section.label}
              {section.sublabel && <span className="ml-2 text-sm font-normal text-neutral-500">{section.sublabel}</span>}
            </h2>
          )}
          <div
            className="flex flex-wrap gap-2 [--row-h:min(var(--row-h-wide),140px)] sm:gap-[var(--gap-wide)] sm:[--row-h:var(--row-h-wide)]"
            style={{ ["--gap-wide" as string]: `${gap}px`, ["--row-h-wide" as string]: `${rowHeight}px` }}
          >
            {section.photos.map((p) => {
              const ratio = p.width / p.height;
              const style = { flexGrow: ratio, flexBasis: `calc(${ratio} * var(--row-h))`, maxHeight: "calc(1.6 * var(--row-h))" };
              const inner = (
                <>
                  <div style={{ paddingBottom: `${100 / ratio}%` }} />
                  <PhotoImage
                    photo={p}
                    sizes={interactive ? `(max-width: 640px) ${Math.round(ratio * 140 * 1.6)}px, ${Math.round(ratio * rowHeight * 1.4)}px` : "50vw"}
                    priority={!interactive}
                    className="absolute inset-0 h-full w-full object-cover transition duration-300 hover:scale-[1.02]"
                  />
                </>
              );
              return interactive ? (
                <Link
                  key={p.id}
                  href={`/photo/${p.id}`}
                  onClick={lightbox.onLinkClick(p.id)}
                  className="relative block overflow-hidden rounded-xl bg-neutral-900 sm:rounded-none"
                  style={style}
                >
                  {inner}
                </Link>
              ) : (
                <div key={p.id} className="relative overflow-hidden break-inside-avoid" style={style}>{inner}</div>
              );
            })}
            {/* Filler so the last row doesn't stretch a lone photo across the page. */}
            <div aria-hidden style={{ flexGrow: 10, flexBasis: 0 }} />
          </div>
        </section>
      ))}
      {interactive && lightbox.element}
    </>
  );
}
