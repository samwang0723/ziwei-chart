import { useMemo } from 'preact/hooks';
import type { ZChart } from '../lib/ziwei';
import { horoscope } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { analyzePalace, palaceLabel } from '../lib/analysis/ziwei';
import { ChartView, Timeline, type Sel, type Layers } from './ChartView';
import { Sections, Sheet } from './common';
import L from 'lunar-javascript';
const { Lunar } = L as any;

export function ChartTab({ c, bz, name, sel, setSel, layers, setLayers, selected, setSelected, eventYears, birthY }: {
  c: ZChart; bz: BaZi; name: string; sel: Sel; setSel: (s: Sel) => void; layers: Layers; setLayers: (l: Layers) => void;
  selected: number | null; setSelected: (i: number | null) => void; eventYears: Set<number>; birthY: number;
}) {
  const horo = useMemo(() => {
    if (sel.decade == null) return null;
    let ds: string;
    if (sel.year && sel.month) { const s = Lunar.fromYmd(sel.year, sel.month, 15).getSolar(); ds = `${s.getYear()}-${s.getMonth()}-${s.getDay()}`; }
    else if (sel.year) ds = `${sel.year}-7-1`;
    else ds = `${birthY + c.palaces[sel.decade].decadal[0]}-7-1`;
    return horoscope(c, ds);
  }, [c, sel, birthY]);
  const analysis = useMemo(() => (selected != null ? analyzePalace(c, selected, horo, { decadal: layers.decadal, yearly: layers.yearly && !!sel.year, monthly: layers.monthly && !!sel.month }) : null), [c, selected, horo, layers, sel]);
  const isDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 1100px)').matches;
  return <div class={`zwlayout ${selected != null && isDesktop ? 'split' : ''}`}>
    <div>
      <ChartView c={c} bz={bz} horo={horo} sel={sel} layers={layers} selected={selected} onSelect={(i) => setSelected(i)} name={name} />
      <Timeline c={c} bz={bz} sel={sel} setSel={setSel} layers={layers} setLayers={setLayers} eventYears={eventYears} />
    </div>
    {selected != null && analysis && (isDesktop
      ? <aside class="side"><div class="side-h"><h2>{palaceLabel(c.palaces[selected])}分析</h2><button class="x" onClick={() => setSelected(null)}>✕</button></div><Sections sections={analysis} /></aside>
      : <Sheet title={`${palaceLabel(c.palaces[selected])}・${c.palaces[selected].stem}${c.palaces[selected].branch} 分析`} onClose={() => setSelected(null)}><Sections sections={analysis} /></Sheet>)}
  </div>;
}
