/**
 * Where a cropped photo sits in its frame on a book page: the CSS object-position, as
 * [x%, y%]. 50/50 is centred; 0 shows the left/top edge, 100 the right/bottom edge.
 * Percentages (not pixels) keep the choice when the frame changes shape (thumbnail,
 * full-window page, PDF).
 */
export type Focus = [number, number];

export const CENTER: Focus = [50, 50];

export function objectPosition(f: Focus | undefined): string | undefined {
  return f ? `${f[0]}% ${f[1]}%` : undefined;
}

const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;

/**
 * The focus after dragging a cover-fitted photo by (dx, dy) screen pixels: the photo follows
 * the pointer. Only the axis where the photo overflows its frame can move.
 */
export function dragFocus(
  start: Focus,
  dx: number,
  dy: number,
  frame: { width: number; height: number },
  photo: { width: number; height: number },
): Focus {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height);
  const overX = photo.width * scale - frame.width;
  const overY = photo.height * scale - frame.height;
  return [
    overX > 0.5 ? clamp(start[0] - (dx / overX) * 100) : start[0],
    overY > 0.5 ? clamp(start[1] - (dy / overY) * 100) : start[1],
  ];
}

/** Nudge with the arrow keys (in percent). */
export function nudgeFocus(start: Focus, key: string, step = 2): Focus | null {
  const [x, y] = start;
  switch (key) {
    case "ArrowLeft": return [clamp(x - step), y];
    case "ArrowRight": return [clamp(x + step), y];
    case "ArrowUp": return [x, clamp(y - step)];
    case "ArrowDown": return [x, clamp(y + step)];
    default: return null;
  }
}
