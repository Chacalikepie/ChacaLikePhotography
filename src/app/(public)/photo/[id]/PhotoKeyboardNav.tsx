"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Left/right arrow keys move to the newer/older photo. */
export function PhotoKeyboardNav({ newerId, olderId }: { newerId: string | null; olderId: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft" && newerId) router.push(`/photo/${newerId}`);
      if (e.key === "ArrowRight" && olderId) router.push(`/photo/${olderId}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newerId, olderId, router]);
  return null;
}
