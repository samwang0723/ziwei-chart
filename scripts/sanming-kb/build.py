#!/usr/bin/env python3
"""
從維基文庫《三命通會》（明・萬民英，公版）產出 src/kb/sanmingRishi.json（六十甲子 日時斷，120 節）。

用法：
  python3 scripts/sanming-kb/build.py --fetch /tmp/sanming-raw      # 先抓 9 卷（zh-hant 顯示）存到目錄
  python3 scripts/sanming-kb/build.py /tmp/sanming-raw --out src/kb/sanmingRishi.json --report /tmp/sanming-report.txt

規則（見 docs/bazi-analysis.md「古籍參照」）：
  * 只收原文，逐字；不改寫、不補字。
  * 句子層級過濾：含「凶、災、夭、孤、貧、疾…」等字的整句丟掉，丟掉處以「……」標示；句內文字一個字都不動。
  * 該日柱條目的第一句（帶「某某日某某時」的那句）被丟掉就整條不收，改用該節的總論。
  * 維基文庫 zh-hant 是由簡體底本轉換，偶有轉換錯字（例：須→鬚、云→雲）；含這類字的句子一併丟掉。
"""
import json, re, sys, os, urllib.request, urllib.parse, argparse

UA = 'ziwei-chart-sanming-kb/1.0 (https://github.com/samwang0723/ziwei-chart; public-domain text research)'
STEMS = '甲乙丙丁戊己庚辛壬癸'
BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
HEAD = re.compile(r'^六([甲乙丙丁戊己庚辛壬癸])日([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])時斷(?:（[^）]*）)?$')
ENTRY_START = re.compile(r'^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]日[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]時')

# 含這些字的整句不收（吉凶斷語中偏嚇人、宿命或涉及人身傷害的字眼）
BLACKLIST = list('死夭孤孝殘疾貧賤凶災禍惡敗病淫娼離損憂窮苦難牢獄亡癆瞽訟障薄懼怕妨絞賊暴虧寡困悲哭淚嫌辱兇')
BLACKLIST += ['血光', '不利', '傷妻', '妻子', '刑傷', '刑妻', '刑獄', '徒流', '破祖', '破財', '目疾', '傷剋', '壽夭']
# zh-hant 轉換常見錯字（簡→繁一對多），含這些字的句子不收
CONV_ARTIFACTS = list('雲鬚幹髮麵製係彙裏隻衹鬥臺徵曆範瞭夸')


def fetch(outdir):
    os.makedirs(outdir, exist_ok=True)
    for i in range(1, 10):
        title = f'三命通會/卷{"一二三四五六七八九"[i-1]}'
        q = urllib.parse.urlencode({'action': 'parse', 'page': title, 'prop': 'text', 'variant': 'zh-hant', 'format': 'json'})
        req = urllib.request.Request('https://zh.wikisource.org/w/api.php?' + q, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            open(os.path.join(outdir, f'{i:02d}.json'), 'wb').write(r.read())
        print('fetched', title)


def parse_sections(indir):
    from bs4 import BeautifulSoup
    out = []
    for i in range(1, 10):
        d = json.load(open(os.path.join(indir, f'{i:02d}.json')))['parse']['text']['*']
        root = BeautifulSoup(d, 'html.parser').select_one('.mw-parser-output')
        cur = None
        for el in root.find_all(recursive=False):
            cls = el.get('class') or []
            if 'mw-heading' in cls:
                t = re.sub(r'\[編輯\]$', '', el.get_text().strip())
                cur = {'卷': i, 'title': t, 'paras': []}
                out.append(cur)
            elif el.name == 'p' and cur is not None:
                txt = re.sub(r'\s+', '', el.get_text())
                if txt:
                    cur['paras'].append(txt)
    return out


def sentences(text):
    return [s for s in re.split(r'(?<=[。])', text) if s]


def is_poem(s):
    parts = re.split(r'[，；]', s.rstrip('。'))
    return len(parts) >= 4 and all(5 <= len(p) <= 7 for p in parts)


def bad(s):
    return any(b in s for b in BLACKLIST) or any(c in s for c in CONV_ARTIFACTS)


def compose(sents):
    """保留的句子逐字相接，被丟掉的以「……」取代（連續只標一次）。第一句被丟掉回傳 None。"""
    if not sents or bad(sents[0]):
        return None
    out, gap = [], False
    for s in sents:
        if bad(s):
            gap = True
            continue
        if gap:
            out.append('……')
            gap = False
        out.append(s)
    if gap:
        out.append('……')
    return ''.join(out)


def build(secs):
    table, stats = {}, {'sections': 0, 'general_ok': 0, 'entries_found': 0, 'entries_ok': 0}
    for sec in secs:
        m = HEAD.match(sec['title'])
        if not m:
            continue
        stem, hour = m.group(1), m.group(2)
        stats['sections'] += 1
        ss = sentences(''.join(sec['paras']))
        gi = next((k for k, s in enumerate(ss) if s.startswith(f'{stem}日{hour}時')), None)
        starts = [k for k, s in enumerate(ss) if ENTRY_START.match(s)]
        item = {'t': sec['title'], 'j': sec['卷']}
        if gi is not None:
            end = next((k for k in starts if k > gi), len(ss))
            g = compose(ss[gi:end])
            if g:
                item['g'] = g
                stats['general_ok'] += 1
        ent = {}
        for n, k in enumerate(starts):
            nxt = starts[n + 1] if n + 1 < len(starts) else len(ss)
            seg = ss[k:nxt]
            if n + 1 == len(starts):  # 最後一條後面接的結尾詩不算條目
                cut = next((x for x, s in enumerate(seg) if x > 0 and is_poem(s)), len(seg))
                seg = seg[:cut]
            day = seg[0][:2]
            if not seg[0].startswith(f'{day}日{hour}時'):
                continue  # 底本抄錯時辰的條目不收
            stats['entries_found'] += 1
            c = compose(seg)
            if c:
                ent[day] = c
                stats['entries_ok'] += 1
        if ent:
            item['e'] = ent
        table[f'{stem}|{hour}'] = item
    return table, stats


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('indir')
    ap.add_argument('--fetch', action='store_true')
    ap.add_argument('--out', default='src/kb/sanmingRishi.json')
    ap.add_argument('--report')
    a = ap.parse_args()
    if a.fetch:
        fetch(a.indir)
        sys.exit(0)
    secs = parse_sections(a.indir)
    table, stats = build(secs)
    json.dump({'source': '三命通會（明・萬民英）卷八、卷九「六甲～六癸日時斷」，維基文庫 zh-hant（公版）', 'items': table}, open(a.out, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(stats, ensure_ascii=False))
    if a.report:
        with open(a.report, 'w') as f:
            for k, v in table.items():
                f.write(f'{k}\t{v}\n')
