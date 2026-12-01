/**
 * Import a folder of photo folders: every subfolder becomes an album holding its photos.
 *
 *   npm run live:import -- "E:\Pictures\2026\Birds" --skip "Favorite Raws" --publish
 *
 * Runs against whatever .env.live points at (the live site), using the app's own upload and
 * processing code: originals go to the private store, resized photos to the public one, EXIF
 * dates and camera details are read as usual. Album titles come from folder names
 * ("BurkeLake-Feb28" → "Burke Lake, Feb 28"), with the date range taken from the photos.
 *
 * Safe to re-run: files already in the library (same content) aren't uploaded again, and
 * photos already in an album aren't added twice.
 */
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { addPhotoBlocks, slugify } from "@/lib/albums/blocks";
import { toAlbumBlock } from "@/lib/albums/queries";
import { folderTitle } from "@/lib/albums/folderTitle";
import { db } from "@/lib/db";
import { resolveTakenAt, toWallClock } from "@/lib/images/exif";
import { processPhoto } from "@/lib/images/process";
import { putObject } from "@/lib/s3";
import { ACCEPTED_TYPES } from "@/lib/uploads";

const MIME: Record<string, keyof typeof ACCEPTED_TYPES> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".tif": "image/tiff", ".tiff": "image/tiff", ".avif": "image/avif",
};

function parseArgs(argv: string[]) {
  const skip = new Set<string>();
  let root = "", publish = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--skip") skip.add(argv[++i]);
    else if (argv[i] === "--publish") publish = true;
    else root = argv[i];
  }
  if (!root || !fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('Usage: npm run live:import -- "<folder>" [--skip "<subfolder>"] [--publish]');
  }
  return { root, skip, publish };
}

/** Upload one file (unless the same content is already in the library); returns its photo id. */
async function importFile(file: string): Promise<{ id: string; isNew: boolean }> {
  const buf = fs.readFileSync(file);
  const hash = createHash("sha256").update(buf).digest("hex");
  const existing = await db.photo.findUnique({ where: { hash }, select: { id: true } });
  if (existing) return { id: existing.id, isNew: false };

  const mime = MIME[path.extname(file).toLowerCase()];
  const key = `originals/${randomUUID()}.${ACCEPTED_TYPES[mime]}`;
  await putObject(key, buf, mime, "private");
  // Provisional date (file date, as the browser upload does) until EXIF is read.
  const mtime = fs.statSync(file).mtimeMs;
  const tz = new Date(mtime).getTimezoneOffset();
  const taken = resolveTakenAt({ exif: null, fileLastModified: toWallClock(mtime, tz), uploadedAt: toWallClock(Date.now(), tz) });
  const photo = await db.photo.create({
    data: { hash, originalKey: key, originalFilename: path.basename(file), mimeType: mime, ...taken },
    select: { id: true },
  });
  return { id: photo.id, isNew: true };
}

async function uniqueSlug(base: string): Promise<string> {
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await db.album.findFirst({ where: { slug }, select: { id: true } }))) return slug;
  }
}

const day = (d: Date) => new Date(`${d.toISOString().slice(0, 10)}T00:00:00.000Z`);

/** Find or create the folder's album, add its photos (oldest first), set its dates. */
async function fillAlbum(folder: string, photoIds: string[], publish: boolean) {
  const { title, location } = folderTitle(folder);
  let album = await db.album.findFirst({ where: { title }, include: { blocks: { orderBy: { order: "asc" } } } });
  if (!album) {
    const max = await db.album.aggregate({ _max: { order: true } });
    album = await db.album.create({
      data: { title, slug: await uniqueSlug(slugify(title)), location, order: (max._max.order ?? 0) + 1 },
      include: { blocks: { orderBy: { order: "asc" } } },
    });
  }

  // Only photos that processed fine, oldest first.
  const ready = await db.photo.findMany({
    where: { id: { in: photoIds }, status: "READY" },
    select: { id: true, takenAt: true },
    orderBy: [{ takenAt: "asc" }, { id: "asc" }],
  });
  const current = album.blocks.map(toAlbumBlock);
  const inAlbum = new Set(current.flatMap((b) => (b.photoId ? [b.photoId] : [])));
  const next = addPhotoBlocks(current, ready.map((p) => p.id).filter((id) => !inAlbum.has(id)));
  const added = next.slice(current.length);
  if (added.length) {
    await db.albumBlock.createMany({
      data: added.map((b, i) => ({
        id: b.id, albumId: album.id, order: current.length + i, type: b.type, photoId: b.photoId,
        data: b.data as Prisma.InputJsonObject, gridX: b.gridX, gridY: b.gridY, gridW: b.gridW, gridH: b.gridH,
      })),
    });
  }
  await db.album.update({
    where: { id: album.id },
    data: {
      ...(ready.length ? { startDate: day(ready[0].takenAt), endDate: day(ready.at(-1)!.takenAt) } : {}),
      ...(publish ? { isPublished: true } : {}),
    },
  });
  console.log(`  ${title}: ${added.length} added (${ready.length} photos)${publish ? ", published" : ""}  /albums/${album.slug}`);
}

async function main() {
  const { root, skip, publish } = parseArgs(process.argv.slice(2));
  const folders = fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !skip.has(d.name))
    .map((d) => d.name)
    .sort();

  // 1. Upload every file.
  const byFolder = new Map<string, string[]>();
  const toProcess: string[] = [];
  for (const folder of folders) {
    const files = fs.readdirSync(path.join(root, folder))
      .filter((f) => MIME[path.extname(f).toLowerCase()])
      .sort();
    const ids: string[] = [];
    for (const f of files) {
      const { id, isNew } = await importFile(path.join(root, folder, f));
      ids.push(id);
      if (isNew) toProcess.push(id);
    }
    byFolder.set(folder, ids);
    console.log(`Uploaded ${folder}: ${files.length} files`);
  }
  // Also finish photos left unprocessed by an earlier, interrupted run.
  const pending = await db.photo.findMany({ where: { id: { in: [...byFolder.values()].flat() }, status: { in: ["PENDING", "PROCESSING", "FAILED"] } }, select: { id: true } });
  const queue = [...new Set([...toProcess, ...pending.map((p) => p.id)])];

  // 2. Resize (3 at a time) and read EXIF.
  console.log(`Processing ${queue.length} photos…`);
  let done = 0;
  const started = Date.now();
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      await processPhoto(id);
      if (++done % 25 === 0) console.log(`  ${done} processed (${Math.round((Date.now() - started) / 1000)}s)`);
    }
  }));
  const failed = await db.photo.findMany({
    where: { id: { in: [...byFolder.values()].flat() }, status: "FAILED" },
    select: { originalFilename: true, error: true },
  });
  failed.forEach((f) => console.log(`  FAILED ${f.originalFilename}: ${f.error}`));

  // 3. One album per folder.
  console.log("Albums:");
  for (const [folder, ids] of byFolder) await fillAlbum(folder, ids, publish);
  console.log(`Done in ${Math.round((Date.now() - started) / 60000)} min.`);
}

main()
  .catch((err) => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1; })
  .finally(() => db.$disconnect());
