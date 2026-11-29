"use client";

import { useEffect } from "react";

/**
 * Tells the PDF exporter the page is ready: every image decoded, fonts loaded,
 * and no map tiles still loading. Sets window.__PRINT_READY__ = true.
 */
export function PrintReady() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await document.fonts.ready;
      // Map blocks load lazily on the client; give them a moment to mount.
      await new Promise((r) => setTimeout(r, 500));
      for (let i = 0; i < 120 && !cancelled; i++) {
        const imgs = [...document.images];
        const pending = imgs.filter((img) => !img.complete).length + document.querySelectorAll(".leaflet-tile-loading").length;
        if (!pending) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));
      if (!cancelled) (window as unknown as { __PRINT_READY__?: boolean }).__PRINT_READY__ = true;
    })();
    return () => { cancelled = true; };
  }, []);
  return null;
}
