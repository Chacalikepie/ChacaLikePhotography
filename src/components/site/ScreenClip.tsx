"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Fills the rest of its (height-capped, flex-column) section and cuts off whatever doesn't
 * fit, fading the last visible row into the page so it reads as "there's more". The fade
 * only shows when something is actually cut off, with a link to the full list on top of it.
 */
export function ScreenClip({ children, more }: { children: React.ReactNode; more?: { href: string; label: string } }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const check = () => setClipped(i.scrollHeight > o.clientHeight + 1);
    const ro = new ResizeObserver(check);
    ro.observe(o);
    ro.observe(i);
    check();
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} className="relative min-h-0 flex-1 overflow-hidden">
      <div ref={inner}>{children}</div>
      {clipped && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-32 items-end justify-center bg-gradient-to-t from-neutral-950 via-neutral-950/80 to-transparent pb-2">
          {more && (
            <Link
              href={more.href}
              className="pointer-events-auto rounded-full border border-neutral-700 bg-neutral-950 px-4 py-1.5 text-sm text-neutral-300 hover:border-neutral-500 hover:text-white"
            >
              {more.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
