/** Geometric small-seal 命, gold on burgundy, full-bleed. Hand-drawn monoline. */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT_PUB = 'public';

// ViewBox 512. Glyph ~72% tall, aspect ~0.655 (File:命-seal.svg).
// Monoline 4–5% of width. Gold gradient is userSpaceOnUse so a straight
// 「一」 (zero-height bbox) still paints.
const SW = 24;       // 24/512 ≈ 4.7%
const SW_SM = 28;    // slightly bolder at 32px favicon

function glyph(sw) {
  const H = 368, W = Math.round(H * 0.655); // 241
  const X0 = (512 - W) / 2, Y0 = (512 - H) / 2;
  const x = (u) => +(X0 + u * W).toFixed(2);
  const y = (v) => +(Y0 + v * H).toFixed(2);

  // 亼: wide peaked 人, long gently outward-bowing diagonals
  const roof = `M ${x(0.015)} ${y(0.445)} Q ${x(0.20)} ${y(0.20)} ${x(0.50)} ${y(0.00)} Q ${x(0.80)} ${y(0.185)} ${x(0.985)} ${y(0.415)}`;

  // 一: short bar high under the apex, clear air above, below, and at the sides
  const bar = `M ${x(0.325)} ${y(0.300)} L ${x(0.640)} ${y(0.300)}`;

  // 口: small, left, mid-height, slightly tall rounded rectangle (not a pill)
  const kx = x(0.155), ky = y(0.450), kw = +(0.268 * W).toFixed(2), kh = +(0.250 * H).toFixed(2);
  const kou = `<rect x="${kx}" y="${ky}" width="${kw}" height="${kh}" rx="12"/>`;

  // 卩: vertical stem with a top that bends right into a taller bowl,
  // long descending stem, slight bottom curl. Bowl sits clearly to the
  // right of 口, with a gap, so the two cannot read as matching “op”.
  const sx = x(0.655);
  const top = y(0.450);
  const jie = [
    // stem + curl
    `M ${sx} ${top}`,
    `L ${x(0.705)} ${y(0.93)}`,
    `Q ${x(0.715)} ${y(0.995)} ${x(0.645)} ${y(0.995)}`,
    // bowl: flatter top, more vertical right side (seal 卩, not a typographic P)
    `M ${sx} ${top}`,
    `C ${x(0.76)} ${y(0.438)} ${x(0.86)} ${y(0.448)} ${x(0.885)} ${y(0.520)}`,
    `C ${x(0.905)} ${y(0.575)} ${x(0.890)} ${y(0.620)} ${x(0.810)} ${y(0.640)}`,
    `C ${x(0.735)} ${y(0.655)} ${x(0.675)} ${y(0.638)} ${sx} ${y(0.615)}`,
  ].join(' ');

  return `
  <g fill="none" stroke="url(#gold)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${roof}"/>
    <path d="${bar}"/>
    ${kou}
    <path d="${jie}"/>
  </g>`;
}

const svgOf = (sw) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="紫微八字">
  <defs>
    <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="140" y1="70" x2="380" y2="450">
      <stop offset="0" stop-color="#E3C77E"/>
      <stop offset="0.55" stop-color="#D1B066"/>
      <stop offset="1" stop-color="#C9A45C"/>
    </linearGradient>
    <radialGradient id="field" cx="50%" cy="40%" r="74%">
      <stop offset="0" stop-color="#7A1A2A"/>
      <stop offset="0.65" stop-color="#6E1424"/>
      <stop offset="1" stop-color="#4C0E18"/>
    </radialGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="n"/>
      <feComponentTransfer in="n" result="a"><feFuncA type="linear" slope="0.08"/></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="a" mode="multiply"/>
    </filter>
  </defs>
  <rect width="512" height="512" fill="url(#field)" filter="url(#grain)"/>
  ${glyph(sw)}
</svg>
`;

const large = svgOf(SW);
const small = svgOf(SW_SM);
fs.writeFileSync(path.join(OUT_PUB, 'logo.svg'), large);
fs.writeFileSync(path.join(OUT_PUB, 'favicon.svg'), small);
fs.writeFileSync('design/icons/icon-ming.svg', large);
console.log('wrote svgs');

const b = await chromium.launch();
async function raster(svg, file, size) {
  const ctx = await b.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const body = svg.replace('<?xml version="1.0" encoding="UTF-8"?>', '').replace(/width="512" height="512"/, `width="${size}" height="${size}"`);
  await pg.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${body}</body></html>`);
  await pg.screenshot({ path: file, omitBackground: true });
  await ctx.close();
}
await raster(large, path.join(OUT_PUB, 'icon-512.png'), 512);
await raster(large, path.join(OUT_PUB, 'icon-192.png'), 192);
await raster(large, path.join(OUT_PUB, 'apple-touch-icon.png'), 180);
await raster(large, path.join(OUT_PUB, 'icon-512-maskable.png'), 512);
await raster(large, path.join(OUT_PUB, 'icon-192-maskable.png'), 192);
await raster(large, '/tmp/ming/icon-512.png', 512);
await raster(small, '/tmp/ming/icon-64.png', 64);
await raster(small, '/tmp/ming/icon-32.png', 32);
await raster(large, '/tmp/ming/icon-64-lg.png', 64);
await b.close();
console.log('done');
