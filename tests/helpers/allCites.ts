import * as C from '../../src/lib/analysis/classics';
import { SHENSHA_MEANING, RELATION_MEANING } from '../../src/kb/bazi';
import { ZP_CHAPTER } from '../../src/lib/bazi';
import type { Cite } from '../../src/lib/analysis/types';

const K: any = C.classics;
const STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');

/** 以「資料表」窮舉：畫面上可能出現的古籍引文（不靠抽樣命盤） */
export function allDataDrivenCites(): Cite[] {
  const out: Cite[] = [];
  const push = (xs: Cite[]) => out.push(...xs);
  for (const s of STEMS) for (let m = 1; m <= 12; m++) push(C.qiongtong(s, m, 2));
  for (const s of STEMS) push(C.ditian(s));
  for (const k of Object.keys(K.ditianMisc)) push(C.ditianMisc(k));
  for (const k of Object.keys(K.ditianRen)) push(C.ditianRen(k));
  for (const star of Object.keys(K.starQA)) push(C.starQA(star, 1));
  for (const star of Object.keys(K.mingStar)) {
    push(C.mingGeneral(star, 2));
    for (const kind of ['male', 'female', 'limit'] as const) push(C.mingVerse(star, kind, 2));
    for (const b of BRANCHES) push(C.mingBranch(star, b));
  }
  for (const p of Object.keys(K.palaceStar)) for (const star of Object.keys(K.palaceStar[p].stars)) push(C.palaceStarLines(p, star));
  // 畫面實際會引用的篇章（與 src/lib 的呼叫一致）
  for (const k of [...new Set([...Object.values(ZP_CHAPTER), '四十三、論陽刃', '八、論用神', '論用神', '二十五、論行運', '二十一、論星辰無關格局'])]) push(C.ziping(k, 1));
  for (const k of ['論月令', '論日為主', '論太歲吉凶', '論大運', '正官論']) push(C.yuanhai(k, 1));
  push(C.shenfeng('病藥說', 1));
  for (const m of [...Object.values(SHENSHA_MEANING), ...Object.values(RELATION_MEANING)]) if (m.smth) for (const n of [1, 2]) push(C.sanming(m.smth, n));
  for (const [k, n] of [['論納音', 2], ['論空亡', 2], ['論空亡', 3], ['論天乙貴人', 1]] as const) push(C.sanming(k, n));
  return out;
}
