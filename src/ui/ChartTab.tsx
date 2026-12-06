import { useMemo } from 'preact/hooks';
import type { ZChart } from '../lib/ziwei';
import type { LifeEvent } from '../lib/input';
import type { LifeContext } from '../lib/life';
import { horoscope } from '../lib/ziwei';
import type { BaZi } from '../lib/bazi';
import { palaceLabel } from '../lib/analysis/ziwei';
import { ChartView, Timeline, type Sel, type Layers } from './ChartView';
import { Sheet } from './common';
import { SchoolView } from './SchoolView';
import { analyzePalaceSchools } from '../lib/schools/ziwei';
import { IconClose } from './icons';
import L from 'lunar-javascript';
const { Lunar } = L as any;

export function ChartTab({ c, bz, name, sel, setSel, layers, setLayers, selected, setSelected, eventYears, events, birthY, life }: {
  c: ZChart; bz: BaZi; name: string; sel: Sel; setSel: (s: Sel) => void; layers: Layers; setLayers: (l: Layers) => void;
  selected: number | null; setSelected: (i: number | null) => void; eventYears: Set<number>; events?: LifeEvent[]; birthY: number; life?: LifeContext;
}) {
  const horo = useMemo(() => {
    if (sel.decade == null) return null;
    let ds: string;
    if (sel.year && sel.month) { const s = Lunar.fromYmd(sel.year, sel.month, sel.day || 15).getSolar(); ds = `${s.getYear()}-${s.getMonth()}-${s.getDay()}`; }
    else if (sel.year) ds = `${sel.year}-7-1`;
    else ds = `${birthY + c.palaces[sel.decade].decadal[0]}-7-1`;
    return horoscope(c, ds);
  }, [c, sel, birthY]);
  const analysis = useMemo(() => (selected != null ? analyzePalaceSchools(c, selected, horo, { decadal: layers.decadal, yearly: layers.yearly && !!sel.year, monthly: layers.monthly && !!sel.month }, life) : null), [c, selected, horo, layers, sel, life]);
  const isDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 1100px)').matches;
  return <div class={`zwlayout ${selected != null && isDesktop ? 'split' : ''}`}>
    <div>
      <ChartView c={c} bz={bz} horo={horo} sel={sel} layers={layers} selected={selected} onSelect={(i) => setSelected(i)} name={name} />
      <Timeline c={c} bz={bz} sel={sel} setSel={setSel} layers={layers} setLayers={setLayers} eventYears={eventYears} events={events} />
    </div>
    {selected != null && analysis && (isDesktop
      ? <aside class="side"><div class="side-h"><h2>{palaceLabel(c.palaces[selected])}分析</h2><button class="x icon-btn" onClick={() => setSelected(null)} aria-label="關閉"><IconClose /></button></div><SchoolView bundle={analysis} /></aside>
      : <Sheet title={`${palaceLabel(c.palaces[selected])}・${c.palaces[selected].stem}${c.palaces[selected].branch} 分析`} onClose={() => setSelected(null)}><SchoolView bundle={analysis} /></Sheet>)}
  </div>;
}
