import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Profile } from '../lib/input';
import { normalizeBirth } from '../lib/input';
import { buildBazi, type BaZi } from '../lib/bazi';
import { PUBLIC_FIGURES, figureById, figureProfile, isPublicFigureId } from '../lib/publicFigures';
import { analyzeSynastry, DIMS, SYN_DISCLAIMER, type SynResult, type Side, type SynFactor, type HelpReport, type SexPerson } from '../lib/baziSynastry';
import { ELEMENT_CLASS, STEM_ELEMENT, BRANCH_ELEMENT } from '../lib/consts';
import { Donut } from './common';
import { IconPrinter, IconShare, IconPlus } from './icons';

const KEY = 'zw.synastry.v1';
const loadSel = (): { a?: string; b?: string } => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const saveSel = (a: string, b: string) => { try { localStorage.setItem(KEY, JSON.stringify({ a, b })); } catch { /* ignore */ } };

const shortOf = (n: string) => (n.split(/[（(]/)[0].replace(/^範例：/, '').trim() || n);
function shortNames(a: string, b: string) { const sa = shortOf(a), sb = shortOf(b); return sa && sb && sa !== sb ? { nameA: sa, nameB: sb } : { nameA: a, nameB: b }; }
function profileOf(id: string, profiles: Profile[]): Profile | null {
  if (isPublicFigureId(id)) { const f = figureById(id); return f ? figureProfile(f) : null; }
  return profiles.find((p) => p.id === id) ?? null;
}
function baziOf(p: Profile | null): BaZi | null {
  if (!p) return null;
  try { const nb = normalizeBirth(p); return buildBazi(nb.y, nb.m, nb.d, nb.h, nb.mi, p.gender, p.ziRule ?? 'zi23'); } catch { return null; }
}

export function SynastryView({ profiles, curId, onAdd }: { profiles: Profile[]; curId: string; onAdd: () => void }) {
  const nowYear = new Date().getFullYear();
  const ids = new Set([...profiles.map((p) => p.id), ...PUBLIC_FIGURES.map((f) => f.id)]);
  const init = () => {
    const s = loadSel();
    const a = s.a && ids.has(s.a) ? s.a : ids.has(curId) ? curId : profiles[0]?.id ?? '';
    const b = s.b && ids.has(s.b) && s.b !== a ? s.b : (profiles.find((p) => p.id !== a)?.id ?? '');
    return { a, b };
  };
  const [sel, setSel] = useState(init);
  // 刪除命盤後，選擇可能失效
  useEffect(() => { setSel((s) => ({ a: ids.has(s.a) ? s.a : init().a, b: s.b && !ids.has(s.b) ? '' : s.b })); }, [profiles.length]);
  useEffect(() => saveSel(sel.a, sel.b), [sel]);
  const pA = useMemo(() => profileOf(sel.a, profiles), [sel.a, profiles]);
  const pB = useMemo(() => (sel.b ? profileOf(sel.b, profiles) : null), [sel.b, profiles]);
  const bzA = useMemo(() => baziOf(pA), [pA]);
  const bzB = useMemo(() => baziOf(pB), [pB]);
  const res = useMemo(() => (bzA && bzB && pA && pB ? analyzeSynastry(bzA, bzB, { nowYear, ...shortNames(pA.name, pB.name) }) : null), [bzA, bzB, pA, pB]);
  const same = sel.a !== '' && sel.a === sel.b;
  const savedCount = profiles.length;

  const opts = (cur: string, placeholder?: string) => <>
    {placeholder && <option value="">{placeholder}</option>}
    <optgroup label="我的命盤">{profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
    <optgroup label="範例：公眾人物">{PUBLIC_FIGURES.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
  </>;

  return <div class="syn">
    <div class="card syn-pick">
      <h3 class="syn-h">八字合婚</h3>
      <p class="note">選兩個已輸入的命盤，比對八字的契合度、相處模式、親密、爭執點與互相幫助的程度。</p>
      <div class="syn-sel">
        <label><span>甲方</span><select value={sel.a} onChange={(e: any) => setSel({ ...sel, a: e.target.value })}>{opts(sel.a)}</select></label>
        <button class="syn-swap" aria-label="對調甲乙方" title="對調" disabled={!sel.b} onClick={() => setSel({ a: sel.b, b: sel.a })}>⇄ 對調</button>
        <label><span>乙方</span><select value={sel.b} onChange={(e: any) => setSel({ ...sel, b: e.target.value })}>{opts(sel.b, '請選擇乙方')}</select></label>
      </div>
      {savedCount < 2 && <div class="syn-tip">
        <b>需要兩個命盤才能合婚。</b>你目前只存了 {savedCount} 個命盤，點右上角的 <span class="syn-plus"><IconPlus size={14} /></span> 新增另一個人的出生資料，就能在這裡比對。想先體驗的話，也可以在「乙方」下拉選單挑一位範例人物。
        <div><button class="primary" onClick={onAdd}><IconPlus size={14} /> 新增命盤</button></div>
      </div>}
      {same && <div class="syn-tip warn">甲方和乙方是同一個命盤，以下結果只是「自己對自己」的對照，沒有實際的合婚意義。請在「乙方」選另一個人。</div>}
    </div>
    {!bzA || (!bzB && sel.b) ? <div class="card note">命盤資料無法解析，請檢查出生日期。</div> : null}
    {res && <Report r={res} />}
    {!res && savedCount >= 2 && !sel.b && <div class="card note">請在上方選擇乙方，就會產生合婚報告。</div>}
  </div>;
}

function Pillars({ s, tone }: { s: Side; tone: string }) {
  return <div class={`syn-side ${tone}`}>
    <div class="syn-name">{s.name}</div>
    <div class="syn-sub">{s.gender}・日主 <b class={ELEMENT_CLASS[s.dmElement]}>{s.dayMaster}{s.dmElement}</b>・{s.verdict}</div>
    <div class="syn-pil">
      {s.pillars.map((p) => <div key={p.label} class={`syn-p ${p.label === '日柱' ? 'day' : ''}`}>
        <small>{p.label.replace('柱', '')}</small>
        <i>{p.god}</i>
        <b class={ELEMENT_CLASS[STEM_ELEMENT[p.gan]]}>{p.gan}</b>
        <b class={ELEMENT_CLASS[BRANCH_ELEMENT[p.zhi]]}>{p.zhi}</b>
      </div>)}
    </div>
    <div class="syn-yong"><span>喜用</span>{s.favorable.map((e) => <em key={e} class={`${ELEMENT_CLASS[e]} yc`}>{e}</em>)}</div>
    <div class="syn-yong"><span>忌神</span>{s.unfavorable.map((e) => <em key={e} class={`${ELEMENT_CLASS[e]} yc ji`}>{e}</em>)}</div>
    <div class="syn-sub">{s.climate}</div>
  </div>;
}

const sg = (n: number) => (n > 0 ? `+${n}` : `${n}`);
function FactorList({ items, tone }: { items: SynFactor[]; tone: 'plus' | 'minus' }) {
  if (!items.length) return <p class="note">沒有明顯的{tone === 'plus' ? '加' : '扣'}分項。</p>;
  return <ul class="syn-fl">{items.map((f) => <li key={f.id} class={tone}>
    <span class="syn-chip">{sg(f.delta)}</span>
    <div><b>{f.label}</b><div class="syn-basis">{f.basis}</div><p>{f.text}</p></div>
  </li>)}</ul>;
}

function Help({ h }: { h: HelpReport }) {
  return <div class="syn-help">
    <h4>{h.from} 對 {h.to} 的幫助 <span class={`syn-lv lv-${h.level === '大有助益' || h.level === '有助益' ? 'good' : h.level === '互不相干' ? 'mid' : 'bad'}`}>{h.level}（{sg(h.score)}）</span></h4>
    <p>{h.headline}</p>
    <ul class="syn-areas">{h.areas.map((a) => <li key={a.area}><span class={`syn-tag t-${a.level}`}>{a.area}・{a.level}</span><span>{a.text}</span></li>)}</ul>
    {h.stars.length > 0 && <div class="syn-block good"><b>貴人與助力星</b><ul>{h.stars.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
    <div class="syn-block warn"><b>要注意的消耗點</b><ul>{h.costs.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
  </div>;
}

function SexCard({ p, tone }: { p: SexPerson; tone: string }) {
  return <div class={`sex-card ${tone}`}>
    <div class="sex-head"><b>{p.name}</b><span class="sex-lv">{p.level}</span><span class="sex-num">{p.libido}<small>/100</small></span></div>
    <div class="sex-bar"><i style={{ width: `${p.libido}%` }} /></div>
    <div class="sex-basis">{p.basis.map((x, i) => <div key={i}>・{x}</div>)}</div>
    <p><em>頻率與狀態</em>{p.frequency}</p>
    <p><em>主動／被動</em>{p.initiative}</p>
    <p><em>性需求</em>{p.need}</p>
    <p><em>主導權</em>{p.dominance}</p>
    <p><em>喜愛的方式</em>{p.style}</p>
    <div class="sex-on"><b>容易被點燃的開關</b><ul>{p.turnOns.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
    <div class="sex-off"><b>一碰就冷掉的地雷</b><ul>{p.turnOffs.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
  </div>;
}
function SexSection({ r }: { r: SynResult }) {
  const s = r.sex;
  return <div class="sex">
    <h4 class="sex-t">雙方性需求與性慾強度</h4>
    <div class="sex-two"><SexCard p={s.a} tone="a" /><SexCard p={s.b} tone="b" /></div>
    <p class="sex-cmp">{s.compare}</p>
    <h4 class="sex-t">兩人床上的化學反應</h4>
    {s.chemistry.split('\n').map((l, i) => <p key={i} class="sex-p">{l}</p>)}
    <h4 class="sex-t">容易卡關的地方</h4>
    <ul class="sex-list">{s.blocks.map((x, i) => <li key={i}>{x}</li>)}</ul>
    <h4 class="sex-t">實戰增溫建議</h4>
    <ol class="sex-list tips">{s.tips.map((x, i) => <li key={i}>{x}</li>)}</ol>
  </div>;
}

function share(r: SynResult) {
  const text = r.share;
  if ((navigator as any).share) (navigator as any).share({ title: `八字合婚：${r.a.name} × ${r.b.name}`, text }).catch(() => {});
  else navigator.clipboard?.writeText(text).then(() => alert('合婚摘要已複製到剪貼簿'));
}

function Report({ r }: { r: SynResult }) {
  return <div class="syn-report">
    <div class="syn-two">
      <Pillars s={r.a} tone="a" />
      <Pillars s={r.b} tone="b" />
    </div>

    <div class="syn-hero">
      <div class="syn-hero-top">
        <Donut value={r.score} label="" size={104} color="#ffd9a0" sub="契合度" />
        <div><div class="syn-grade">{r.grade}</div><div class="syn-gnote">{r.gradeNote}</div></div>
      </div>
      <p class="syn-headline">{r.headline}</p>
      <div class="syn-dims">{DIMS.map((d) => <div key={d} class="syn-dim"><span>{d}</span><div class="bar"><i style={{ width: `${r.dims[d]}%` }} /></div><b>{r.dims[d]}</b></div>)}</div>
      <div class="syn-roles"><span>{r.a.name} 眼中的 {r.b.name}：<b>{r.aSeesB}</b></span><span>{r.b.name} 眼中的 {r.a.name}：<b>{r.bSeesA}</b></span></div>
      <div class="syn-act noprint"><button onClick={() => window.print()}><IconPrinter size={16} /> 列印／存 PDF</button><button onClick={() => share(r)}><IconShare size={16} /> 分享摘要</button></div>
    </div>

    <section class="syn-sec"><h3>加分項與扣分項</h3>
      <div class="syn-pm">
        <div><h4 class="plus">加分項（＋）</h4><FactorList items={r.plus} tone="plus" /></div>
        <div><h4 class="minus">扣分項（－）</h4><FactorList items={r.minus} tone="minus" /></div>
      </div>
      <p class="syn-calc">計分方式：基準 64 ＋ 以上各項加減 ＝ {r.score}（上下限 20–98）。</p>
    </section>

    <section class="syn-sec"><h3>相處模式</h3>{r.modes.map((p) => <div key={p.h} class="syn-para"><h4>{p.h}</h4>{p.t.split('\n').map((l, i) => <p key={i}>{l}</p>)}</div>)}</section>

    <section class="syn-sec"><h3>親密與性愛契合</h3>
      <p class="note">以夫妻宮、寒暖燥濕與食傷等能量，從身心默契的角度來看；是傾向與建議，不是對錯。</p>
      <SexSection r={r} />
      <details class="syn-more"><summary>基本親密分析（夫妻宮、寒暖燥濕、食傷與水火）</summary>
      {r.intimacy.map((p) => <div key={p.h} class="syn-para"><h4>{p.h}</h4>{p.t.split('\n').map((l, i) => <p key={i}>{l}</p>)}</div>)}</details></section>

    <section class="syn-sec"><h3>容易爭執點與化解</h3>
      <ol class="syn-q">{r.quarrels.map((q, i) => <li key={i}><b>{q.title}</b><p class="syn-basis">依據：{q.why}</p><p><em>可能場景</em>{q.scene}</p><p class="fix"><em>化解方式</em>{q.fix}</p></li>)}</ol></section>

    <section class="syn-sec"><h3>能不能幫助對方</h3>
      <Help h={r.helpAB} />
      <Help h={r.helpBA} />
      <div class="syn-block"><b>整體評語</b><p>{r.helpSummary}</p></div>
      <h4 class="syn-yh">近十年運勢互補</h4>
      <p>{r.yearsText}</p>
      <div class="syn-ytab"><table><thead><tr><th>年</th><th>{r.a.name}</th><th>{r.b.name}</th><th>狀態</th></tr></thead><tbody>{r.years.map((y) => <tr key={y.year} class={`y-${y.tag}`}><td>{y.year}</td><td>{y.gzA} <b>{y.a.toFixed(0)}</b></td><td>{y.gzB} <b>{y.b.toFixed(0)}</b></td><td>{y.tag}</td></tr>)}</tbody></table></div>
    </section>

    <p class="note syn-disc">{SYN_DISCLAIMER}八字評分沿用本站「八字」分頁的喜忌與流年公式；此頁不使用紫微資料。</p>
  </div>;
}
