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
