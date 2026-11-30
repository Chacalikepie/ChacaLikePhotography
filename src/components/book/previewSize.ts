import type { CSSProperties } from "react";

/**
 * Editor page previews fill the available width, as long as a whole 3:2 page still fits
 * in the window's height (minus room for the controls above it).
 */
export const PAGE_PREVIEW_STYLE: CSSProperties = { maxWidth: "calc((100svh - 8rem) * 1.5)" };
