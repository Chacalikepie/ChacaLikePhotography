import { db } from "@/lib/db";
import type { SettingKey } from "./keys";

/** A site setting's text, or "" if it was never set. */
export async function getSetting(key: SettingKey): Promise<string> {
  const row = await db.siteSetting.findUnique({ where: { key }, select: { value: true } });
  return row?.value ?? "";
}
