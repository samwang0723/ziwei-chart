import { useMemo, useState } from 'preact/hooks';
import { MAIN_CATS, type CatKey, type FortuneResult } from '../lib/fortune';
import { focusDetail, pickFocus, type FocusPick } from '../lib/focusPicks';
import { ScoreLineChart } from './ScoreLineChart';

export type PeriodItem = { id: string; label: string; result: FortuneResult };

const DEFAULT_CATS: CatKey[] = MAIN_CATS;

const DEFAULT_LABEL = (k: CatKey): string => k;

export function ScorePeriodSection({
  items, currentId, cats = DEFAULT_CATS, labelOf = DEFAULT_LABEL, unit, onOpen, uid,
}: {
  items: PeriodItem[];
  currentId?: string;
  cats?: CatKey[];
  labelOf?: (k: CatKey) => string;
  unit: 'year' | 'month';
  onOpen: (id: string) => void;
  uid: string;
}) {
  const [cat, setCat] = useState<CatKey>('總運');
  const activeCat: CatKey = cats.includes(cat) ? cat : (cats[0] ?? '總運');
  const scored = useMemo(() => items.map((it) => {
    const c = it.result.cats.find((x) => x.key === activeCat) ?? it.result.cats[0];
    return { ...it, score: c?.score ?? 50, rating: c?.rating ?? '' };
  }), [items, activeCat]);
  const picks = useMemo(() => pickFocus(scored), [scored]);
  const highIds = picks.highs.map((x) => x.item.id);
  const lowIds = picks.lows.map((x) => x.item.id);
  const unitName = unit === 'year' ? '年' : '月';
  const chartTitle = unit === 'year' ? '十年逐年曲線' : '十二個月曲線';
  return <section class="score-period">
    <div class="score-period-h">
      <h4>{chartTitle}</h4>
      <p class="note">點圖上的點可進入該{unitName}運。曲線只看三合派紫微。</p>
    </div>
    <div class="subtabs" role="tablist" aria-label="曲線類別">
      {cats.map((k) => <button key={k} class={k === activeCat ? 'on' : ''} onClick={() => setCat(k)} aria-pressed={k === activeCat}>{labelOf(k)}</button>)}
    </div>
    <ScoreLineChart
      uid={`${uid}-${activeCat}`}
      points={scored.map((x) => ({ id: x.id, label: x.label, score: x.score, rating: x.rating }))}
      currentId={currentId}
      highIds={highIds}
      lowIds={lowIds}
      onSelect={onOpen}
      xLabel={unit === 'year' ? '年份' : '農曆月份'}
      ariaLabel={`${chartTitle}（${labelOf(activeCat)}）：${scored.map((x) => `${x.label} ${x.score}`).join('，')}`}
    />
    <FocusList unit={unit} cat={activeCat} cats={cats} labelOf={labelOf} picks={picks} onOpen={onOpen} />
  </section>;
}

function FocusList({ unit, cat, cats, labelOf, picks, onOpen }: {
  unit: 'year' | 'month';
  cat: CatKey;
  cats: CatKey[];
  labelOf: (k: CatKey) => string;
  picks: ReturnType<typeof pickFocus<PeriodItem & { score: number; rating: string }>>;
  onOpen: (id: string) => void;
}) {
  const unitName = unit === 'year' ? '年' : '月';
  const highTitle = picks.highs.length > 0 && picks.highs.every((x) => x.item.score < 55)
    ? `相對較穩的${unitName}`
    : `較旺的${unitName}`;
  const lowTitle = picks.lows.length > 0 && picks.lows.every((x) => x.item.score >= 45)
    ? `相對偏低的${unitName}（仍屬平穩）`
    : `較弱的${unitName}`;
  return <div class="focus-sec">
    <h4>重點關注</h4>
    {picks.flat
      ? <p class="note">這段期間各{unitName}的{labelOf(cat)}都接近，沒有特別突出的好{unitName}或弱{unitName}。</p>
      : <>
        {picks.highs.length > 0 && <FocusGroup title={highTitle} side="high" cat={cat} cats={cats} labelOf={labelOf} unit={unit} items={picks.highs} onOpen={onOpen} />}
        {picks.lows.length > 0 && <FocusGroup title={lowTitle} side="low" cat={cat} cats={cats} labelOf={labelOf} unit={unit} items={picks.lows} onOpen={onOpen} />}
      </>}
  </div>;
}

function FocusGroup({ title, side, cat, cats, labelOf, unit, items, onOpen }: {
  title: string;
  side: 'high' | 'low';
  cat: CatKey;
  cats: CatKey[];
  labelOf: (k: CatKey) => string;
  unit: 'year' | 'month';
  items: FocusPick<PeriodItem & { score: number; rating: string }>[];
  onOpen: (id: string) => void;
}) {
  return <div class={`focus-group ${side === 'high' ? 'hi' : 'lo'}`}>
    <h5>{title}</h5>
    {items.map((p) => {
      const d = focusDetail(p.item.result, cat, cats, side);
      const catText = d.cats.length
        ? d.cats.map((c) => `${labelOf(c.key)} ${c.score}（${c.kind}）`).join('、')
        : '各類別差距不大';
      return <article key={p.item.id} class="focus-item">
        <header>
          <div>
            <b>{p.item.label}{unit === 'year' ? '年' : ''}</b>
            <span class="cc-r">{d.rating}・{d.score}</span>
          </div>
          <button type="button" class="focus-go" onClick={() => onOpen(p.item.id)}>看這{unit === 'year' ? '年' : '月'}</button>
        </header>
        <p><small>受影響類別</small>{catText}</p>
        <div class="focus-why">
          <small>紫微要點</small>
          {d.reasons.length
            ? <ul>{d.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
            : <p>這段沒有特別突出的四化或流曜，分數主要來自宮位星曜的整體組合。</p>}
        </div>
        <p><small>建議</small>{d.advice}</p>
      </article>;
    })}
  </div>;
}
