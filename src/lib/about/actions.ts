"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveSetting } from "@/lib/settings/actions";
import { socialLinksSchema, type SocialLink } from "./socials";

/** Save the social links (footer and About page). Returns the first problem, if any. */
export async function saveSocialLinks(links: SocialLink[]): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = socialLinksSchema.safeParse(links.filter((l) => l.url.trim()));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid link" };
  await saveSetting("site.socials", parsed.data.length ? JSON.stringify(parsed.data) : "");
  return { ok: true };
}

/** Choose the About page portrait (null removes it). */
export async function saveAboutPhoto(photoId: string | null) {
  await requireAdmin();
  const id = photoId === null ? null : z.string().min(1).max(64).parse(photoId);
  if (id && !(await db.photo.findUnique({ where: { id }, select: { id: true } }))) throw new Error("Photo not found");
  await saveSetting("about.photoId", id ?? "");
}

/** Gear (by key, e.g. "lens:…") to leave off the About page. */
export async function saveHiddenGear(keys: string[]) {
  await requireAdmin();
  const k = z.array(z.string().max(300)).max(500).parse(keys);
  await saveSetting("about.gearHidden", k.length ? JSON.stringify([...new Set(k)]) : "");
}
