/** Scroll a horizontal row so `child` is centred, without moving the page vertically. */
export function scrollChildToCenter(row: HTMLElement | null, child: HTMLElement | null) {
  if (!row || !child) return;
  const r = row.getBoundingClientRect();
  const c = child.getBoundingClientRect();
  const next = row.scrollLeft + (c.left + c.width / 2) - (r.left + r.width / 2);
  const max = Math.max(0, row.scrollWidth - row.clientWidth);
  row.scrollLeft = Math.max(0, Math.min(max, next));
}

export function centerSelected(row: HTMLElement | null) {
  if (!row) return;
  scrollChildToCenter(row, row.querySelector<HTMLElement>('.on, [aria-pressed="true"]'));
}

/** After layout, centre the selected item of each horizontal scroller. */
export function centerSelectedRows(rows: Array<HTMLElement | null>) {
  const run = () => { for (const r of rows) centerSelected(r); };
  run();
  requestAnimationFrame(run);
}
