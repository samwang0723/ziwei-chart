/** 文墨天機式三方四正線：錨在中央資訊區的內側邊，不進入十二宮格子。 */

export type Rect = { left: number; top: number; width: number; height: number };
export type Pt = { x: number; y: number };
export type Seg = [number, number, number, number];

const box = (r: Rect) => ({ l: r.left, t: r.top, r: r.left + r.width, b: r.top + r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });

/** 宮位在中央區邊框上的錨點：邊宮取相鄰邊的中點，角宮（寅申巳亥）取貼著中央的內角。 */
export function innerAnchor(center: Rect, cell: Rect): Pt {
  const c = box(center), p = box(cell);
  const left = p.cx < c.l, right = p.cx > c.r, top = p.cy < c.t, bottom = p.cy > c.b;
  if (left && !top && !bottom) return { x: c.l, y: (Math.max(p.t, c.t) + Math.min(p.b, c.b)) / 2 };
  if (right && !top && !bottom) return { x: c.r, y: (Math.max(p.t, c.t) + Math.min(p.b, c.b)) / 2 };
  if (top && !left && !right) return { x: (Math.max(p.l, c.l) + Math.min(p.r, c.r)) / 2, y: c.t };
  if (bottom && !left && !right) return { x: (Math.max(p.l, c.l) + Math.min(p.r, c.r)) / 2, y: c.b };
  if (left && top) return { x: c.l, y: c.t };
  if (right && top) return { x: c.r, y: c.t };
  if (left && bottom) return { x: c.l, y: c.b };
  if (right && bottom) return { x: c.r, y: c.b };
  const x = Math.max(c.l, Math.min(c.r, p.cx));
  const y = Math.max(c.t, Math.min(c.b, p.cy));
  return { x, y };
}

/** 本宮與兩個三合連成三角形，再加上本宮到對宮的一線。 */
export function sanfangSegs(self: Pt, he1: Pt, he2: Pt, opp: Pt): Seg[] {
  const seg = (a: Pt, b: Pt): Seg => [a.x, a.y, b.x, b.y];
  return [seg(self, he1), seg(he1, he2), seg(he2, self), seg(self, opp)];
}

export function onRectBorder(center: Rect, pt: Pt, eps = 0.6): boolean {
  const c = box(center);
  const onV = Math.abs(pt.x - c.l) <= eps || Math.abs(pt.x - c.r) <= eps;
  const onH = Math.abs(pt.y - c.t) <= eps || Math.abs(pt.y - c.b) <= eps;
  const inX = pt.x >= c.l - eps && pt.x <= c.r + eps;
  const inY = pt.y >= c.t - eps && pt.y <= c.b + eps;
  return (onV && inY) || (onH && inX);
}
