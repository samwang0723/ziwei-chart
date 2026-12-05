import type { BaZi, Pillar } from './bazi';
import { tenGod, HIDDEN, changsheng, xingyunOf, zizuoOf, xunkongOf, nayinOf, shenshaOn, relationsBetween, mingGongOf } from './bazi';
import type { MingGongMethod } from './bazi';

export interface FineCol {
  key: string;
  label: string;
  highlight?: boolean;
  age?: number;
  year?: number;
  gan: string; zhi: string; gz: string;
  ganGod: string;
  hidden: string[];
  hiddenGods: string[];
  xingyun: string;
  zizuo: string;
  xunkong: string;
  nayin: string;
  shensha: string[];
}

export function colOf(gz: string, dm: string, label: string, natal: Pillar[], extra?: { highlight?: boolean; age?: number; year?: number }): FineCol {
  const gan = gz[0], zhi = gz[1];
  const hidden = HIDDEN[zhi] || [];
  const pillar: Pillar = { label, gan, zhi, gz, ganGod: tenGod(dm, gan), zhiGods: hidden.map((s) => tenGod(dm, s)), hidden, nayin: nayinOf(gz), dishi: xingyunOf(dm, zhi), xunkong: xunkongOf(gz) };
  return {
    key: label, label, gan, zhi, gz,
    ganGod: label === '日柱' ? '日主' : tenGod(dm, gan),
    hidden, hiddenGods: hidden.map((s) => tenGod(dm, s)),
    xingyun: xingyunOf(dm, zhi),
    zizuo: zizuoOf(gan, zhi),
    xunkong: xunkongOf(gz),
    nayin: nayinOf(gz),
    shensha: natal.length ? shenshaOn(natal, pillar) : [],
    highlight: extra?.highlight, age: extra?.age, year: extra?.year,
  };
}

export function natalCols(bz: BaZi): FineCol[] {
  return bz.pillars.map((p) => ({
    key: p.label, label: p.label, gan: p.gan, zhi: p.zhi, gz: p.gz,
    ganGod: p.ganGod, hidden: p.hidden, hiddenGods: p.zhiGods,
    xingyun: xingyunOf(bz.dayMaster, p.zhi),
    zizuo: zizuoOf(p.gan, p.zhi),
    xunkong: p.xunkong, nayin: p.nayin,
    shensha: bz.shensha.filter((s) => s.pillars.includes(p.label)).map((s) => s.name),
  }));
}

export function extraCols(bz: BaZi, method: MingGongMethod, opts: { yun?: { label: string; gz: string; age?: number; year?: number }; yearGz?: string; year?: number; yearAge?: number; monthGz?: string; dayGz?: string; taiShenMing?: boolean }): FineCol[] {
  const dm = bz.dayMaster, n = bz.pillars, out: FineCol[] = [];
  if (opts.yun) out.push(colOf(opts.yun.gz, dm, opts.yun.label, n, { highlight: true, age: opts.yun.age, year: opts.yun.year }));
  if (opts.yearGz) out.push(colOf(opts.yearGz, dm, '流年', n, { highlight: true, year: opts.year, age: opts.yearAge }));
  if (opts.monthGz) out.push(colOf(opts.monthGz, dm, '流月', n, { highlight: true }));
  if (opts.dayGz) out.push(colOf(opts.dayGz, dm, '流日', n, { highlight: true }));
  if (opts.taiShenMing) {
    out.push(colOf(bz.taiYuan, dm, '胎元', n));
    out.push(colOf(bz.shenGong, dm, '身宮', n));
    out.push(colOf(mingGongOf(bz, method), dm, '命宮', n));
  }
  return out;
}

function fmtGan(r: { type: string; desc: string; members: string[] }) {
  if (r.type === '天干五合') return r.desc.replace('合（化', '合化').replace('）', '');
  return r.desc;
}

export function ganZhiNotes(bz: BaZi, extras: { label: string; gan: string; zhi: string }[]) {
  const gans = [...bz.pillars.map((p) => ({ k: p.label, v: p.gan })), ...extras.map((p) => ({ k: p.label, v: p.gan }))];
  const zhis = [...bz.pillars.map((p) => ({ k: p.label, v: p.zhi })), ...extras.map((p) => ({ k: p.label, v: p.zhi }))];
  const rel = relationsBetween(gans, zhis);
  const names = new Set(extras.map((e) => e.label));
  const hit = rel.filter((r) => r.members.some((m) => names.has(m)));
  const gan = hit.filter((r) => r.type.startsWith('天干')).map((r) => `${fmtGan(r)}（${r.members.join('・')}）`);
  const zhi = hit.filter((r) => !r.type.startsWith('天干')).map((r) => `${r.desc}（${r.members.join('・')}）`);
  return { gan, zhi };
}
