import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import type { Profile } from '../lib/input';
import { normalizeBirth } from '../lib/input';
import { buildZiwei } from '../lib/ziwei';
import { buildBazi } from '../lib/bazi';
import { loadProfiles, saveProfiles, loadCurrent, saveCurrent, exportJSON, importJSON, DEMO } from './store';
import { PUBLIC_FIGURES, figureById, figureProfile, isPublicFigureId } from '../lib/publicFigures';
import { PublicFigurePanel } from './PublicFigurePanel';
import { HOLDOUT_FIGURES } from '../lib/holdoutFigures';
import type { Sel, Layers } from './ChartView';
import { ProfileForm } from './ProfileForm';
import { lifeOf } from '../lib/life';
import { Sheet } from './common';
import { LogoMark, IconBtn, IconEdit, IconPlus, IconMore } from './icons';
import L from 'lunar-javascript';
const { Lunar } = L as any;

const FortuneView = lazy(() => import('./FortuneView').then((m) => ({ default: m.FortuneView })));
const ChartTab = lazy(() => import('./ChartTab').then((m) => ({ default: m.ChartTab })));
const BaziView = lazy(() => import('./BaziView').then((m) => ({ default: m.BaziView })));
const ReportsView = lazy(() => import('./ReportsView').then((m) => ({ default: m.ReportsView })));
const RectifyView = lazy(() => import('./RectifyView').then((m) => ({ default: m.RectifyView })));
const About = lazy(() => import('./About').then((m) => ({ default: m.About })));
const fallback = <div class="loading">載入中…</div>;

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
  // 內建公眾人物命盤：唯讀、不寫進使用者命盤清單；時辰切換只存在這次瀏覽
  const [pfHour, setPfHour] = useState<Record<string, number>>({});
  const fig = isPublicFigureId(cur) ? figureById(cur) : undefined;
  const figHour = fig ? (pfHour[fig.id] ?? fig.hourIndex) : -1;
  const figP = useMemo(() => (fig ? figureProfile(fig, figHour) : null), [fig, figHour]);
  const p = figP ?? (profiles.find((x) => x.id === cur) ?? profiles[0]);
  const nb = useMemo(() => { try { return normalizeBirth(p); } catch { return normalizeBirth(DEMO); } }, [p]);
  const zw = useMemo(() => buildZiwei(nb.solarStr, nb.timeIndex, p.gender), [nb, p.gender]);
  const bz = useMemo(() => buildBazi(nb.y, nb.m, nb.d, nb.h, nb.mi, p.gender, p.ziRule ?? 'zi23'), [nb, p.gender, p.ziRule]);
  const birthY = nb.y; const now = new Date(); const nowY = now.getFullYear();
  const initSel = (): Sel => { const age = nowY - birthY + 1; const d = zw.palaces.find((x) => age >= x.decadal[0] && age <= x.decadal[1]); const l = Lunar.fromDate(now); return { decade: d?.index ?? zw.soulIndex, year: nowY, month: Math.abs(l.getMonth()) }; };
  const [sel, setSel] = useState<Sel>(initSel);
  useEffect(() => { setSel(initSel()); setSelected(null); }, [zw]);
const update = (np: Profile) => { if (isPublicFigureId(np.id)) return; setProfiles(profiles.map((x) => (x.id === np.id ? np : x))); };
  const enter = (t: { year?: number; month?: number; decade?: number }) => {
    if (t.decade != null) setSel({ decade: t.decade, year: null, month: null, day: null });
    else { const y = t.year!; const age = y - birthY + 1; const d = zw.palaces.find((x) => age >= x.decadal[0] && age <= x.decadal[1]); setSel({ decade: d?.index ?? null, year: y, month: t.month ?? null }); }
    setTab('紫微'); window.scrollTo(0, 0);
  };
  const eventYears = new Set(p.events.map((e) => Number(e.date.split('-')[0])));
  const life = useMemo(() => lifeOf(p), [p]);

  const chromeRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = chromeRef.current;
    if (!el) return;
    const apply = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--chrome-h', `${h}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    window.addEventListener('resize', apply);
    window.visualViewport?.addEventListener('resize', apply);
    return () => { ro.disconnect(); window.removeEventListener('resize', apply); window.visualViewport?.removeEventListener('resize', apply); };
  }, []);

  return <div class="app">
    <div class="chrome noprint" ref={chromeRef}>
    <header class="top">
      <div class="brand"><LogoMark size={28} /><span>紫微八字</span></div>
      <select class="psel" value={p.id} onChange={(e: any) => setCur(e.target.value)}>
        <optgroup label="我的命盤">{profiles.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
        <optgroup label="範例：公眾人物">{PUBLIC_FIGURES.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
        <optgroup label="範例：測試組・1920 後出生（華人，時辰有來源）">{HOLDOUT_FIGURES.filter((f) => f.birth.year >= 1920).map((f) => <option key={f.id} value={f.id}>{f.name}{f.overseas ? '（華裔・海外出生）' : ''}</option>)}</optgroup>
        <optgroup label="範例：測試組・晚清民初（華人，時辰有來源）">{HOLDOUT_FIGURES.filter((f) => f.birth.year < 1920).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
      </select>
      {!fig && <IconBtn label="編輯命盤" onClick={() => setEditing(p)}><IconEdit /></IconBtn>}
      <IconBtn label="新增命盤" onClick={() => setEditing('new')}><IconPlus /></IconBtn>
      <details class="more"><summary aria-label="更多"><IconMore /></summary><div class="menu">
        <button onClick={() => exportJSON(profiles)}>匯出 JSON</button>
        <label class="btnlike">匯入 JSON<input type="file" accept="application/json" hidden onChange={async (e: any) => { try { const arr = await importJSON(e.target.files[0]); const ids = new Set(profiles.map((x) => x.id)); setProfiles([...profiles, ...arr.filter((x) => !ids.has(x.id))]); alert(`已匯入 ${arr.length} 筆`); } catch (err: any) { alert('匯入失敗：' + err.message); } }} /></label>
        {!fig && profiles.length > 1 && <button class="danger" onClick={() => { if (confirm(`刪除「${p.name}」？`)) { const rest = profiles.filter((x) => x.id !== p.id); setProfiles(rest); setCur(rest[0].id); } }}>刪除此命盤</button>}
      </div></details>
    </header>
    <nav class="tabs">{TABS.map((t) => <button key={t} class={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
    </div>
    <main>
      {fig && <PublicFigurePanel f={fig} hour={pfHour[fig.id] ?? fig.hourIndex} setHour={(t) => setPfHour({ ...pfHour, [fig.id]: t })} />}
      <Suspense fallback={fallback}>
        {tab === '運勢' && <FortuneView c={zw} bz={bz} onEnter={enter} life={life} />}
        {tab === '紫微' && <ChartTab c={zw} bz={bz} name={p.name} sel={sel} setSel={setSel} layers={layers} setLayers={setLayers} selected={selected} setSelected={setSelected} eventYears={eventYears} events={p.events} birthY={birthY} life={life} />}
        {tab === '八字' && <BaziView bz={bz} nowYear={nowY} life={life} />}
        {tab === '報告' && <ReportsView c={zw} bz={bz} name={p.name} life={life} />}
        {tab === '定盤' && <RectifyView p={p} update={update} readOnly={!!fig} />}
        {tab === '說明' && <About />}
      </Suspense>
    </main>
    {editing && <Sheet title={editing === 'new' ? '新增命盤' : '編輯命盤'} onClose={() => setEditing(null)}>
      <ProfileForm init={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSave={(np) => { if (editing === 'new') { setProfiles([...profiles, np]); setCur(np.id); } else update(np); setEditing(null); }} />
    </Sheet>}
    <footer class="noprint">資料僅存於本機瀏覽器・<a href="https://github.com/samwang0723/ziwei-chart" target="_blank">原始碼</a>・命理僅供參考</footer>
  </div>;
}
