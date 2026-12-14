"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { SETTING_KEYS, type SettingKey } from "./keys";

/** Pages that show each setting, refreshed when it changes. */
const SHOWN_ON: Record<SettingKey, string[]> = {
  "home.intro": ["/", "/admin"],
  "wildlife.intro": ["/wildlife", "/admin/wildlife"],
  "journal.intro": ["/journal", "/admin/journal"],
  "about.heading": ["/about"],
  "about.text": ["/about"],
  "about.photoId": ["/about"],
  "about.gearHidden": ["/about"],
  "site.socials": ["/"], // the footer, on every page (revalidated as the whole layout below)
};

/** Save a site setting; empty text clears it. */
export async function saveSetting(key: SettingKey, value: string) {
  await requireAdmin();
  const k = z.enum(SETTING_KEYS).parse(key);
  const v = z.string().max(10_000).parse(value).trim();
  if (v) await db.siteSetting.upsert({ where: { key: k }, create: { key: k, value: v }, update: { value: v } });
  else await db.siteSetting.deleteMany({ where: { key: k } });
  if (k === "site.socials") revalidatePath("/", "layout");
  else SHOWN_ON[k].forEach((p) => revalidatePath(p));
  revalidatePath("/admin/about");
}
