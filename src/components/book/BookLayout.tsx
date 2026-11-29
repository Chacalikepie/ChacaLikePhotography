"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { bookPages, pagePhotoIds } from "@/lib/albums/book";
import type { AlbumBlock, PhotoMap } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { useLightbox } from "@/components/gallery/useLightbox";
import { pageHeight, type PrintBox } from "@/components/layouts/common";
import { BookPage, type BookAlbum, type Paper } from "./BookPage";

type Props = {
  blocks: AlbumBlock[];
  photos: PhotoMap;
  album: BookAlbum & { coverPhotoId?: string | null };
  paper: Paper;
  print?: PrintBox;
  /** Inside the editor preview: stacked pages, no page snapping or page counter. */
  embedded?: boolean;
};

/**
 * Story albums as a book. On the web each page is a 3:2 sheet filling the screen, and
 * scrolling moves exactly one page (CSS scroll snap). In print each page is one PDF page.
 */
export function BookLayout({ blocks, photos, album, paper, print, embedded }: Props) {
  const takenAt = useMemo(() => Object.fromEntries(Object.values(photos).map((p) => [p.id, p.takenAt])), [photos]);
  const pages = useMemo(() => bookPages(blocks, takenAt, album.coverPhotoId ?? null), [blocks, takenAt, album.coverPhotoId]);
  const bookPhotos = useMemo(
    () => [...new Set(pages.flatMap(pagePhotoIds))].map((id) => photos[id]).filter((p): p is PublicPhoto => !!p),
    [pages, photos],
  );
  const lightbox = useLightbox(bookPhotos);

  if (print) {
    return (
      <>
        {pages.map((page) => (
          <section key={page.id} className="print-page" style={{ height: pageHeight(print) }}>
            <BookPage page={page} photos={photos} album={album} paper={paper} mode="print" />
          </section>
        ))}
      </>
    );
  }

  if (embedded) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        {pages.map((page, i) => (
          <div key={page.id}>
            <div className="aspect-[3/2] overflow-hidden rounded shadow-xl">
              <BookPage page={page} photos={photos} album={album} paper={paper} mode="web" onOpen={lightbox.open} />
            </div>
            <p className="mt-1 text-center text-xs text-neutral-500">{i + 1}</p>
          </div>
        ))}
        {lightbox.element}
      </div>
    );
  }

  return <SnappingBook pages={pages} photos={photos} album={album} paper={paper} onOpen={lightbox.open} lightbox={lightbox.element} />;
}

function SnappingBook({
  pages, photos, album, paper, onOpen, lightbox,
}: {
  pages: AlbumBlock[];
  photos: PhotoMap;
  album: BookAlbum;
  paper: Paper;
  onOpen: (id: string) => void;
  lightbox: React.ReactNode;
}) {
  const [current, setCurrent] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  // Page-at-a-time scrolling for the whole document while the book is on screen.
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector("header");
    const setHeader = () => root.style.setProperty("--book-header", `${header?.getBoundingClientRect().height ?? 0}px`);
    setHeader();
    const prev = { snap: root.style.scrollSnapType, pad: root.style.scrollPaddingTop };
    root.style.scrollSnapType = "y mandatory";
    root.style.scrollPaddingTop = "var(--book-header)";
    window.addEventListener("resize", setHeader);
    return () => {
      root.style.scrollSnapType = prev.snap;
      root.style.scrollPaddingTop = prev.pad;
      window.removeEventListener("resize", setHeader);
    };
  }, []);

  // Track which page is showing, for the page counter.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(Number((e.target as HTMLElement).dataset.index))),
      { threshold: 0.6 },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [pages.length]);

  const go = (i: number) => refs.current[Math.max(0, Math.min(pages.length - 1, i))]?.scrollIntoView({ behavior: "smooth" });

  return (
    <div className="-mx-4 sm:-mx-6">
      {pages.map((page, i) => (
        <section
          key={page.id}
          ref={(el) => { refs.current[i] = el; }}
          data-index={i}
          aria-label={`Page ${i + 1} of ${pages.length}`}
          className="flex snap-start items-center justify-center px-3 py-3 [scroll-snap-stop:always] sm:px-6 sm:py-6"
          style={{ height: "calc(100svh - var(--book-header, 0px))" }}
        >
          <div
            className="h-full w-full overflow-hidden rounded-sm shadow-2xl shadow-black/60 ring-1 ring-neutral-800 sm:aspect-[3/2] sm:h-auto"
            style={{ maxWidth: "calc((100svh - var(--book-header, 0px) - 3rem) * 1.5)" }}
          >
            <BookPage page={page} photos={photos} album={album} paper={paper} mode="web" onOpen={onOpen} />
          </div>
        </section>
      ))}

      <nav
        aria-label="Pages"
        className="fixed bottom-4 right-4 z-30 flex items-center gap-1 rounded-full border border-neutral-800 bg-neutral-950/85 px-2 py-1 text-sm text-neutral-300 backdrop-blur"
      >
        <button onClick={() => go(current - 1)} disabled={current === 0} className="px-2 disabled:opacity-30" aria-label="Previous page">↑</button>
        <span className="tabular-nums">{current + 1} / {pages.length}</span>
        <button onClick={() => go(current + 1)} disabled={current === pages.length - 1} className="px-2 disabled:opacity-30" aria-label="Next page">↓</button>
      </nav>
      {lightbox}
    </div>
  );
}
