/**
 * docs/algorithm/ 裡由程式產生的區塊（係數表與示範盤算例）。
 * 區塊寫在 <!-- gen:KEY --> 與 <!-- /gen:KEY --> 之間；scripts/gen-algorithm-docs.mts 改寫，tests/docs-sync.test.ts 檢查沒有落差。
 * 示範盤：合成命盤 1990-03-15 12:00 女（不是任何真人）。
 */
import ENG from '../src/kb/engine.json';
import SCALE from '../src/kb/scoreScale.json';
import { normalizeBirth } from '../src/lib/input';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, ziweiDecades } from '../src/lib/fortune';
import { scorePeriod, buildFrame, placeHua, huaEffects, loadLabel, loadThreshold } from '../src/lib/engine';

const E = ENG as any;
const fmt = (v: unknown): string => Array.isArray(v) ? v.map(fmt).join('、') : typeof v === 'number' ? String(+v.toFixed(4)) : typeof v === 'object' && v ? JSON.stringify(v) : String(v);
const esc = (s: string) => s.replace(/\|/g, '\\|');
/** 平的物件 → 兩欄；值是物件的 → 欄位取聯集 */
export function tbl(obj: Record<string, any>, keyHead = '鍵'): string {
  const ks = Object.keys(obj);
  const nested = ks.length && ks.every((k) => obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k]));
  if (!nested) return [`| ${keyHead} | 值 |`, '|---|---|', ...ks.map((k) => `| ${esc(k)} | ${esc(fmt(obj[k]))} |`)].join('\n');
  const cols = [...new Set(ks.flatMap((k) => Object.keys(obj[k])))];
  return [`| ${keyHead} | ${cols.join(' | ')} |`, `|---|${cols.map(() => '---|').join('')}`, ...ks.map((k) => `| ${esc(k)} | ${cols.map((c) => esc(fmt(obj[k][c] ?? '—'))).join(' | ')} |`)].join('\n');
}
const pick = (o: any, keys: string[]) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const r1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const sg = (x: number) => `${x >= 0 ? '+' : '−'}${r1(Math.abs(x))}`;

// 示範盤
export const DEMO = { y: 1990, m: 3, d: 15, h: 12, mi: 0, g: '女' as const, year: 2026 };
function demo() {
  const nb = normalizeBirth({ calendar: 'solar', year: DEMO.y, month: DEMO.m, day: DEMO.d, hour: DEMO.h, minute: DEMO.mi } as any);
  return { zw: buildZiwei(nb.solarStr, nb.timeIndex, DEMO.g), bz: buildBazi(DEMO.y, DEMO.m, DEMO.d, DEMO.h, DEMO.mi, DEMO.g) };
}

export function renderBlocks(): Record<string, string> {
  const B: Record<string, string> = {};
  // ── 係數表（src/kb/engine.json）
  B['cfg-top'] = tbl({ version: E.version, unit: E.unit, factorCap: E.factorCap });
  B['cfg-layers'] = tbl(E.layers);
  B['cfg-hua'] = tbl({ 點數: E.hua.points, 疊化兩層: E.hua.stack2, 疊化三層: E.hua.stack3 }, '項目') + '\n\n' + tbl({ ...E.hua.relation, 雙祿交馳: E.hua.palaceLu2, 三祿交馳: E.hua.palaceLu3 }, '關係');
  B['cfg-base-major'] = tbl(E.base.major, '廟陷');
  B['cfg-base-misc'] = tbl(pick(E.base, ['majorPts', 'majorNeutral', 'doubleMiaoBonus', 'emptyBorrow', 'scopeW', 'lucky', 'luCun', 'sha', 'huoTan', 'shuangLu']));
  B['cfg-base-relief'] = tbl(E.base.shaRelief);
  B['cfg-base-jia'] = tbl(E.base.jia, '夾');
  B['cfg-base-ring'] = tbl(E.base.ring, '位置');
  B['cfg-base-birth'] = tbl(E.base.birthHua, '生年四化') + '\n\n' + tbl(E.base.birthJi, '生年忌');
  B['cfg-base-patterns'] = tbl(E.base.patterns, '格局');
  B['cfg-flow'] = tbl(E.flowStars, '流曜');
  B['cfg-ji-core'] = tbl(pick(E.ji, ['toPoints', 'standardIn', 'multMin', 'multMax', 'effBand', 'hui', 'sunMoonNuance']));
  B['cfg-ji-bright'] = tbl(E.ji.brightness, '廟陷');
  B['cfg-ji-stars'] = tbl({ ...E.ji.stars, '（其他）': E.ji.defaultStar }, '星曜');
  B['cfg-ji-layer'] = tbl(E.ji.layer, '層級');
  B['cfg-ji-relief'] = tbl(E.ji.relief, '減傷');
  B['cfg-ji-sha'] = tbl({ ...pick(E.ji.sha, ['each', 'cap']), 雙忌: E.ji.stack.雙忌, 三忌: E.ji.stack.三忌 });
  B['cfg-ji-palace'] = tbl(E.ji.palace, '宮位');
  B['cfg-feixing'] = tbl(Object.fromEntries(Object.entries(E.feixing).map(([k, v]) => [k, v])), '飛星規則');
  B['cfg-cats'] = tbl(Object.fromEntries(Object.entries(E.cats).map(([k, v]: any) => [k, v.map(([p, w]: any) => `${p} ×${w}`).join('、')])), '類別');
  B['cfg-route'] = tbl({ w: E.route.w, ...Object.fromEntries(Object.entries(E.route.threePlate).map(([k, v]) => [`threePlate.${k}`, v])), ...Object.fromEntries(Object.entries(E.route.palaces).map(([k, v]: any) => [`palaces.${k}`, v.map(([p, w]: any) => `${p} ×${w}`).join('、')])) });
  B['cfg-kin'] = tbl(E.route.kin);
  B['cfg-misc-route'] = tbl({ 'theme.bodyW': E.theme.bodyW, ...Object.fromEntries(Object.entries(E.quanJi).map(([k, v]) => [`quanJi.${k}`, v])), ...Object.fromEntries(Object.entries(E.shaMing).map(([k, v]) => [`shaMing.${k}`, v])) });
  B['cfg-saturation'] = tbl(E.saturation, '族群');
  B['cfg-spill'] = tbl({ k: E.spill.k, ...Object.fromEntries(Object.entries(E.spill.weights).map(([k, v]) => [`weights.${k}`, v])), 'decade.structW': E.decade.structW });
  B['cfg-axes'] = tbl({ quantile: E.axes.quantile }) + '\n\n' + tbl((SCALE as any).load ?? {}, '層級');
  B['cfg-scale'] = tbl({ ...E.scale, 'κ（scoreScale.json）': (SCALE as any).kappa, 'scoreScale 版本': (SCALE as any).version });
  {
    const st = (SCALE as any).stats as Record<string, [number, number]>;
    const kinds = ['day', 'month', 'year', 'decade']; const cats = [...new Set(Object.keys(st).map((k) => k.split('|')[1]))];
    B['cfg-scale-stats'] = [`| 類別 | ${kinds.map((k) => `${k} μ / σ`).join(' | ')} |`, `|---|${kinds.map(() => '---|').join('')}`,
      ...cats.map((c) => `| ${c} | ${kinds.map((k) => { const v = st[`${k}|${c}|ziwei`]; return v ? `${r1(v[0])} / ${r1(v[1])}` : '—'; }).join(' | ')} |`)].join('\n');
  }
  B['cfg-energy'] = tbl(E.energy);

  // ── 示範盤算例
  const { zw, bz } = demo();
  const yr = fortune(zw, bz, 'year', { year: DEMO.year });
  const date = yr.horoDate;
  const frame = buildFrame(zw, 'year', date);
  const pls = placeHua(frame); const eff = huaEffects(frame, pls);
  const nm = (i: number) => zw.palaces[i].name;
  B['ex-frame'] = `示範盤 ${DEMO.y}-${String(DEMO.m).padStart(2, '0')}-${DEMO.d} ${DEMO.h}:00 ${DEMO.g}（合成，非真人），${DEMO.year} 流年：流年命宮在本命${nm(frame.mingIdx)}，上一層（大限）命宮在本命${nm(frame.upperMing)}${frame.upperMing === frame.mingIdx ? '（流命＝大命，觸發「提升」）' : ''}；計分層：${frame.layers.map((l) => `${l.name}${l.stem}（權重 ${l.weight}${l.silent ? '，只判斷疊化' : ''}）`).join('、')}。`;
  B['ex-placements'] = ['| 層級 | 星 | 化 | 落本命 | 疊化層數 | 權重 | 提升 |', '|---|---|---|---|---|---|---|',
    ...pls.map((p) => `| ${p.layer.name}${p.layer.silent ? '（silent）' : ''} | ${p.star} | ${p.hua} | ${nm(p.at)} | ${p.stackN} | ${p.weight} | ${p.promoted ? '是' : ''} |`)].join('\n');
  B['ex-effects'] = ['| 落點 | 標準點數 | 疊化倍數 | 化忌：強度 mult | 減傷 | 煞 amp | 疊忌 | 層級 lw |', '|---|---|---|---|---|---|---|---|',
    ...[...eff.values()].map((e) => `| ${e.p.id} | ${sg(e.pts)} | ${e.stackMult} | ${e.ji ? e.ji.mult.toFixed(2) : ''} | ${e.ji ? `${e.ji.relief.kind || '—'} ${Math.round(e.ji.relief.frac * 100)}%` : ''} | ${e.ji ? e.ji.amp.toFixed(2) : ''} | ${e.ji ? e.ji.stack : ''} | ${e.ji ? e.ji.lw : ''} |`)].join('\n');
  const tot = yr.cats.find((c) => c.key === '總運')!;
  const grpTable = (c: typeof tot, n = 6) => c.breakdown!.groups.map((g) => [`**${g.title}**：小計 ${sg(g.subtotal)}${g.weight !== 1 ? ` × ${g.weight}` : ''}`, '', '| 點數 | 因子 |', '|---|---|',
    ...g.rows.slice(0, n).map((r) => `| ${sg(r.value)} | ${esc(r.label)} |`), ...(g.rows.length > n ? [`| ${sg(g.rows.slice(n).reduce((a, r) => a + r.value, 0))} | 其餘 ${g.rows.length - n} 項 |`] : [])].join('\n')).join('\n\n');
  B['ex-base'] = (() => { const g = tot.breakdown!.groups.find((x) => x.key === '底盤')!; return ['| 點數 | 底盤因子（總運，已乘宮位權重） |', '|---|---|', ...g.rows.slice(0, 12).map((r) => `| ${sg(r.value)} | ${esc(r.label)} |`), `| ${sg(g.subtotal)} | 小計（${g.rows.length} 項） |`].join('\n'); })();
  B['ex-routing'] = grpTable(tot);
  const ps = scorePeriod(zw, 'year', date, ['總運', '工作', '財運', '愛情', '健康', '家庭']);
  const th = loadThreshold('year'); const ll = loadLabel(ps.axes.g, ps.axes.x, th);
  B['ex-axes'] = `${DEMO.year} 年：吉量 g＝${ps.axes.g.toFixed(2)}、凶量 x＝${ps.axes.x.toFixed(2)}；年運門檻 g ≥ ${th?.g}、x ≥ ${th?.x}；標籤：${ll.kind ?? '無'}。`;
  B['ex-compose-year'] = (() => { const b = tot.breakdown!; return `規則分 ＝ ${b.groups.map((g) => sg(g.subtotal)).join(' ')} ＝ ${r1(b.raw)}；${b.spill ? b.spill.note + `外溢後 ${r1(b.raw + b.spill.delta)}。` : ''}`; })();
  const dec = ziweiDecades(zw).find((d) => d.startYear <= DEMO.year && DEMO.year <= d.endYear)!;
  const dr = fortune(zw, bz, 'decade', { decadeIndex: dec.index });
  const dt = dr.cats.find((c) => c.key === '總運')!;
  B['ex-compose-decade'] = `${dec.startYear}–${dec.endYear} 大限（${dec.gz}）總運：\n\n` + ['| 組 | 小計 | 權重 | 貢獻 |', '|---|---|---|---|', ...dt.breakdown!.groups.map((g) => `| ${g.title} | ${sg(g.subtotal)}${g.avg ? '（平均）' : ''} | ${g.weight} | ${sg(g.subtotal * g.weight)} |`)].join('\n')
    + `\n\n規則分 ${r1(dt.breakdown!.raw)}${dt.breakdown!.spill ? `；${dt.breakdown!.spill.note}外溢後 ${r1(dt.breakdown!.raw + dt.breakdown!.spill.delta)}` : ''}；顯示分 ${dt.score}。\n\n逐年那一組：\n\n` + ['| 年 | 流年分（扣大限層） |', '|---|---|', ...dt.breakdown!.groups.find((g) => g.key === '逐年')!.rows.map((r) => `| ${r.label} | ${sg(r.value)} |`)].join('\n');
  B['ex-scale'] = tot.breakdown!.display.text;
  B['ex-explain'] = ['| 類別 | 顯示分 | 標籤 | 白話好壞比 |', '|---|---|---|---|', ...yr.cats.map((c) => `| ${c.key} | ${c.score} | ${c.label} | ${c.balance} |`)].join('\n');
  return B;
}

const RE = /<!-- gen:([\w-]+) -->[\s\S]*?<!-- \/gen:\1 -->/g;
export function applyBlocks(text: string, B: Record<string, string>): { text: string; missing: string[] } {
  const missing: string[] = [];
  const out = text.replace(RE, (_m, k: string) => { if (!(k in B)) { missing.push(k); return _m; } return `<!-- gen:${k} -->\n${B[k]}\n<!-- /gen:${k} -->`; });
  return { text: out, missing };
}
