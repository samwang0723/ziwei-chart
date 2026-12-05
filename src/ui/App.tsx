import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Profile } from '../lib/input';
import { normalizeBirth } from '../lib/input';
import { buildZiwei, horoscope } from '../lib/ziwei';
import { buildBazi } from '../lib/bazi';
import { analyzePalace, palaceLabel } from '../lib/analysis/ziwei';
import { loadProfiles, saveProfiles, loadCurrent, saveCurrent, exportJSON, importJSON, DEMO } from './store';
import { ChartView, Timeline, type Sel, type Layers } from './ChartView';
import { BaziView } from './BaziView';
import { FortuneView } from './FortuneView';
import { ReportsView } from './ReportsView';
import { RectifyView } from './RectifyView';
import { ProfileForm } from './ProfileForm';
import { About } from './About';
import { Sections, Sheet } from './common';
import L from 'lunar-javascript';
const { Lunar } = L as any;

type Tab = '運勢' | '紫微' | '八字' | '報告' | '定盤' | '說明';
const TABS: Tab[] = ['運勢', '紫微', '八字', '報告', '定盤', '說明'];

export function App() {
  const [profiles, setProfiles] = useState<Profile[]>(() => { const p = loadProfiles(); return p.length ? p : [DEMO]; });
  const [cur, setCur] = useState<string>(() => loadCurrent() || profiles[0].id);
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get('tab') as Tab) || '運勢');
  const [editing, setEditing] = useState<Profile | 'new' | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [layers, setLayers] = useState<Layers>({ decadal: true, yearly: true, monthly: true });
  useEffect(() => saveProfiles(profiles), [profiles]);
  useEffect(() => saveCurrent(cur), [cur]);
  const p = profiles.find((x) => x.id === cur) ?? profiles[0];
  const nb = useMemo(() => { try { return normalizeBirth(p); } catch { return normalizeBirth(DEMO); } }, [p]);
  const zw = useMemo(() => buildZiwei(nb.solarStr, nb.timeIndex, p.gender), [nb, p.gender]);
  const bz = useMemo(() => buildBazi(nb.y, nb.m, nb.d, nb.h, nb.mi, p.gender, p.ziRule ?? 'zi23'), [nb, p.gender, p.ziRule]);
  const birthY = nb.y; const now = new Date(); const nowY = now.getFullYear();
  const initSel = (): Sel => { const age = nowY - birthY + 1; const d = zw.palaces.find((x) => age >= x.decadal[0] && age <= x.decadal[1]); const l = Lunar.fromDate(now); return { decade: d?.index ?? zw.soulIndex, year: nowY, month: Math.abs(l.getMonth()) }; };
  const [sel, setSel] = useState<Sel>(initSel);
  useEffect(() => { setSel(initSel()); setSelected(null); }, [zw]);
  const horo = useMemo(() => {
    if (sel.decade == null) return null;
    let ds: string;
    if (sel.year && sel.month) { const s = Lunar.fromYmd(sel.year, sel.month, 15).getSolar(); ds = `${s.getYear()}-${s.getMonth()}-${s.getDay()}`; }
    else if (sel.year) ds = `${sel.year}-7-1`;
    else ds = `${birthY + zw.palaces[sel.decade].decadal[0]}-7-1`;
    return horoscope(zw, ds);
  }, [zw, sel]);
  const analysis = useMemo(() => (selected != null ? analyzePalace(zw, selected, horo, { decadal: layers.decadal, yearly: layers.yearly && !!sel.year, monthly: layers.monthly && !!sel.month }) : null), [zw, selected, horo, layers, sel]);
  const update = (np: Profile) => setProfiles(profiles.map((x) => (x.id === np.id ? np : x)));
  const enter = (t: { year?: number; month?: number; decade?: number }) => {
    if (t.decade != null) setSel({ decade: t.decade, year: null, month: null });
    else { const y = t.year!; const age = y - birthY + 1; const d = zw.palaces.find((x) => age >= x.decadal[0] && age <= x.decadal[1]); setSel({ decade: d?.index ?? null, year: y, month: t.month ?? null }); }
    setTab('紫微'); window.scrollTo(0, 0);
  };
  const isDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 1100px)').matches;
  const eventYears = new Set(p.events.map((e) => Number(e.date.split('-')[0])));

  return <div class="app">
    <header class="top noprint">
      <div class="brand">☯ 紫微八字</div>
      <select class="psel" value={p.id} onChange={(e: any) => setCur(e.target.value)}>{profiles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <button onClick={() => setEditing(p)} title="編輯">✎</button>
      <button onClick={() => setEditing('new')} title="新增命盤">＋</button>
      <details class="more"><summary>⋯</summary><div class="menu">
        <button onClick={() => exportJSON(profiles)}>匯出 JSON</button>
        <label class="btnlike">匯入 JSON<input type="file" accept="application/json" hidden onChange={async (e: any) => { try { const arr = await importJSON(e.target.files[0]); const ids = new Set(profiles.map((x) => x.id)); setProfiles([...profiles, ...arr.filter((x) => !ids.has(x.id))]); alert(`已匯入 ${arr.length} 筆`); } catch (err: any) { alert('匯入失敗：' + err.message); } }} /></label>
        {profiles.length > 1 && <button class="danger" onClick={() => { if (confirm(`刪除「${p.name}」？`)) { const rest = profiles.filter((x) => x.id !== p.id); setProfiles(rest); setCur(rest[0].id); } }}>刪除此命盤</button>}
      </div></details>
    </header>
    <nav class="tabs noprint">{TABS.map((t) => <button key={t} class={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
    <main>
      {tab === '運勢' && <FortuneView c={zw} bz={bz} onEnter={enter} />}
      {tab === '紫微' && <div class={`zwlayout ${selected != null && isDesktop ? 'split' : ''}`}>
        <div>
          <ChartView c={zw} bz={bz} horo={horo} sel={sel} layers={layers} selected={selected} onSelect={(i) => setSelected(i)} name={p.name} />
          <Timeline c={zw} bz={bz} sel={sel} setSel={setSel} layers={layers} setLayers={setLayers} eventYears={eventYears} />
        </div>
        {selected != null && analysis && (isDesktop
          ? <aside class="side"><div class="side-h"><h2>{palaceLabel(zw.palaces[selected])}分析</h2><button class="x" onClick={() => setSelected(null)}>✕</button></div><Sections sections={analysis} /></aside>
          : <Sheet title={`${palaceLabel(zw.palaces[selected])}・${zw.palaces[selected].stem}${zw.palaces[selected].branch} 分析`} onClose={() => setSelected(null)}><Sections sections={analysis} /></Sheet>)}
      </div>}
      {tab === '八字' && <BaziView bz={bz} nowYear={nowY} />}
      {tab === '報告' && <ReportsView c={zw} bz={bz} name={p.name} />}
      {tab === '定盤' && <RectifyView p={p} update={update} />}
      {tab === '說明' && <About />}
    </main>
    {editing && <Sheet title={editing === 'new' ? '新增命盤' : '編輯命盤'} onClose={() => setEditing(null)}>
      <ProfileForm init={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSave={(np) => { if (editing === 'new') { setProfiles([...profiles, np]); setCur(np.id); } else update(np); setEditing(null); }} />
    </Sheet>}
    <footer class="noprint">資料僅存於本機瀏覽器・<a href="https://github.com/samwang0723/ziwei-chart" target="_blank">原始碼</a>・命理僅供參考</footer>
  </div>;
}
