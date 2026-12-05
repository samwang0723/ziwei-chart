import { chromium } from '@playwright/test';
const BASE = process.env.BASE || 'http://localhost:4174/ziwei-chart/';
const OUT = process.env.OUT || '/workspace/ziwei-chart-shots';
const b = await chromium.launch();
const errs = [];
async function page(vp, mobile) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto(BASE); await pg.waitForSelector('.fortune');
  await pg.evaluate(async () => { await document.fonts.ready; });
  await pg.waitForTimeout(400);
  return { ctx, pg };
}
const shot = async (pg, n, full = false) => {
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${OUT}/${n}.png`, fullPage: full });
  console.log('saved', n);
};

const { pg, ctx } = await page({ width: 390, height: 844 }, true);
await shot(pg, '21-fortune-today', true);

await pg.locator('.ftabs button', { hasText: '月運' }).click();
await pg.waitForTimeout(600);
await shot(pg, '21-fortune-month', true);

await pg.locator('.ftabs button', { hasText: '年運' }).click();
await pg.waitForTimeout(600);
await shot(pg, '21-fortune-year', true);

await pg.locator('.ftabs button', { hasText: '十年' }).click();
await pg.waitForTimeout(600);
await shot(pg, '21-fortune-decade-current', true);

const dalimBtn = pg.locator('.carousel').first().locator('button', { hasText: '2034' });
await dalimBtn.first().click();
await pg.waitForTimeout(800);
await shot(pg, '21-fortune-dalim-2034', true);

const dayunBtn = pg.locator('p.row-lab', { hasText: '八字大運' }).locator('xpath=following-sibling::div[contains(@class,"carousel")][1]').locator('button', { hasText: '癸丑' });
await dayunBtn.first().click();
await pg.waitForTimeout(800);
await shot(pg, '21-fortune-dayun-2038', true);
await ctx.close();

const desk = await page({ width: 1280, height: 900 }, false);
await desk.pg.locator('.ftabs button', { hasText: '十年' }).click();
await desk.pg.waitForTimeout(400);
await desk.pg.locator('.carousel').first().locator('button', { hasText: '2034' }).first().click();
await desk.pg.waitForTimeout(800);
await shot(desk.pg, '21-fortune-dalim-2034-desktop', true);

await desk.pg.locator('nav.tabs button', { hasText: '報告' }).click();
await desk.pg.waitForTimeout(400);
const next = desk.pg.locator('.rcard', { hasText: '明年' }).first();
await next.click();
await desk.pg.waitForSelector('.trend-card, #trend-財運');
await desk.pg.waitForTimeout(500);
await desk.pg.addStyleTag({ content: 'header, nav.tabs, .app-bar, .topbar { visibility: hidden !important; }' });
const chart = desk.pg.locator('#trend-財運 .trend-chart');
await chart.scrollIntoViewIfNeeded();
await desk.pg.waitForTimeout(200);
await chart.screenshot({ path: `${OUT}/21-trend-wealth.png` });
console.log('saved', '21-trend-wealth');
await desk.pg.locator('#trend-財運').screenshot({ path: `${OUT}/21-trend-wealth-card.png` });
console.log('saved', '21-trend-wealth-card');
await desk.pg.evaluate(() => { document.querySelectorAll('style').forEach((s) => { if (s.textContent && s.textContent.includes('.app-bar')) s.remove(); }); });
await shot(desk.pg, '21-report-nextyear-wealth', true);

await desk.pg.locator('button.back', { hasText: '返回' }).click();
await desk.pg.waitForSelector('.rcard');
await desk.pg.waitForTimeout(300);
const card = desk.pg.locator('.rcard', { hasText: '大限報告' }).first();
await card.click();
await desk.pg.waitForTimeout(500);
const decBtn = desk.pg.locator('.msel button', { hasText: '52' });
if (await decBtn.count()) { await decBtn.first().click(); await desk.pg.waitForTimeout(800); }
await shot(desk.pg, '21-report-dalim-2034', true);
await desk.ctx.close();

await b.close();
if (errs.length) { console.log('ERRS', errs.slice(0, 20).join('\n')); process.exitCode = 1; }
else console.log('ok');
