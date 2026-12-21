import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LayoutRenderer } from "@/components/layouts/LayoutRenderer";
import { pageHeight } from "@/components/layouts/common";
import { AlbumHeader } from "@/components/layouts/AlbumHeader";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { photoIdsInOrder } from "@/lib/albums/blocks";
import { storyPart } from "@/lib/albums/book";
import { getAlbumForPrint } from "@/lib/albums/queries";
import type { PhotoMap } from "@/lib/albums/types";
import { db } from "@/lib/db";
import { exportOptionsSchema, printGeometry } from "@/lib/export/options";
import { verifyPrintToken } from "@/lib/export/token";
import { formatCamera, formatSettings, formatTakenDate } from "@/lib/photos/format";
import { presignGet } from "@/lib/s3";
import { PrintReady } from "./PrintReady";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false } };

// Chromium can't display TIFF, so those fall back to the 2400px variant.
const BROWSER_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/**
 * Page rendered by headless Chromium for PDF export. Requires a signed token for one export;
 * renders the album with the same LayoutRenderer as the website, sized to the paper.
 */
export default async function PrintAlbumPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ export?: string; token?: string }>;
}) {
  const { id } = await params;
  const { export: exportId, token } = await searchParams;
  if (!exportId || !verifyPrintToken(token, exportId)) notFound();

  const job = await db.albumExport.findUnique({ where: { id: exportId } });
  if (!job || job.albumId !== id) notFound();
  const options = exportOptionsSchema.parse(job.options);
  const album = await getAlbumForPrint(id);
  if (!album) notFound();

  const g = printGeometry(options);
  // Story books: only the cover, or only the interior, when the printer wants separate files.
  const isBook = album.state.layoutType === "STORY";
  if (isBook) album.state.blocks = storyPart(album.state, album.photos, options.part);
  const photos = await printSources(album.photos, options.quality);
  const cover = album.cover ? photos[album.cover.id] ?? album.cover : null;
  const ordered = photoIdsInOrder(album.state.blocks).map((pid) => photos[pid]).filter(Boolean);
  const box = { widthMm: g.content.widthMm, heightMm: g.content.heightMm };

  return (
    <div className="print-root keep-palette">
      <style>{`
        @page { size: ${g.page.widthMm}mm ${g.page.heightMm}mm; margin: ${g.pageMarginMm}mm; }
        html, body { margin: 0 !important; background: #fff !important; color: #111 !important; }
        /* A hair wider than the page so mm→px rounding never leaves a white sliver at the edge;
           the page edge clips the extra. */
        .print-root { width: ${box.widthMm + 0.5}mm; }
        .print-page { break-after: page; break-inside: avoid; overflow: hidden; }
        .print-flow { break-after: page; }
        .print-root > :last-child { break-after: auto; }
        .break-inside-avoid { break-inside: avoid; }
        img { max-width: 100%; }
        .leaflet-control-zoom { display: none; }
      `}</style>

      {options.cover && !isBook && (
        <section className="print-page flex flex-col" style={{ height: pageHeight(box) }}>
          {cover && <PhotoImage photo={cover} sizes="100vw" priority className="min-h-0 w-full flex-1 object-cover" />}
          <div className="py-[8mm]">
            <AlbumHeader album={album.state} />
          </div>
        </section>
      )}

      <div className="print-flow">
        {!options.cover && (album.state.layoutType === "JUSTIFIED" || album.state.layoutType === "MASONRY") && (
          <div className="mb-[8mm]"><AlbumHeader album={album.state} /></div>
        )}
        <LayoutRenderer album={album.state} photos={photos} print={box} />
      </div>

      {options.details && options.part !== "cover" && ordered.length > 0 && (
        <section className="break-before-page text-[8.5pt] leading-snug">
          <h2 className="mb-[4mm] font-serif text-[14pt] font-medium">Photo notes</h2>
          <ol className="columns-2 gap-[8mm]">
            {ordered.map((p, i) => (
              <li key={p.id} className="mb-[3mm] break-inside-avoid">
                <span className="font-semibold">{i + 1}. {p.title ?? formatTakenDate(p.takenAt)}</span>
                {p.caption && <span className="block">{p.caption}</span>}
                <span className="block text-neutral-600">
                  {[p.title ? formatTakenDate(p.takenAt) : null, formatCamera(p.exif), formatSettings(p.exif)].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <PrintReady />
    </div>
  );
}

/** One source per photo: the 2400px variant, or the full-resolution original for "print" quality. */
async function printSources(photos: PhotoMap, quality: "web" | "print"): Promise<PhotoMap> {
  const ids = Object.keys(photos);
  const originals =
    quality === "print"
      ? new Map(
          (await db.photo.findMany({ where: { id: { in: ids } }, select: { id: true, originalKey: true, mimeType: true } }))
            .filter((r) => BROWSER_IMAGE_TYPES.has(r.mimeType))
            .map((r) => [r.id, r.originalKey]),
        )
      : new Map<string, string>();

  const out: PhotoMap = {};
  for (const [id, p] of Object.entries(photos)) {
    const key = originals.get(id);
    out[id] = {
      ...p,
      sources: key ? [{ src: await presignGet(key, 1800), width: p.width, height: p.height }] : [p.sources.at(-1)!],
    };
  }
  return out;
}
