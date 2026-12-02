"use server";

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { addPhotoBlocks, allPhotoIds, slugify } from "./blocks";
import { getPickerPhotos, toAlbumBlock } from "./queries";
import { albumStateSchema } from "./schema";
import type { AlbumState } from "./types";

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string };

const toDate = (day: string | null) => (day ? new Date(`${day}T00:00:00.000Z`) : null);

async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const clash = await db.album.findFirst({ where: { slug, NOT: exceptId ? { id: exceptId } : undefined }, select: { id: true } });
    if (!clash) return slug;
  }
}

/** Photo ids sorted by capture date, oldest first, so trips read in the order they happened. */
async function chronological(photoIds: string[]): Promise<string[]> {
  if (!photoIds.length) return [];
  const rows = await db.photo.findMany({
    where: { id: { in: photoIds } },
    select: { id: true },
    orderBy: [{ takenAt: "asc" }, { id: "asc" }],
  });
  return rows.map((r) => r.id);
}

export async function createAlbum(formData: FormData) {
  await requireAdmin();
  const title = String(formData.get("title") ?? "").trim() || "Untitled album";
  const photoIds = await chronological(formData.getAll("photoIds").map(String));
  const max = await db.album.aggregate({ _max: { order: true } });

  const album = await db.album.create({
    data: {
      title,
      slug: await uniqueSlug(slugify(title)),
      order: (max._max.order ?? 0) + 1,
      blocks: photoIds.length
        ? { create: addPhotoBlocks([], photoIds).map(({ id, ...b }, order) => ({ ...b, id, order, data: b.data })) }
        : undefined,
    },
  });
  revalidatePath("/admin/albums");
  redirect(`/admin/albums/${album.id}/edit`);
}

/** Autosave target for the editor: replaces the album's details, layout and blocks in one go. */
export async function saveAlbum(id: string, input: AlbumState): Promise<SaveResult> {
  await requireAdmin();
  const parsed = albumStateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid album" };
  const s = parsed.data;

  const slugClash = await db.album.findFirst({ where: { slug: s.slug, NOT: { id } }, select: { id: true } });
  if (slugClash) return { ok: false, error: `Another album already uses the link "${s.slug}"` };

  // Drop references to photos that were deleted from the library meanwhile.
  const referenced = [...new Set([...allPhotoIds(s.blocks), ...(s.coverPhotoId ? [s.coverPhotoId] : [])])];
  const existing = new Set(
    (await db.photo.findMany({ where: { id: { in: referenced } }, select: { id: true } })).map((p) => p.id),
  );
  const blocks = s.blocks
    .filter((b) => b.type !== "PHOTO" || (b.photoId && existing.has(b.photoId)))
    .map((b) => {
      if (b.type === "PHOTO_GROUP") return { ...b, data: { ...b.data, photoIds: (b.data.photoIds ?? []).filter((p) => existing.has(p)) } };
      if (b.type === "PAGE") {
        return {
          ...b,
          data: {
            ...b.data,
            photoIds: b.data.photoIds?.filter((p) => existing.has(p)),
            cells: b.data.cells?.filter((c) => !c.photoId || existing.has(c.photoId)),
          },
        };
      }
      return b;
    });

  try {
    await db.$transaction([
      db.album.update({
        where: { id },
        data: {
          title: s.title,
          slug: s.slug,
          description: s.description,
          location: s.location,
          startDate: toDate(s.startDate),
          endDate: toDate(s.endDate),
          coverPhotoId: s.coverPhotoId && existing.has(s.coverPhotoId) ? s.coverPhotoId : null,
          isPublished: s.isPublished,
          layoutType: s.layoutType,
          layoutOptions: s.layoutOptions as Prisma.InputJsonObject,
        },
      }),
      db.albumBlock.deleteMany({ where: { albumId: id } }),
      db.albumBlock.createMany({
        data: blocks.map((b, order) => ({
          id: b.id,
          albumId: id,
          order,
          type: b.type,
          photoId: b.type === "PHOTO" ? b.photoId : null,
          data: b.data as Prisma.InputJsonObject,
          gridX: b.gridX,
          gridY: b.gridY,
          gridW: b.gridW,
          gridH: b.gridH,
        })),
      }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return { ok: false, error: "This album no longer exists" };
    }
    throw err;
  }

  revalidatePath(`/albums/${s.slug}`);
  revalidatePath("/albums");
  revalidatePath("/");
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function deleteAlbum(id: string) {
  await requireAdmin();
  await db.album.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/albums");
  revalidatePath("/albums");
  redirect("/admin/albums");
}

/** Move an album one place up or down in the album list. */
export async function moveAlbum(id: string, direction: "up" | "down") {
  await requireAdmin();
  const albums = await db.album.findMany({ orderBy: [{ order: "asc" }, { createdAt: "desc" }], select: { id: true } });
  const i = albums.findIndex((a) => a.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= albums.length) return;
  [albums[i], albums[j]] = [albums[j], albums[i]];
  await db.$transaction(albums.map((a, order) => db.album.update({ where: { id: a.id }, data: { order } })));
  revalidatePath("/admin/albums");
  revalidatePath("/albums");
  revalidatePath("/");
}

/** Used by the library's "Add to album" bulk action. */
export async function addPhotosToAlbum(albumId: string, photoIds: string[]) {
  await requireAdmin();
  const album = await db.album.findUnique({
    where: { id: albumId },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
  if (!album) return { ok: false as const, error: "Album not found" };

  const current = album.blocks.map(toAlbumBlock);
  const next = addPhotoBlocks(current, await chronological(photoIds), (album.layoutOptions as { gridColumns?: number })?.gridColumns);
  const added = next.slice(current.length);
  await db.albumBlock.createMany({
    data: added.map((b, i) => ({
      id: b.id, albumId, order: current.length + i, type: b.type, photoId: b.photoId,
      data: b.data as Prisma.InputJsonObject, gridX: b.gridX, gridY: b.gridY, gridW: b.gridW, gridH: b.gridH,
    })),
  });
  revalidatePath(`/albums/${album.slug}`);
  return { ok: true as const, added: added.length };
}

/**
 * GPS positions of the given photos, for the story map editor. Admin-only: coordinates are
 * never sent to public pages; a map shows only the markers you choose to save.
 */
export async function getPhotoLocations(photoIds: string[]) {
  await requireAdmin();
  const rows = await db.photo.findMany({
    where: { id: { in: photoIds.slice(0, 2_000) }, lat: { not: null }, lng: { not: null } },
    select: { id: true, lat: true, lng: true, takenAt: true },
    orderBy: { takenAt: "asc" },
  });
  return rows.map((r) => ({ id: r.id, lat: r.lat!, lng: r.lng!, takenAt: r.takenAt.toISOString() }));
}

/** Photo picker data (a server action so the client modal can call it). */
export async function loadPickerPhotos(range: { from?: string; to?: string; tag?: string }) {
  await requireAdmin();
  return getPickerPhotos(range);
}

/**
 * Lock an album with a password (or unlock it with null). Visitors then need the password to
 * see it, and its photos stop showing anywhere else on the site. Changing the password signs
 * out everyone who entered the old one.
 */
export async function setAlbumPassword(id: string, password: string | null): Promise<{ locked: boolean }> {
  await requireAdmin();
  const pw = password === null ? null : z.string().trim().min(4, "Use at least 4 characters").max(200).parse(password);
  const album = await db.album.update({
    where: { id },
    data: { passwordHash: pw ? await bcrypt.hash(pw, 10) : null },
    select: { slug: true },
  });
  revalidatePath(`/albums/${album.slug}`);
  revalidatePath("/albums");
  revalidatePath("/");
  revalidatePath("/admin/albums");
  return { locked: !!pw };
}
