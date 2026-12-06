import { chromium } from '@playwright/test';
const BASE = process.env.BASE || 'http://localhost:4174/ziwei-chart/';
const OUT = process.env.OUT || '/workspace/ziwei-chart-shots';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await pg.goto(BASE); await pg.waitForSelector('.fortune');
await pg.evaluate(() => document.fonts.ready);
await pg.waitForTimeout(400);
const keys = await pg.locator('.donuts.five .donut-wrap, .donuts .donut-wrap').allInnerTexts();
console.log('day donuts', keys.map((t) => t.split('\n')[0]).join(' / '));
await pg.screenshot({ path: `${OUT}/27-day-donuts.png`, fullPage: false });
const health = pg.locator('.catcard').filter({ has: pg.locator('.cc-t', { hasText: '健康' }) }).first();
await health.scrollIntoViewIfNeeded();
await pg.waitForTimeout(200);
const htxt = await health.innerText();
console.log('health disclaimer', /不能取代醫療建議/.test(htxt), 'organ', /肝|心|脾胃|肺|腎|作息/.test(htxt));
await health.screenshot({ path: `${OUT}/27-day-health-card.png` });
await pg.locator('.ftabs button', { hasText: '年運' }).click();
await pg.waitForTimeout(800);
await pg.screenshot({ path: `${OUT}/27-year-donuts.png`, fullPage: false });
await pg.locator('.ftabs button', { hasText: '十年' }).click();
await pg.waitForTimeout(1200);
await pg.screenshot({ path: `${OUT}/27-decade-donuts.png`, fullPage: false });
await pg.locator('.tabs button', { hasText: '報告' }).click();
await pg.waitForTimeout(400);
const ty = pg.locator('.rcard, button, .rgrid button').filter({ hasText: '今年' }).first();
if (await ty.count()) {
  await ty.click();
  await pg.waitForTimeout(1000);
  const nav = pg.locator('.trend-nav button', { hasText: '健康' }).first();
  if (await nav.count()) { await nav.click(); await pg.waitForTimeout(400); }
  await pg.screenshot({ path: `${OUT}/27-report-health-trend.png`, fullPage: false });
}
await ctx.close(); await b.close();
if (errs.length) { console.log('ERRS', errs.slice(0, 10).join('\n')); process.exitCode = 1; } else console.log('ok');
