import { chromium } from '@playwright/test';
import fs from 'fs';
const svg = fs.readFileSync('/workspace/ziwei-chart/public/logo.svg','utf8');
const fav = fs.readFileSync('/workspace/ziwei-chart/public/favicon.svg','utf8');
const tile = (s, px, r=22.4) => `<div style="width:${px}px;height:${px}px;border-radius:${typeof r==='number'?r+'px':r};overflow:hidden;flex:none;box-shadow:0 1px 8px rgba(0,0,0,.18)">${s.replace(/width="512" height="512"/,`width="${px}" height="${px}"`)}</div>`;
const html = `<body style="margin:0;background:#f7f1e8;font-family:'Noto Sans CJK TC','Noto Sans TC',sans-serif;color:#3a2a22;padding:36px 40px;width:980px">
  <h1 style="margin:0 0 4px;font-size:26px">紫微八字　命字印章（定稿 v3）</h1>
  <div style="color:#7a6a5c;margin-bottom:22px;font-size:14px;line-height:1.55">採用維基共享資源《說文》小篆「命」（File:命-seal.svg）原路徑，只做縮放與置中（約佔圖示高度 73%），金色填色、酒紅滿版。32px favicon 另加極細金邊，避免細筆在小尺寸糊掉。</div>
  <div style="display:flex;gap:36px;align-items:flex-start">
    <div style="display:flex;flex-direction:column;align-items:center;gap:12px">
      ${tile(svg, 320, 71)}
      <div style="font-size:13px;color:#7a6a5c">180–512px　iOS 圓角</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:22px">
      <div style="display:flex;gap:20px;align-items:center;background:#fff;padding:14px 18px;border-radius:12px;border:1px solid #e3d6c6">
        ${tile(svg, 64, 14)}
        <div>
          <div style="font-weight:700">64px</div>
          <div style="font-size:12px;color:#7a6a5c">桌面捷徑</div>
        </div>
        ${tile(fav, 32, 7)}
        <div>
          <div style="font-weight:700">32px</div>
          <div style="font-size:12px;color:#7a6a5c">favicon（細金邊）</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:10px;background:#54141c;color:#fff;padding:8px 14px;border-radius:10px;width:320px;box-shadow:0 2px 10px rgba(0,0,0,.15)">
        ${tile(svg, 28, 6)}
        <b style="font-size:16px;letter-spacing:.02em">紫微八字</b>
      </div>
      <div style="font-size:12px;color:#7a6a5c;line-height:1.6;max-width:320px">原字為公眾領域（PD-ancient-script）。說明頁有出處。路徑未經改寫。</div>
    </div>
  </div>
</body>`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1060, height: 560 }, deviceScaleFactor: 2 });
const pg = await ctx.newPage();
await pg.setContent(html);
await pg.evaluate(async () => { await document.fonts.ready; });
await pg.screenshot({ path: '/workspace/ziwei-chart-shots/icon-final-v3.png' });
await b.close();
console.log('preview v3 ok');
