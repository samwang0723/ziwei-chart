import { chromium } from '@playwright/test';
const BASE = process.env.BASE || 'http://localhost:4173/ziwei-chart/';
const OUT = process.env.OUT || '/workspace/ziwei-chart-shots';
const b = await chromium.launch();
const errs = [];
async function run(name, vp, mobile) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto(BASE); await pg.waitForSelector('.fortune');
  await pg.evaluate(async () => { await document.fonts.ready; });
  await pg.locator('nav.tabs button', { hasText: '紫微' }).click(); await pg.waitForSelector('.board');
  // 大限 42-51（癸亥）、流年 2026、流月 十月
  await pg.locator('.tl-row', { hasText: '大限' }).first().locator('button', { hasText: '42-51' }).click();
  const pick = async (row, text) => { const bt = pg.locator('.tl-row', { hasText: row }).first().locator('button', { hasText: text }).first(); if (!(await bt.evaluate((e) => e.classList.contains('on')))) await bt.click(); };
  await pick('流年', '2026'); await pick('流月', '十月');
  await pg.waitForTimeout(500);
  await pg.evaluate(async () => { await document.fonts.ready; });
  const wrap = pg.locator('.chart-wrap, .board').first();
  await pg.locator('.board').scrollIntoViewIfNeeded();
  await pg.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  await pg.locator('.board').screenshot({ path: `${OUT}/${name}-board.png` });
  // 戊午宮內容
  const txt = await pg.locator('.cell', { hasText: '田宅' }).first().locator('.flow').innerText();
  console.log(name, '田宅流曜:', txt.replace(/\n/g, ' '));
  // 流日
  await pg.locator('.tl-row', { hasText: '流日' }).first().locator('button', { hasText: /^12$/ }).click();
  await pg.waitForTimeout(300);
  await pg.locator('.board').screenshot({ path: `${OUT}/${name}-day12-board.png` });
  await ctx.close();
}
await run('19-flow-stars', { width: 390, height: 844 }, true);
await run('19-flow-stars-desktop', { width: 1280, height: 900 }, false);
console.log('ERRS', JSON.stringify(errs));
await b.close();
