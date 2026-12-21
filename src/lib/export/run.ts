import { isPage, storyPart } from "@/lib/albums/book";
import { getAlbumForPrint } from "@/lib/albums/queries";
import { db } from "@/lib/db";
import { createQueue } from "@/lib/jobs";
import { putObject } from "@/lib/s3";
import { exportOptionsSchema, printGeometry } from "./options";
import { finishPdf, renderUrlToPdf } from "./pdf";
import { createPrintToken } from "./token";

/** Where the headless browser can reach this same server. */
function appUrl() {
  return (process.env.APP_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}`).replace(/\/$/, "");
}

export async function runAlbumExport(exportId: string) {
  const job = await db.albumExport.findUnique({ where: { id: exportId }, include: { album: { select: { slug: true, title: true } } } });
  if (!job || job.status === "DONE") return;
  await db.albumExport.update({ where: { id: exportId }, data: { status: "RUNNING", error: null } });

  try {
    const options = exportOptionsSchema.parse(job.options);
    await checkBookPart(job.albumId, options.part);
    const url = `${appUrl()}/print/albums/${job.albumId}?export=${exportId}&token=${encodeURIComponent(createPrintToken(exportId))}`;
    const raw = await renderUrlToPdf(url);
    const pdf = await finishPdf(raw, printGeometry(options), { cropMarks: options.cropMarks, title: job.album.title });

    const key = `exports/${job.albumId}/${exportId}.pdf`;
    await putObject(key, pdf, "application/pdf");
    await db.albumExport.update({ where: { id: exportId }, data: { status: "DONE", key } });
  } catch (err) {
    console.error(`[export] ${exportId} failed`, err);
    const message = err instanceof Error ? err.message : "Unknown error";
    await db.albumExport.update({
      where: { id: exportId },
      data: {
        status: "FAILED",
        error: /Executable doesn't exist|browserType\.launch/.test(message)
          ? "Chromium isn't installed. Run: pnpm exec playwright install chromium"
          : message.slice(0, 500),
      },
    });
  }
}

/** A cover-only or interior-only export needs a book that has that part. */
async function checkBookPart(albumId: string, part: "all" | "cover" | "interior") {
  if (part === "all") return;
  const album = await getAlbumForPrint(albumId);
  if (!album || album.state.layoutType !== "STORY") return;
  if (!storyPart(album.state, album.photos, part).some(isPage)) {
    throw new Error(part === "cover" ? "This book has no Cover page. Add one in the Story editor." : "This book has no pages besides the cover.");
  }
}

// One export at a time: each one runs a full browser.
const queue = createQueue("export", 1, runAlbumExport);

export function enqueueAlbumExport(exportId: string) {
  queue.enqueue(exportId);
}

export async function resumePendingExports() {
  const pending = await db.albumExport.findMany({ where: { status: { in: ["PENDING", "RUNNING"] } }, select: { id: true } });
  pending.forEach((p) => enqueueAlbumExport(p.id));
}
