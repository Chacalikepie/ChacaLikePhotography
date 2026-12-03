import { db } from "@/lib/db";
import { publicPhotoSelect, scopeWhere, toPublicPhoto } from "@/lib/photos/public";
import { getSetting } from "@/lib/settings/queries";
import type { PublicPhoto } from "@/lib/photos/types";
import { cameraLabel, gearKey, type GearItem } from "./gear";
import { parseSocialLinks, type SocialLink } from "./socials";

export async function getSocialLinks(): Promise<SocialLink[]> {
  return parseSocialLinks(await getSetting("site.socials"));
}

export async function getHiddenGear(): Promise<string[]> {
  try {
    const v = JSON.parse((await getSetting("about.gearHidden")) || "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Every camera and lens in the photos visitors can see, most used first (from EXIF). The
 * About page leaves out the ones hidden in the admin.
 */
export async function getGear(): Promise<GearItem[]> {
  const visible = await scopeWhere("any");
  const [cameras, lenses] = await Promise.all([
    db.photo.groupBy({ by: ["cameraMake", "cameraModel"], where: visible, _count: { _all: true } }),
    db.photo.groupBy({ by: ["lens"], where: { AND: [visible, { lens: { not: null } }] }, _count: { _all: true } }),
  ]);
  // Different EXIF spellings of the same camera merge under one name.
  const tally = new Map<string, GearItem>();
  const add = (kind: GearItem["kind"], label: string | null, n: number) => {
    const l = label?.trim();
    if (!l) return;
    const key = gearKey(kind, l);
    const cur = tally.get(key);
    tally.set(key, { key, kind, label: l, count: (cur?.count ?? 0) + n });
  };
  cameras.forEach((c) => add("camera", cameraLabel(c.cameraMake, c.cameraModel), c._count._all));
  lenses.forEach((l) => add("lens", l.lens, l._count._all));
  return [...tally.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export type AboutStats = { photos: number; species: number; trips: number; since: number | null };

/** "By the numbers": only what visitors can see. */
export async function getAboutStats(): Promise<AboutStats> {
  const visible = await scopeWhere("any");
  const [photos, species, trips, first] = await Promise.all([
    db.photo.count({ where: visible }),
    db.species.count({ where: { photos: { some: { photo: visible } } } }),
    db.album.count({ where: { isPublished: true, mapLat: { not: null }, mapLng: { not: null } } }),
    db.photo.findFirst({ where: visible, orderBy: { takenAt: "asc" }, select: { takenAt: true } }),
  ]);
  return { photos, species, trips, since: first ? first.takenAt.getUTCFullYear() : null };
}

/** The portrait chosen in the admin (any processed photo: it can be private in the library). */
export async function getAboutPhoto(): Promise<PublicPhoto | null> {
  const id = await getSetting("about.photoId");
  if (!id) return null;
  const row = await db.photo.findFirst({ where: { id, status: "READY" }, select: publicPhotoSelect });
  return row && row.variants.length ? toPublicPhoto(row) : null;
}

export async function getAboutPage() {
  const [heading, text, photo, gear, hidden, stats, socials] = await Promise.all([
    getSetting("about.heading"),
    getSetting("about.text"),
    getAboutPhoto(),
    getGear(),
    getHiddenGear(),
    getAboutStats(),
    getSocialLinks(),
  ]);
  const shown = gear.filter((g) => !hidden.includes(g.key));
  return {
    heading,
    text,
    photo,
    cameras: shown.filter((g) => g.kind === "camera"),
    lenses: shown.filter((g) => g.kind === "lens"),
    stats,
    socials,
  };
}
