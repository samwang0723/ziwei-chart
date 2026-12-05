export interface Source { key: string; title: string; author: string; era: string; note: string; url?: string; quotable: boolean; }
export const SOURCES: Source[] = [
  { key: 'qs', title: '紫微斗數全書', author: '舊題宋·陳希夷著、明·羅洪先校', era: '明代刊本', note: '收《太微賦》《形性賦》《斗數骨髓賦》《女命骨髓賦》《諸星問答論》及卷二各宮星曜論斷。本站引用原文取自維基文庫公版文本。', url: 'https://zh.wikisource.org/wiki/紫微斗數全書', quotable: true },
  { key: 'qj', title: '紫微斗數全集', author: '舊題陳希夷著', era: '清代刊本', note: '與《全書》並列的傳統斗數典籍，安星與論斷體系大致相同。網路上無可逐字核對的公版全文，本站僅作書目參考，不直接引用其原文。', quotable: false },
  { key: 'wtz', title: '王亭之中州派紫微斗數（《中州派紫微斗數講義》等）', author: '王亭之', era: '當代', note: '現代著作，受著作權保護；本站只以「大意」轉述其方法論（星系、三方四正、祿忌、運限疊併），不引原文。', quotable: false },
  { key: 'dts', title: '滴天髓（闡微本）', author: '舊題京圖撰、劉基注；清·任鐵樵增注', era: '明／清', note: '八字理論經典，論天干性情、衰旺、歲運。引文取自維基文庫《滴天髓闡微》。', url: 'https://zh.wikisource.org/wiki/滴天髓闡微', quotable: true },
  { key: 'zpzq', title: '子平真詮', author: '清·沈孝瞻', era: '清乾隆', note: '以月令定格、論用神成敗救應。引文取自公版排印本（中華典藏網）經繁體轉換。', url: 'https://www.diancang.xyz/xuanxuewushu/zipingzhenquan/', quotable: true },
  { key: 'qtbj', title: '窮通寶鑑（欄江網）', author: '清·余春台編', era: '清', note: '依日干與生月論調候用神。引文取自維基文庫。', url: 'https://zh.wikisource.org/wiki/窮通寶鑑', quotable: true },
  { key: 'smth', title: '三命通會', author: '明·萬民英', era: '明', note: '神煞、納音、空亡、刑沖合害之集大成者。引文取自維基文庫。', url: 'https://zh.wikisource.org/wiki/三命通會', quotable: true },
];
export const srcTitle = (k: string) => '《' + (SOURCES.find((s) => s.key === k)?.title ?? k) + '》';
