import { chromium } from '@playwright/test';
import fs from 'node:fs';
const OUT = '/workspace/ziwei-chart-shots';
const svgs = Object.fromEntries(['a', 'b', 'c'].map((k) => [k, fs.readFileSync(`design/icons/icon-${k}.svg`, 'utf8')]));
const cur = fs.readFileSync('public/logo.svg', 'utf8');
const b = await chromium.launch();
const pg = await (await b.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })).newPage();
for (const k of ['a', 'b', 'c']) {
  await pg.setContent(`<body style="margin:0">${svgs[k]}</body>`);
  await pg.screenshot({ path: `${OUT}/icon-${k}.png`, clip: { x: 0, y: 0, width: 512, height: 512 } });
}
// preview sheet
const sz = (s, px, r) => `<div style="width:${px}px;height:${px}px;border-radius:${r}%;overflow:hidden;flex:none">${s.replace(/width="512" height="512"/, `width="${px}" height="${px}"`)}</div>`;
const col = (key, title, sub, s) => `<div style="display:flex;flex-direction:column;align-items:center;gap:16px;width:330px">
  ${sz(s, 300, 22.4)}
  <div style="font-size:22px;font-weight:700">${title}</div><div style="font-size:14px;color:#7a6a5c;text-align:center;min-height:38px">${sub}</div>
  <div style="display:flex;gap:18px;align-items:center;background:#fff;padding:12px 18px;border-radius:12px;border:1px solid #e3d6c6">
    ${sz(s, 64, 22.4)}<span style="font-size:11px;color:#999">64px</span>
    ${sz(s, 32, 22.4)}<span style="font-size:11px;color:#999">32px</span>
    ${sz(s, 32, 50)}<span style="font-size:11px;color:#999">圓形</span></div>
  <div style="display:flex;gap:10px;align-items:center;background:#4a2c22;color:#fff;padding:8px 14px;border-radius:10px;width:250px">${sz(s, 28, 50)}<b style="font-size:16px">紫微八字</b></div>
</div>`;
const html = `<body style="margin:0;background:#f7f1e8;font-family:'Noto Sans CJK TC',sans-serif;color:#3a2a22;padding:30px 36px;width:1480px">
<h1 style="margin:0 0 4px;font-size:28px">紫微八字 App Icon 方案</h1><div style="color:#7a6a5c;margin-bottom:22px">左為目前版本，右三為新方案。大圖為 iOS 主畫面圓角呈現；下方分別為 64px、32px（favicon）、圓形與標題列。</div>
<div style="display:flex;gap:40px;align-items:flex-start">
${col('x', '目前', '北斗＋太極＋紫微星（太擠）', cur)}
${col('a', 'A　紫微星・十二宮', '極簡北極星與十二宮環，頂端亮起的一格是命宮', svgs.a)}
${col('b', 'B　太極・金靛', '精煉太極配八段金環，金色線條落在深靛底', svgs.b)}
${col('c', 'C　命字印章', '朱紅印章、陰刻「命」字，像一枚命理師的落款', svgs.c)}
</div></body>`;
const p2 = await (await b.newContext({ viewport: { width: 1560, height: 760 }, deviceScaleFactor: 1 })).newPage();
await p2.setContent(html); await p2.waitForTimeout(300);
await p2.screenshot({ path: `${OUT}/icon-options.png`, fullPage: true });
await b.close(); console.log('rendered');
