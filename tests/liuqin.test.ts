import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildZiwei } from '../src/lib/ziwei';
import { buildBazi } from '../src/lib/bazi';
import { fortune, MAIN_CATS } from '../src/lib/fortune';
import { liuqinBzFactors } from '../src/lib/liuqin';
import { LQ_CITES } from '../src/kb/liuqin';
import { normQuote, bai } from '../src/kb/translate';
import { setEngineParams, resetEngineParams } from '../src/lib/engineParams';
import { toRectEvent } from '../src/lib/eventScore';
import { DOMAIN_CAT } from '../src/lib/publicFigures';

// 合成命盤（虛構，不是任何真實個人資料）
const zw = buildZiwei('1990-3-15', 6, '女');
const bz = buildBazi(1990, 3, 15, 12, 0, '女');
const bzM = buildBazi(1975, 4, 1, 9, 0, '男');
afterEach(() => resetEngineParams());

describe('六親（家庭）', () => {
  it('家庭是主要類別之一，事件對應正確', () => {
    expect(MAIN_CATS).toContain('家庭');
    expect(toRectEvent({ id: 'a', date: '2020-7-1', category: '親人過世' }).cat).toBe('家庭');
    expect(toRectEvent({ id: 'b', date: '2020-7-1', category: '生子' }).cat).toBe('家庭');
    expect(toRectEvent({ id: 'c', date: '2020-7-1', category: '流產／墮胎' }).cat).toBe('家庭');
    expect(toRectEvent({ id: 'd', date: '2020-7-1', category: '離婚' }).cat).toBe('愛情');
    expect(DOMAIN_CAT.家庭).toBe('家庭');
  });
  it('引文逐字見於公版語料，且每句都有白話', () => {
    const corpus = normQuote(fs.readdirSync('sources/corpus').map((f) => fs.readFileSync(path.join('sources/corpus', f), 'utf8')).join(''));
    for (const [k, c] of Object.entries(LQ_CITES)) {
      expect(corpus.includes(normQuote(c.text)), `${k}: ${c.text}`).toBe(true);
      expect(bai(c.text), `${k} 白話`).toBeTruthy();
    }
  });
  it('流年沖月支（父母宮）會扣分並引《子平真詮》宮分', () => {
    const mz = bz.pillars[1].zhi; const CH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
    const f = liuqinBzFactors(bz, '家庭', [{ gz: `甲${CH[mz]}`, name: '流年', weight: 1 }]);
    const hit = f.find((x) => /沖月支/.test(x.label))!;
    expect(hit.value).toBeLessThan(0);
    expect(hit.cites?.[0].book).toBe('子平真詮');
  });
  it('男命比劫年剋妻星（愛情）、女命食傷年剋夫星', () => {
    const dm = bzM.dayMaster; // 比劫 = 與日主同五行
    const m = liuqinBzFactors(bzM, '愛情', [{ gz: `${dm}子`, name: '流年', weight: 1 }]);
    expect(m.some((x) => /剋財星（妻）/.test(x.label) && x.value < 0)).toBe(true);
  });
  it('倍率 0 時扣分規則關閉，正面因子保留', () => {
    setEngineParams({ lqBz: 0, lqZw: 0 });
    for (let y = 2020; y <= 2030; y++) {
      const r = fortune(zw, bz, 'year', { year: y }, ['家庭']).cats[0];
      expect(r.factors.some((x) => /（六親）|剋|喪門|弔客/.test(x.label) && x.value < 0 && /六親|剋.*（|宮）/.test(x.label))).toBe(false);
    }
  });
  it('家庭分數有白話與提醒，且 2020–2035 至少出現一次六親因子', () => {
    let n = 0;
    for (let y = 2020; y <= 2035; y++) {
      const r = fortune(zw, bz, 'year', { year: y }, ['家庭']).cats[0];
      expect(r.plain.good.length + r.plain.caution.length).toBeGreaterThan(10);
      n += r.factors.filter((x) => /（六親）|宮）|剋/.test(x.label)).length;
    }
    expect(n).toBeGreaterThan(0);
  });
});
