"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getAdminPhoto, type AdminPhotoData } from "./adminPhoto";
import { getLibraryGroupIds, getLibraryPage, LIBRARY_PAGE_SIZE, type LibraryFilter, type LibraryItem } from "./queries";

const yesNo = z.enum(["yes", "no"]).optional();
const filterSchema = z.object({
  year: z.number().int().min(1800).max(3000).optional(),
  month: z.number().int().min(1).max(12).optional(),
  tag: z.string().max(200).optional(),
  excludeTags: z.array(z.string().max(200)).max(200).optional(),
  wildlife: yesNo,
  species: z.string().max(200).optional(),
  inAlbum: yesNo,
  favorite: yesNo,
  home: yesNo,
  sort: z.enum(["taken", "added"]).optional(),
}) satisfies z.ZodType<LibraryFilter>;

/** More of the library as you scroll, or (from 0) everything loaded so far again after a change. */
export async function loadLibraryPage(filter: LibraryFilter, offset: number, limit = LIBRARY_PAGE_SIZE): Promise<LibraryItem[]> {
  await requireAdmin();
  return getLibraryPage(
    filterSchema.parse(filter),
    z.number().int().min(0).parse(offset),
    z.number().int().min(1).max(5_000).parse(limit),
  );
}

/** Every photo in a month (or upload day) for "Select month", loaded or not. */
export async function loadLibraryGroupIds(filter: LibraryFilter, group: string): Promise<string[]> {
  await requireAdmin();
  return getLibraryGroupIds(filterSchema.parse(filter), z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).parse(group));
}

/** One photo's editor data, for the library's photo overlay. */
export async function loadAdminPhoto(id: string): Promise<AdminPhotoData | null> {
  await requireAdmin();
  return getAdminPhoto(z.string().min(1).max(100).parse(id));
}
