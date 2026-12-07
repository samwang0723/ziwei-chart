import { useLayoutEffect, useRef } from 'preact/hooks';

export type ScrollBehavior = 'auto' | 'smooth';

/** Scroll a horizontal row so `child` is centred, without moving the page vertically. */
export function scrollChildToCenter(row: HTMLElement | null, child: HTMLElement | null, behavior: ScrollBehavior = 'auto') {
  if (!row || !child) return;
  const r = row.getBoundingClientRect();
  const c = child.getBoundingClientRect();
  const next = row.scrollLeft + (c.left + c.width / 2) - (r.left + r.width / 2);
  const max = Math.max(0, row.scrollWidth - row.clientWidth);
  const left = Math.max(0, Math.min(max, next));
  if (behavior === 'smooth' && typeof row.scrollTo === 'function') row.scrollTo({ left, behavior: 'smooth' });
  else row.scrollLeft = left;
}

export function centerSelected(row: HTMLElement | null, behavior: ScrollBehavior = 'auto') {
  if (!row) return;
  scrollChildToCenter(row, row.querySelector<HTMLElement>('.on, [aria-pressed="true"]'), behavior);
}

/** After layout, centre the selected item of each horizontal scroller. */
export function centerSelectedRows(rows: Array<HTMLElement | null>, behavior: ScrollBehavior = 'auto') {
  const run = () => { for (const r of rows) centerSelected(r, behavior); };
  run();
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
}

/**
 * Centre the selected chip whenever deps change.
 * First layout is instant; later changes (點選、今天、前後）use smooth scrolling.
 */
export function useCenterSelected(getRows: () => Array<HTMLElement | null>, deps: unknown[]) {
  const first = useRef(true);
  useLayoutEffect(() => {
    const behavior: ScrollBehavior = first.current ? 'auto' : 'smooth';
    first.current = false;
    centerSelectedRows(getRows(), behavior);
  }, deps);
}
