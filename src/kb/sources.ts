export interface Source { key: string; title: string; author: string; era: string; note: string; url?: string; quotable: boolean; }
export const SOURCES: Source[] = [
  { key: 'qs', title: '紫微斗數全書', author: '舊題宋·陳希夷著、明·羅洪先校', era: '明代刊本', note: '收《太微賦》《形性賦》《斗數骨髓賦》《女命骨髓賦》《諸星問答論》及卷二各宮星曜論斷。本站引用原文取自維基文庫公版文本。', url: 'https://zh.wikisource.org/wiki/紫微斗數全書', quotable: true },
  { key: 'qj', title: '紫微斗數全集', author: '舊題陳希夷著', era: '清代刊本', note: '與《全書》並列的傳統斗數典籍，安星與論斷體系大致相同。網路上無可逐字核對的公版全文，本站僅作書目參考，不直接引用其原文。', quotable: false },
  { key: 'wtz', title: '王亭之中州派紫微斗數（《中州派紫微斗數講義》等）', author: '王亭之', era: '當代', note: '現代著作，受著作權保護；本站只以「大意」轉述其方法論（星系、三方四正、祿忌、運限疊併），不引原文。', quotable: false },
  { key: 'dts', title: '滴天髓（闡微本）', author: '舊題京圖撰、劉基注；清·任鐵樵增注', era: '明／清', note: '八字理論經典，論天干性情、衰旺、歲運。引文取自維基文庫《滴天髓闡微》，並採任鐵樵「任氏曰」注語。', url: 'https://zh.wikisource.org/wiki/滴天髓闡微', quotable: true },
  { key: 'zpzq', title: '子平真詮', author: '清·沈孝瞻', era: '清乾隆', note: '以月令定格、論用神成敗救應。引文取自公版排印本（中華典藏網）經繁體轉換。', url: 'https://www.diancang.xyz/xuanxuewushu/zipingzhenquan/', quotable: true },
  { key: 'qtbj', title: '窮通寶鑑（欄江網）', author: '清·余春台編', era: '清', note: '依日干與生月論調候用神。引文取自維基文庫。', url: 'https://zh.wikisource.org/wiki/窮通寶鑑', quotable: true },
  { key: 'yhzp', title: '淵海子平', author: '舊題宋·徐升編、明·楊淙校', era: '宋／明', note: '子平法的源頭之一，論日主、月令、十神與大運歲君。引文取自維基文庫公版。', url: 'https://zh.wikisource.org/wiki/淵海子平', quotable: true },
  { key: 'sftk', title: '神峰通考', author: '明·張楠', era: '明', note: '以病藥、蓋頭、日主旺弱論命，並辨子平諸格之正謬。引文取自維基文庫公版。', url: 'https://zh.wikisource.org/wiki/神峰通考', quotable: true },
  { key: 'mlyy', title: '命理約言', author: '清·陳之遴（素庵）', era: '清初', note: '論格局、用神與行運的教科書式整理。目前找不到可逐字核對的公版電子全文（通行本多經韋千里民國選輯，其校注受著作權保護），本站僅作書目，不直接引用原文。', quotable: false },
  { key: 'lxz', title: '李虛中命書（四庫全書本）', author: '舊題鬼谷子撰、唐·李虛中注', era: '唐（後世輯本）', note: '四庫提要已指出真偽雜出，但議論近古。引文取自維基文庫四庫全書本。', url: 'https://zh.wikisource.org/wiki/李虛中命書_(四庫全書本)', quotable: true },
  { key: 'yzdzj', title: '玉照定真經（四庫全書本）', author: '舊題晉·郭璞撰、張顒注', era: '後世託名', note: '四庫提要以為晚出依託，然文句近珞琭、虛中之遺意。引文取自維基文庫四庫全書本。', url: 'https://zh.wikisource.org/wiki/玉照定真經_(四庫全書本)', quotable: true },
  { key: 'xphh', title: '星平會海', author: '不著撰人', era: '明／清', note: '書目著錄十卷，網路上無可逐字核對的公版全文，本站僅作書目，不直接引用。', quotable: false },
  { key: 'mp', title: '盲派命理（段建業等）', author: '口傳及當代著述', era: '近現代', note: '做功、賓主、體用、象法多為口傳或現代著作，受著作權保護；本站只以大意轉述並註明出處，不抄錄原文。', quotable: false },
  { key: 'tbss', title: '鐵板神算', author: '各家傳本不一', era: '清以來', note: '靠條文對照的數字系統，版本分歧且無可核對的單一公版原文，不宜作為引用依據，故不收。', quotable: false },
  { key: 'sbg', title: '燒餅歌', author: '舊題明·劉基', era: '託名', note: '預言國運的詩歌，與個人八字、紫微命盤無關，故不收。', quotable: false },
  { key: 'smth', title: '三命通會', author: '明·萬民英', era: '明', note: '神煞、納音、空亡、刑沖合害之集大成者。引文取自維基文庫。', url: 'https://zh.wikisource.org/wiki/三命通會', quotable: true },
];
export const srcTitle = (k: string) => '《' + (SOURCES.find((s) => s.key === k)?.title ?? k) + '》';
