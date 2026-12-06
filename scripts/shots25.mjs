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
await pg.waitForTimeout(500);
const card = pg.locator('.catcard').filter({ has: pg.locator('.cc-t', { hasText: '財運' }) }).first();
await card.scrollIntoViewIfNeeded();
await pg.waitForTimeout(200);
const txt = await card.innerText();
console.log('has basis', /日魁入財帛|日陀入財帛/.test(txt), 'has diverge factor', /主要是「/.test(txt));
console.log('score', (await card.locator('.cc-h').innerText()).replace(/\n/g, ' '));
await card.screenshot({ path: `${OUT}/25-day-wealth-card.png` });
await pg.screenshot({ path: `${OUT}/25-day-wealth-page.png`, fullPage: false });
// 今年報告 if present
const reportsTab = pg.locator('.tabs button', { hasText: '報告' });
if (await reportsTab.count()) {
  await reportsTab.click();
  await pg.waitForTimeout(400);
  const ty = pg.locator('.rcard, button, .rgrid button').filter({ hasText: '今年' }).first();
  if (await ty.count()) {
    await ty.click();
    await pg.waitForTimeout(800);
    const box = pg.locator('.plain-block, .plain-row').first();
    if (await box.count()) {
      await box.scrollIntoViewIfNeeded();
      await pg.screenshot({ path: `${OUT}/25-report-thisyear.png`, fullPage: false });
      console.log('report shot ok');
    }
  }
}
await ctx.close();
await b.close();
if (errs.length) { console.log('ERRS', errs.slice(0, 20).join('\n')); process.exitCode = 1; } else console.log('ok');
