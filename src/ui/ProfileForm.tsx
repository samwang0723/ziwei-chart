import { useState } from 'preact/hooks';
import type { Profile } from '../lib/input';
import { uid, hourToTimeIndex, normalizeBirth } from '../lib/input';
import { SHICHEN, SHICHEN_RANGE } from '../lib/consts';
import { JOBS, MARRIAGES, CHILDREN } from '../lib/life';
import L from 'lunar-javascript';
const { LunarYear } = L as any;

export function ProfileForm({ init, onSave, onCancel }: { init?: Profile; onSave: (p: Profile) => void; onCancel?: () => void }) {
  const [p, setP] = useState<Profile>(init ?? { id: uid(), name: '', gender: '男', calendar: 'solar', year: 1990, month: 1, day: 1, hour: 12, minute: 0, ziRule: 'zi23', timeIndexOverride: null, events: [] });
  const set = (k: keyof Profile, v: any) => setP({ ...p, [k]: v });
  const leap = p.calendar === 'lunar' ? LunarYear.fromYear(p.year).getLeapMonth() : 0;
  let preview = '';
  try { const n = normalizeBirth(p); preview = `國曆 ${n.solarStr}・${n.lunarText}・${SHICHEN[n.timeIndex]}時`; } catch { preview = '日期不正確'; }
  const auto = hourToTimeIndex(p.hour);
  return <form class="pform" onSubmit={(e) => { e.preventDefault(); try { const n = normalizeBirth(p); if (n.y < 1900 || n.y > 2100) throw 0; } catch { alert('出生日期不正確，請確認年月日（農曆請確認該月是否有此日）。'); return; } onSave({ ...p, name: p.name || '未命名', createdAt: p.createdAt ?? Date.now() }); }}>
    <label>姓名（選填）<input value={p.name} onInput={(e: any) => set('name', e.target.value)} placeholder="例如：王小明" /></label>
    <div class="row2">
      <label>性別<div class="seg">{(['男', '女'] as const).map((g) => <button type="button" key={g} class={p.gender === g ? 'on' : ''} onClick={() => set('gender', g)}>{g}</button>)}</div></label>
      <label>曆法<div class="seg">{[['solar', '國曆'], ['lunar', '農曆']].map(([k, t]) => <button type="button" key={k} class={p.calendar === k ? 'on' : ''} onClick={() => set('calendar', k)}>{t}</button>)}</div></label>
    </div>
    <div class="row3">
      <label>年<input type="number" min={1900} max={2100} value={p.year} onInput={(e: any) => set('year', +e.target.value)} /></label>
      <label>月<input type="number" min={1} max={12} value={p.month} onInput={(e: any) => set('month', +e.target.value)} /></label>
      <label>日<input type="number" min={1} max={31} value={p.day} onInput={(e: any) => set('day', +e.target.value)} /></label>
    </div>
    {p.calendar === 'lunar' && leap > 0 && <label class="chk"><input type="checkbox" checked={!!p.isLeap} disabled={leap !== p.month} onChange={(e: any) => set('isLeap', e.target.checked)} /> 閏{leap}月{leap !== p.month ? '（此年僅閏' + leap + '月）' : ''}</label>}
    <div class="row2">
      <label>出生時間（時:分）<input type="time" value={`${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`} onInput={(e: any) => { const [h, m] = e.target.value.split(':').map(Number); setP({ ...p, hour: h || 0, minute: m || 0, timeIndexOverride: null }); }} /></label>
      <label>時辰<select value={p.timeIndexOverride ?? auto} onChange={(e: any) => set('timeIndexOverride', +e.target.value === auto ? null : +e.target.value)}>{SHICHEN.map((s, i) => <option key={i} value={i}>{s}時 {SHICHEN_RANGE[i]}</option>)}</select></label>
    </div>
    <label>子時換日<select value={p.ziRule} onChange={(e: any) => set('ziRule', e.target.value)}><option value="zi23">23:00 換日（晚子時日柱以次日論）</option><option value="zi00">00:00 換日（早晚子時，晚子時日柱不換）</option></select></label>
    <p class="note">{preview}。紫微斗數一律依 iztro 早子／晚子規則排盤；只知時辰不知分鐘時，選時辰即可（以該時辰中點計算八字起運）。</p>
    <p class="note">以下選填，只影響白話解釋的用詞（例如工作怎麼談、感情要不要寫找對象），不會改評分。不填就維持現在的中性寫法。</p>
    <div class="row3 life-fields">
      <label>職業<select value={p.job ?? '未填'} onChange={(e: any) => set('job', e.target.value)}>{JOBS.map((j) => <option key={j} value={j}>{j === '未填' ? '未填（不特別區分）' : j}</option>)}</select></label>
      <label>婚姻狀態<select value={p.marriage ?? '未填'} onChange={(e: any) => set('marriage', e.target.value)}>{MARRIAGES.map((j) => <option key={j} value={j}>{j === '未填' ? '未填（不特別區分）' : j}</option>)}</select></label>
      <label>子女<select value={p.children ?? '未填'} onChange={(e: any) => set('children', e.target.value)}>{CHILDREN.map((j) => <option key={j} value={j}>{j === '未填' ? '未填（不特別區分）' : j}</option>)}</select></label>
    </div>
    <div class="btns">{onCancel && <button type="button" onClick={onCancel}>取消</button>}<button class="primary" type="submit">排盤</button></div>
  </form>;
}
