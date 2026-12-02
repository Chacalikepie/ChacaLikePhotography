"use client";

import { useState } from "react";
import { setAlbumPassword } from "@/lib/albums/actions";

/**
 * Lock/unlock control for the album editor's header. The password itself is never sent back
 * to the browser (only a hash is stored), so changing it means typing a new one.
 */
export function AlbumPassword({ albumId, initialLocked }: { albumId: string; initialLocked: boolean }) {
  const [locked, setLocked] = useState(initialLocked);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(pw: string | null) {
    setBusy(true);
    setError(null);
    try {
      setLocked((await setAlbumPassword(albumId, pw)).locked);
      setPassword("");
      setOpen(false);
    } catch {
      setError(pw === null ? "Couldn't remove the password" : "Use at least 4 characters");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`rounded border px-3 py-1.5 text-sm ${locked ? "border-amber-700 text-amber-300 hover:border-amber-500" : "border-neutral-700 hover:border-neutral-500"}`}
      >
        {locked ? "🔒 Password on" : "Password"}
      </button>
      {open && (
        <form
          onSubmit={(e) => { e.preventDefault(); if (password.trim()) run(password); }}
          className="absolute right-0 z-30 mt-2 w-72 space-y-3 rounded-lg border border-neutral-700 bg-neutral-900 p-4 text-sm shadow-xl"
        >
          <p className="text-neutral-300">
            {locked
              ? "Visitors need the password to see this album. Its photos don't show anywhere else on the site."
              : "Lock this album with a password. Its photos will only be seen inside it, by people who know the password."}
          </p>
          <input
            type="text"
            aria-label="Album password"
            placeholder={locked ? "New password" : "Password"}
            autoComplete="off"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-1.5 outline-none focus:border-neutral-500"
          />
          {error && <p className="text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || password.trim().length < 4} className="rounded bg-white px-3 py-1.5 font-medium text-black disabled:opacity-40">
              {locked ? "Change password" : "Lock album"}
            </button>
            {locked && (
              <button type="button" disabled={busy} onClick={() => run(null)} className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500">
                Remove
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
