import { useLayoutEffect, useRef, useState } from 'preact/hooks';

/** 量測容器內容寬度；尺寸變化時（含視窗縮放）會重算，讓 SVG 以真實像素重繪。 */
export function useChartWidth(fallback = 360) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setW((prev) => (prev === next ? prev : next));
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
