"use client";

import { useEffect } from "react";

/**
 * Snap scrolling for the whole page while this is mounted: scrolling settles at the top of
 * each `snap-start` section (the home page's full-screen photo, then each section below).
 * Sections taller than the window still scroll freely inside.
 */
export function PageSnap() {
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.scrollSnapType;
    root.style.scrollSnapType = "y mandatory";
    return () => {
      root.style.scrollSnapType = prev;
    };
  }, []);
  return null;
}
