"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Props<T> = {
  items: T[];
  getKey: (item: T) => string;
  /** width / height of the item's image; used to balance columns without measuring. */
  getRatio: (item: T) => number;
  /** Extra height below the image (e.g. a title), in px, for balancing. */
  extraHeight?: number;
  minColumnWidth?: number;
  /** Columns to keep even when they'd be narrower than minColumnWidth (2 keeps phones from a single column). */
  minColumns?: number;
  maxColumns?: number;
  gap?: number;
  render: (item: T) => ReactNode;
};

/**
 * Masonry columns. Each item goes into the currently shortest column, using the known
 * aspect ratio, so the result is balanced and appending items (infinite scroll) never
 * moves the ones already placed. Before the width is known (server render) it falls
 * back to CSS columns. On phone-sized widths the gap is 8px, so each item reads as its own
 * card (Pinterest-style).
 */
export function Masonry<T>({
  items, getKey, getRatio, extraHeight = 0, minColumnWidth = 300, minColumns = 1, maxColumns = 5, gap: wideGap = 8, render,
}: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    if (!ref.current) return;
    setWidth(ref.current.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const gap = width && width < 640 ? 8 : wideGap;
  const fit = Math.floor((width + gap) / (minColumnWidth + gap));
  const columnCount = width ? Math.max(1, Math.min(maxColumns, Math.max(fit, minColumns))) : 0;

  const columns = useMemo(() => {
    if (!columnCount) return null;
    const colWidth = (width - gap * (columnCount - 1)) / columnCount;
    const cols: T[][] = Array.from({ length: columnCount }, () => []);
    const heights = new Array(columnCount).fill(0);
    for (const item of items) {
      const shortest = heights.indexOf(Math.min(...heights));
      cols[shortest].push(item);
      heights[shortest] += colWidth / Math.max(0.1, getRatio(item)) + extraHeight + gap;
    }
    return cols;
  }, [items, columnCount, width, gap, extraHeight, getRatio]);

  return (
    <div ref={ref}>
      {columns ? (
        <div className="flex items-start" style={{ gap }}>
          {columns.map((col, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col" style={{ gap }}>
              {col.map((item) => <div key={getKey(item)}>{render(item)}</div>)}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ columnWidth: minColumnWidth, columnGap: gap }}>
          {items.map((item) => (
            <div key={getKey(item)} className="break-inside-avoid" style={{ marginBottom: gap }}>{render(item)}</div>
          ))}
        </div>
      )}
    </div>
  );
}
