import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicUrl } from "@/lib/s3";

const libraryPhoto = {
  id: true,
  originalFilename: true,
  takenAt: true,
  takenAtSource: true,
  createdAt: true,
  status: true,
  error: true,
  width: true,
  height: true,
  placeholder: true,
  isFavorite: true,
  onHomepage: true,
  isPublic: true,
  tags: { select: { tag: { select: { name: true } } } },
  species: { select: { species: { select: { id: true, commonName: true } } } },
  variants: { where: { size: "thumb", format: "webp" }, select: { key: true } },
} satisfies Prisma.PhotoSelect;

export type LibraryPhoto = Omit<Prisma.PhotoGetPayload<{ select: typeof libraryPhoto }>, "variants" | "tags" | "species"> & {
  thumbUrl: string | null;
  tags: string[];
  species: { id: string; commonName: string }[];
};

export type LibraryFilter = {
  year?: number;
  /** 1–12. With a year, that one month; on its own, that month in every year. */
  month?: number;
  tag?: string;
  /** Tag slugs to leave out: photos with any of these are hidden. */
  excludeTags?: string[];
  /** "yes": photos with a species; "no": photos without one. */
  wildlife?: "yes" | "no";
  species?: string; // species slug
  /** "yes": photos in at least one album; "no": photos in none. */
  inAlbum?: "yes" | "no";
  /** "yes"/"no": only photos that are / aren't favourites. */
  favorite?: "yes" | "no";
  /** "yes"/"no": only photos that are / aren't on the home page. */
  home?: "yes" | "no";
  /** "taken": by capture date (default); "added": most recently uploaded first. */
  sort?: "taken" | "added";
};

/** A library photo as sent to the browser (dates as ISO strings). */
export type LibraryItem = Omit<LibraryPhoto, "takenAt" | "createdAt"> & { takenAt: string; createdAt: string };

/** How many photos the library shows at first, and loads each time you scroll near the end. */
export const LIBRARY_PAGE_SIZE = 240;

/** Every photo in some album: as a photo block, or in a block's photo list (Story groups, pages). Covers alone don't count. */
const IN_ALBUM = Prisma.sql`
  SELECT "photoId" FROM "AlbumBlock" WHERE "photoId" IS NOT NULL
  UNION
  SELECT jsonb_array_elements_text(data->'photoIds') FROM "AlbumBlock" WHERE jsonb_typeof(data->'photoIds') = 'array'`;

/** This computer's time zone: "Recently added" groups photos by the local day they were uploaded. */
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The library's group key for a photo, matching lib/photos/group.ts: "YYYY-MM" taken (wall-clock,
 * stored as UTC) or "YYYY-MM-DD" added (a real instant, shown in local time).
 */
const groupKeySql = (sort: LibraryFilter["sort"]) =>
  sort === "added"
    ? Prisma.sql`to_char((p."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${localZone()}, 'YYYY-MM-DD')`
    : Prisma.sql`to_char(p."takenAt", 'YYYY-MM')`;

const ymd = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-01`;

/** The filter as one SQL condition on "Photo" p, so any library size is a single query. */
function libraryWhere(f: LibraryFilter, group?: string): Prisma.Sql {
  const c: Prisma.Sql[] = [Prisma.sql`TRUE`];
  const { year, month } = f;
  if (year && month) {
    c.push(Prisma.sql`p."takenAt" >= ${ymd(year, month)}::timestamp AND p."takenAt" < ${ymd(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1)}::timestamp`);
  } else if (year) {
    c.push(Prisma.sql`p."takenAt" >= ${ymd(year, 1)}::timestamp AND p."takenAt" < ${ymd(year + 1, 1)}::timestamp`);
  } else if (month) {
    c.push(Prisma.sql`EXTRACT(MONTH FROM p."takenAt") = ${month}`);
  }
  if (f.tag) {
    c.push(Prisma.sql`EXISTS (SELECT 1 FROM "PhotoTag" pt JOIN "Tag" t ON t.id = pt."tagId" WHERE pt."photoId" = p.id AND t.slug = ${f.tag})`);
  }
  if (f.excludeTags?.length) {
    c.push(Prisma.sql`NOT EXISTS (SELECT 1 FROM "PhotoTag" pt JOIN "Tag" t ON t.id = pt."tagId" WHERE pt."photoId" = p.id AND t.slug = ANY(${f.excludeTags}::text[]))`);
  }
  if (f.species) {
    c.push(Prisma.sql`EXISTS (SELECT 1 FROM "PhotoSpecies" ps JOIN "Species" s ON s.id = ps."speciesId" WHERE ps."photoId" = p.id AND s.slug = ${f.species})`);
  } else if (f.wildlife) {
    const has = Prisma.sql`EXISTS (SELECT 1 FROM "PhotoSpecies" ps WHERE ps."photoId" = p.id)`;
    c.push(f.wildlife === "yes" ? has : Prisma.sql`NOT ${has}`);
  }
  if (f.inAlbum === "yes") c.push(Prisma.sql`p.id IN (${IN_ALBUM})`);
  if (f.inAlbum === "no") c.push(Prisma.sql`p.id NOT IN (${IN_ALBUM})`);
  if (f.favorite) c.push(Prisma.sql`p."isFavorite" = ${f.favorite === "yes"}`);
  if (f.home) c.push(Prisma.sql`p."onHomepage" = ${f.home === "yes"}`);
  if (group) c.push(Prisma.sql`${groupKeySql(f.sort)} = ${group}`);
  return Prisma.join(c, " AND ");
}

/** One page of the library, in display order. */
export async function getLibraryPage(filter: LibraryFilter, offset = 0, limit = LIBRARY_PAGE_SIZE): Promise<LibraryItem[]> {
  const order = filter.sort === "added" ? Prisma.sql`p."createdAt" DESC, p.id ASC` : Prisma.sql`p."takenAt" DESC, p.id ASC`;
  const page = await db.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM "Photo" p WHERE ${libraryWhere(filter)} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`;
  const ids = page.map((r) => r.id);
  if (!ids.length) return [];
  const rows = await db.photo.findMany({ where: { id: { in: ids } }, select: libraryPhoto });
  const at = new Map(ids.map((id, i) => [id, i]));
  return rows
    .sort((a, b) => at.get(a.id)! - at.get(b.id)!)
    .map(({ variants, tags, species, takenAt, createdAt, ...p }) => ({
      ...p,
      takenAt: takenAt.toISOString(),
      createdAt: createdAt.toISOString(),
      tags: tags.map((t) => t.tag.name),
      species: species.map((s) => s.species),
      thumbUrl: variants[0] ? publicUrl(variants[0].key) : null,
    }));
}

/** How many photos match, in total and per group ("YYYY-MM" or, sorted by added, "YYYY-MM-DD"). */
export async function countLibrary(filter: LibraryFilter): Promise<{ total: number; groups: Record<string, number> }> {
  const rows = await db.$queryRaw<{ key: string; count: bigint }[]>`
    SELECT ${groupKeySql(filter.sort)} AS key, COUNT(*) AS count FROM "Photo" p WHERE ${libraryWhere(filter)} GROUP BY 1`;
  const groups = Object.fromEntries(rows.map((r) => [r.key, Number(r.count)]));
  return { total: rows.reduce((n, r) => n + Number(r.count), 0), groups };
}

/** Every matching photo id in one group, for "Select month"/"Select day" (including ones not loaded yet). */
export async function getLibraryGroupIds(filter: LibraryFilter, group: string): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM "Photo" p WHERE ${libraryWhere(filter, group)}`;
  return rows.map((r) => r.id);
}

/** Years that have photos, with counts, for the library's year filter. */
export async function getPhotoYears(): Promise<{ year: number; count: number }[]> {
  const rows = await db.$queryRaw<{ year: number; count: bigint }[]>`
    SELECT EXTRACT(YEAR FROM "takenAt")::int AS year, COUNT(*) AS count
    FROM "Photo" GROUP BY 1 ORDER BY 1 DESC`;
  return rows.map((r) => ({ year: r.year, count: Number(r.count) }));
}

/** Months that have photos (in `year`, or across all years), with counts, for the month filter. */
export async function getPhotoMonths(year?: number): Promise<{ month: number; count: number }[]> {
  const rows = year
    ? await db.$queryRaw<{ month: number; count: bigint }[]>`
        SELECT EXTRACT(MONTH FROM "takenAt")::int AS month, COUNT(*) AS count
        FROM "Photo" WHERE EXTRACT(YEAR FROM "takenAt") = ${year} GROUP BY 1 ORDER BY 1`
    : await db.$queryRaw<{ month: number; count: bigint }[]>`
        SELECT EXTRACT(MONTH FROM "takenAt")::int AS month, COUNT(*) AS count
        FROM "Photo" GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({ month: r.month, count: Number(r.count) }));
}
