"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Re-fetch the server-rendered library every few seconds while photos are processing. */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [active, router]);
  return null;
}

export function RetryButton({ photoId }: { photoId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch(`/api/photos/${photoId}/retry`, { method: "POST" });
        router.refresh();
      }}
      className="rounded bg-white/90 px-1.5 text-black disabled:opacity-50"
    >
      {busy ? "…" : "Retry"}
    </button>
  );
}

export type LinkOption = { label: string; href: string; disabled?: boolean };

/** A labelled dropdown whose options are links: choosing one navigates to its href. */
export function LinkSelect({
  label, value, options, hideLabel,
}: {
  label: string;
  /** The href of the option to show as chosen. */
  value: string;
  options: LinkOption[];
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2">
      <span className={hideLabel ? "sr-only" : "text-neutral-500"}>{label}</span>
      <select
        value={value}
        onChange={(e) => router.push(e.target.value)}
        className="rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5"
      >
        {options.map((o) => <option key={o.href} value={o.href} disabled={o.disabled}>{o.label}</option>)}
      </select>
    </label>
  );
}
