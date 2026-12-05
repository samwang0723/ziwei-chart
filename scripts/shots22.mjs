import { chromium } from '@playwright/test';
const BASE = process.env.BASE || 'http://localhost:4174/ziwei-chart/';
const OUT = process.env.OUT || '/workspace/ziwei-chart-shots';
const b = await chromium.launch();
const errs = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
const pg = await ctx.newPage();
pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await pg.goto(BASE); await pg.waitForSelector('.fortune');
await pg.evaluate(async () => { await document.fonts.ready; });
await pg.locator('.ftabs button', { hasText: '十年' }).click();
await pg.waitForTimeout(700);
// 大限 2024–2033（第五大限 癸亥）
const d = pg.locator('.carousel').first().locator('button', { hasText: '2024' });
if (await d.count()) { await d.first().click(); await pg.waitForTimeout(700); }
await pg.screenshot({ path: `${OUT}/22-decade-2024-top.png`, fullPage: false });
const work = pg.locator('.catcard').filter({ has: pg.locator('.cc-t', { hasText: '工作' }) }).first();
await work.locator('.cc-h').click();
await pg.waitForTimeout(500);
await work.scrollIntoViewIfNeeded();
await work.screenshot({ path: `${OUT}/22-decade-work-card.png` });
console.log('saved 22-decade-work-card', await work.boundingBox());
await pg.screenshot({ path: `${OUT}/22-decade-work-page.png`, fullPage: true });
await ctx.close();
await b.close();
if (errs.length) { console.log('ERRS', errs.slice(0, 20).join('\n')); process.exitCode = 1; } else console.log('ok');
