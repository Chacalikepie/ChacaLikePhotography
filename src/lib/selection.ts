/**
 * Click-to-select with shift-click ranges, like a file manager or photo app.
 *
 * A plain click toggles one item. A shift-click applies the clicked item's new state
 * (selected, or deselected if it was already selected) to every item between the
 * previous click (the anchor) and this one, in display order. Items `canSelect`
 * rejects (e.g. photos already in the album) are skipped.
 */
export function clickSelect(
  selected: ReadonlySet<string>,
  order: readonly string[],
  target: string,
  anchor: string | null,
  canSelect: (id: string) => boolean = () => true,
): Set<string> {
  const next = new Set(selected);
  const select = !selected.has(target);
  const from = anchor === null ? -1 : order.indexOf(anchor);
  const to = order.indexOf(target);
  const ids = from < 0 || to < 0 ? [target] : order.slice(Math.min(from, to), Math.max(from, to) + 1);
  for (const id of ids) {
    if (!canSelect(id)) continue;
    if (select) next.add(id);
    else next.delete(id);
  }
  return next;
}

/** Stops a shift-click from also selecting the page's text. Use as onMouseDown. */
export function preventShiftTextSelect(e: { shiftKey: boolean; preventDefault: () => void }) {
  if (e.shiftKey) e.preventDefault();
}
