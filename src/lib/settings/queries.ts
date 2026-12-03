import { cache } from "react";
import { db } from "@/lib/db";
import type { SettingKey } from "./keys";

/**
 * A site setting's text, or "" if it was never set. Cached for the request, so the footer
 * and the page can both ask for the same setting with one query.
 */
export const getSetting = cache(async (key: SettingKey): Promise<string> => {
  const row = await db.siteSetting.findUnique({ where: { key }, select: { value: true } });
  return row?.value ?? "";
});
