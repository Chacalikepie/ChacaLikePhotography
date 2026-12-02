"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { unlockAlbum } from "@/lib/albums/unlock";

/** Password prompt for a locked album; the right password reloads the page with the album. */
export function AlbumUnlock({ slug, title }: { slug: string; title: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setWrong(false);
    try {
      const { ok } = await unlockAlbum(slug, password);
      if (ok) router.refresh();
      else setWrong(true);
    } catch {
      setWrong(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm py-24 text-center">
      <LockIcon className="mx-auto h-8 w-8 text-neutral-500" />
      <h1 className="mt-4 font-serif text-3xl font-medium">{title}</h1>
      <p className="mt-2 text-sm text-neutral-400">This album is private. Enter its password to view it.</p>
      <form onSubmit={submit} className="mt-8 space-y-3">
        <input
          type="password"
          aria-label="Password"
          placeholder="Password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => { setPassword(e.target.value); setWrong(false); }}
          aria-invalid={wrong}
          className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-4 py-2.5 text-center outline-none focus:border-neutral-500"
        />
        {wrong && <p role="alert" className="text-sm text-red-400">That password isn&apos;t right.</p>}
        <button
          type="submit"
          disabled={!password || busy}
          className="w-full rounded-lg bg-white px-4 py-2.5 font-medium text-black hover:bg-neutral-200 disabled:opacity-50"
        >
          {busy ? "Checking…" : "View album"}
        </button>
      </form>
    </div>
  );
}

export function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
