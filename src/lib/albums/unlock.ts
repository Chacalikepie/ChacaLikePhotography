"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { albumHintCookie } from "./hint";
import { albumAccessToken, albumCookieName } from "./lock";

/** Public (no login): check an album's password and, if right, remember it for 30 days. */
export async function unlockAlbum(slug: string, password: string): Promise<{ ok: boolean }> {
  const s = z.string().min(1).max(200).parse(slug);
  const pw = z.string().max(200).parse(password);
  const album = await db.album.findFirst({ where: { slug: s, isPublished: true }, select: { id: true, passwordHash: true } });
  if (!album) return { ok: false };
  if (!album.passwordHash) return { ok: true };
  if (!(await bcrypt.compare(pw, album.passwordHash))) {
    // Slow down guessing a little.
    await new Promise((r) => setTimeout(r, 500));
    return { ok: false };
  }
  const options = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  } as const;
  const jar = await cookies();
  jar.set(albumCookieName(album.id), albumAccessToken(album.id, album.passwordHash), options);
  // Tells the middleware to skip the cached password prompt for this album (see hint.ts).
  jar.set(albumHintCookie(s), "1", options);
  return { ok: true };
}
