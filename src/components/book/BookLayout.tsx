"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { bookPages, pagePhotoIds } from "@/lib/albums/book";
import type { AlbumBlock, PhotoMap } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { useLightbox } from "@/components/gallery/useLightbox";
import { pageHeight, type PrintBox } from "@/components/layouts/common";
import { BookPage, type BookAlbum, type Paper } from "./BookPage";
import { PAGE_PREVIEW_STYLE } from "./previewSize";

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
 * Story albums as a book. On the web each page fills the whole window (taking the window's
 * shape rather than 3:2), and scrolling moves exactly one page (CSS scroll snap); the site
 * header slides away while you're in the book. In print each page is one 3:2 PDF page.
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
      <div className="mx-auto flex flex-col gap-6" style={PAGE_PREVIEW_STYLE}>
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

  // Page-at-a-time scrolling for the whole document while the book is on screen, pages as
  // wide as the window (not the page column), and the site header hidden while you're
  // in the book. It comes back above the first page, past the last, or with the mouse at the top.
  useEffect(() => {
    const root = document.documentElement;
    const prevSnap = root.style.scrollSnapType;
    root.style.scrollSnapType = "y mandatory";
    // The window's width without its scrollbar (100vw includes it and would overflow).
    const setWidth = () => root.style.setProperty("--book-vw", `${root.clientWidth}px`);
    let frame = 0;
    const update = () => {
      frame = 0;
      const first = refs.current[0];
      const last = refs.current[pages.length - 1];
      if (!first || !last) return;
      const inBook = first.getBoundingClientRect().top <= 1 && last.getBoundingClientRect().bottom >= window.innerHeight - 1;
      root.toggleAttribute("data-book-immersive", inBook);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onResize = () => { setWidth(); onScroll(); };
    const onPointer = (e: PointerEvent) => root.toggleAttribute("data-book-peek", e.pointerType === "mouse" && e.clientY < 80);
    setWidth();
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      root.style.scrollSnapType = prevSnap;
      root.removeAttribute("data-book-immersive");
      root.removeAttribute("data-book-peek");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
    };
  }, [pages.length]);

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
    <div style={{ width: "var(--book-vw, 100vw)", marginLeft: "calc(50% - var(--book-vw, 100vw) / 2)" }}>
      {/* A snap stop at the very top of the document, so you can scroll back up to the site header. */}
      <div aria-hidden className="pointer-events-none absolute left-0 top-0 h-px w-px snap-start" />
      {/* Pages are lvh (the height with the mobile address bar hidden), never dvh: dvh changes
          whenever the bar shows or hides, every page above moves with it, and mandatory snap
          jumps to a different page. svh would leave a gap at the bottom once the bar hides. */}
      {pages.map((page, i) => (
        <section
          key={page.id}
          ref={(el) => { refs.current[i] = el; }}
          data-index={i}
          aria-label={`Page ${i + 1} of ${pages.length}`}
          className="h-lvh w-full snap-start overflow-hidden [scroll-snap-stop:always]"
        >
          <BookPage page={page} photos={photos} album={album} paper={paper} mode="web" onOpen={onOpen} />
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
