import { chromium } from '@playwright/test';
const BASE = process.env.BASE || 'http://localhost:4173/ziwei-chart/';
const OUT = process.env.OUT || '/workspace/ziwei-chart-shots';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const tab = (t) => pg.locator('nav.tabs button', { hasText: t }).click();
await pg.goto(BASE); await pg.waitForSelector('.fortune');
await pg.evaluate(async () => { await document.fonts.ready; });
const snapTo = async (loc, name, offset = 80) => {
  await loc.scrollIntoViewIfNeeded(); await pg.evaluate((o) => window.scrollBy(0, -o), offset);
  await pg.evaluate(async () => { await document.fonts.ready; }); await pg.waitForTimeout(500);
  await pg.screenshot({ path: `${OUT}/${name}.png` }); console.log('saved', name);
};
// (a) 八字：展開某個「命理依據」後的白話引文
await tab('八字'); await pg.waitForSelector('.pillars, .fine-table'); await pg.waitForTimeout(500);
const open = pg.locator('details.basis > summary');
const n = await open.count(); console.log('basis folds', n);
for (let i = 0; i < Math.min(n, 12); i++) { await open.nth(i).click().catch(() => {}); if (await pg.locator('.cite-bai').count()) break; }
await snapTo(pg.locator('.cite-bai').first(), '17-bazi-quote-translated', 260);
// (b) 細盤：點流月後的即時分析
await pg.locator('.chip', { hasText: '小寒' }).first().click().catch(() => {});
const day = pg.locator('.chip-row .chip').last();
await pg.waitForTimeout(400);
const plain = pg.locator('.plain-block, .plain-lead').first();
await snapTo(plain, '17-fine-click-analysis', 120);
// (c) 紫微：宮位分析
await tab('紫微'); await pg.waitForSelector('.board');
await pg.locator('.cell.ming').click(); await pg.waitForSelector('.sheet');
await pg.waitForTimeout(500);
const body = pg.locator('.sheet-body');
const f = pg.locator('.sheet details.basis > summary');
for (let i = 0; i < Math.min(await f.count(), 6); i++) { await f.nth(i).click().catch(() => {}); if (await pg.locator('.sheet .cite-bai').count()) break; }
await pg.screenshot({ path: `${OUT}/17-palace-analysis-top.png` });
await pg.locator('.sheet .cite-bai').first().scrollIntoViewIfNeeded();
await body.evaluate((e) => { e.scrollTop = Math.max(0, e.scrollTop - 220); });
await pg.waitForTimeout(400);
await pg.screenshot({ path: `${OUT}/17-palace-analysis.png` }); console.log('saved 17-palace-analysis');
console.log('ERRS', JSON.stringify(errs));
await b.close();
