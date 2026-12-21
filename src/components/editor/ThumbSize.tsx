"use client";

import { useEffect, useState } from "react";

export const THUMB_SIZE_MIN = 80;
export const THUMB_SIZE_MAX = 360;
const THUMB_SIZE_DEFAULT = 140;

/** A thumbnail size (px) remembered on this computer under `key`. */
export function useThumbSize(key: string) {
  const [size, setSize] = useState(THUMB_SIZE_DEFAULT);
  // Read the saved size after mount (the server render can't see localStorage).
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved >= THUMB_SIZE_MIN && saved <= THUMB_SIZE_MAX) setSize(saved);
    } catch { /* private mode: default size */ }
  }, [key]);
  const changeSize = (n: number) => {
    setSize(n);
    try { localStorage.setItem(key, String(n)); } catch { /* private mode: just this visit */ }
  };
  return [size, changeSize] as const;
}

export function ThumbSizeSlider({ size, onChange }: { size: number; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-2">
      <span className="text-neutral-400">Thumbnail size</span>
      <input
        type="range" min={THUMB_SIZE_MIN} max={THUMB_SIZE_MAX} step={10}
        value={size}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Thumbnail size"
      />
    </label>
  );
}

/** Grid columns that fill the row with tiles of at least `size` px. */
export const thumbGridColumns = (size: number) => `repeat(auto-fill, minmax(min(${size}px, 100%), 1fr))`;
