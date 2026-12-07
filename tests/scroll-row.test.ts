import { describe, expect, it, vi } from 'vitest';
import { scrollChildToCenter, centerSelected } from '../src/ui/scrollRow';

type Box = { left: number; width: number };

function rowOf(opts: { left: number; width: number; scrollLeft: number; scrollWidth: number; clientWidth: number }) {
  const el = {
    scrollLeft: opts.scrollLeft,
    scrollWidth: opts.scrollWidth,
    clientWidth: opts.clientWidth,
    scrolledTo: undefined as { left: number; behavior: string } | undefined,
    getBoundingClientRect: () => ({ left: opts.left, width: opts.width, top: 0, height: 40, right: opts.left + opts.width, bottom: 40 }),
    scrollTo(arg: { left: number; behavior: string }) { this.scrollLeft = arg.left; this.scrolledTo = arg; },
    querySelector: (_: string) => null as unknown,
  };
  return el as typeof el & HTMLElement;
}

function childOf(box: Box) {
  return { getBoundingClientRect: () => ({ left: box.left, width: box.width, top: 0, height: 40, right: box.left + box.width, bottom: 40 }) } as unknown as HTMLElement;
}

describe('橫向晶片列捲到選中項', () => {
  it('把偏在右側的選中項捲到列的中央，只改 scrollLeft', () => {
    const row = rowOf({ left: 0, width: 200, scrollLeft: 0, scrollWidth: 800, clientWidth: 200 });
    const child = childOf({ left: 500, width: 80 }); // centre at 540; row centre 100; need +440
    scrollChildToCenter(row, child);
    expect(row.scrollLeft).toBe(440);
    expect((row as any).scrolledTo).toBeUndefined();
  });

  it('不超出左、右邊界', () => {
    const left = rowOf({ left: 0, width: 200, scrollLeft: 50, scrollWidth: 800, clientWidth: 200 });
    scrollChildToCenter(left, childOf({ left: 10, width: 40 }));
    expect(left.scrollLeft).toBe(0);

    const right = rowOf({ left: 0, width: 200, scrollLeft: 0, scrollWidth: 800, clientWidth: 200 });
    scrollChildToCenter(right, childOf({ left: 900, width: 80 }));
    expect(right.scrollLeft).toBe(600);
  });

  it('使用者操作時用平滑捲動，且不呼叫 scrollIntoView', () => {
    const row = rowOf({ left: 0, width: 200, scrollLeft: 0, scrollWidth: 800, clientWidth: 200 });
    (row as any).scrollIntoView = vi.fn();
    const child = childOf({ left: 500, width: 80 });
    (child as any).scrollIntoView = vi.fn();
    scrollChildToCenter(row, child, 'smooth');
    expect((row as any).scrolledTo).toEqual({ left: 440, behavior: 'smooth' });
    expect((row as any).scrollIntoView).not.toHaveBeenCalled();
    expect((child as any).scrollIntoView).not.toHaveBeenCalled();
  });

  it('centerSelected 找 .on，沒有選中或沒有列時不丟錯', () => {
    const row = rowOf({ left: 0, width: 200, scrollLeft: 0, scrollWidth: 800, clientWidth: 200 });
    const on = childOf({ left: 300, width: 60 });
    (row as any).querySelector = (sel: string) => (sel.includes('.on') ? on : null);
    centerSelected(row);
    expect(row.scrollLeft).toBe(230);
    expect(() => centerSelected(null)).not.toThrow();
    const empty = rowOf({ left: 0, width: 200, scrollLeft: 0, scrollWidth: 200, clientWidth: 200 });
    (empty as any).querySelector = () => null;
    centerSelected(empty);
    expect(empty.scrollLeft).toBe(0);
  });
});
