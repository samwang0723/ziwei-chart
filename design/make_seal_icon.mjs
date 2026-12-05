/** Geometric small-seal 命, gold on burgundy, full-bleed. Hand-drawn monoline strokes. */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT_PUB = 'public';

const glyph = (sw) => `
  <g fill="none" stroke="url(#gold)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
    <!-- 亼：入（圓角Λ）＋一（短橫浮在兩腳之間，靠近屋頂下方留出空隙） -->
    <path d="M 116 236 L 256 102 L 396 236"/>
    <path d="M 202 200 L 310 200"/>
    <!-- 口 -->
    <rect x="114" y="292" width="118" height="126" rx="26"/>
    <!-- 卩：右上圓環＋豎筆下垂、末端微向左（跪坐之形） -->
    <rect x="302" y="292" width="108" height="108" rx="30"/>
    <path d="M 302 360 L 302 430 Q 302 444 286 448"/>
  </g>`;

const svgOf = (sw) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="紫微八字">
  <defs>
    <linearGradient id="gold" x1="0.3" y1="0.05" x2="0.75" y2="1">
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

const large = svgOf(40);
const small = svgOf(44);
fs.writeFileSync(path.join(OUT_PUB, 'logo.svg'), large);
fs.writeFileSync(path.join(OUT_PUB, 'favicon.svg'), small);
fs.writeFileSync('design/icons/icon-ming.svg', large);
console.log('wrote svgs');

const b = await chromium.launch();
async function raster(svg, file, size) {
  const ctx = await b.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  await pg.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/width="512" height="512"/, `width="${size}" height="${size}"`)}</body></html>`);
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
