/**
 * App icon: Wikimedia Commons File:命-seal.svg (Ancient Chinese characters
 * project, Shuowen seal 命). Public domain (PD-ancient-script). The glyph
 * path is used as-is; only scaled and centered. Gold fill on a burgundy field with an iOS-style top sheen and edge vignette.
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT_PUB = 'public';
const SRC = 'design/icons/ming-seal-source.svg';

// Path-space bbox of the official <path>, measured in Chromium (getBBox).
const BBOX = { x: 64.02031707763672, y: 766.7455444335938, w: 175.00509643554688, h: 266.30474853515625 };
const TARGET_H = 512 * 0.73; // 70–75% of the icon
const SCALE = TARGET_H / BBOX.h;
const CX = BBOX.x + BBOX.w / 2;
const CY = BBOX.y + BBOX.h / 2;

const src = fs.readFileSync(SRC, 'utf8');
const dm = src.match(/<path[^>]*\sd="([^"]+)"/);
if (!dm) throw new Error('no path in ' + SRC);
const D = dm[1];

const field = `
    <radialGradient id="field" cx="48%" cy="28%" r="88%">
      <stop offset="0" stop-color="#A83340"/>
      <stop offset="0.42" stop-color="#7A1A2A"/>
      <stop offset="0.75" stop-color="#4C0E18"/>
      <stop offset="1" stop-color="#1E0609"/>
    </radialGradient>
    <radialGradient id="sheen" cx="50%" cy="0%" r="70%">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.16"/>
      <stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.04"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="72%">
      <stop offset="0.55" stop-color="#000000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.38"/>
    </radialGradient>
    <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="140" y1="70" x2="380" y2="450">
      <stop offset="0" stop-color="#E3C77E"/>
      <stop offset="0.55" stop-color="#D1B066"/>
      <stop offset="1" stop-color="#C9A45C"/>
    </linearGradient>
    <filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="n"/>
      <feComponentTransfer in="n" result="a"><feFuncA type="linear" slope="0.08"/></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="a" mode="multiply"/>
    </filter>`;

function svgOf({ outline = 0 } = {}) {
  const stroke = outline > 0
    ? ` stroke="url(#gold)" stroke-width="${outline}" stroke-linejoin="round" paint-order="stroke fill"`
    : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="紫微八字">
  <!-- Glyph path from Wikimedia Commons File:命-seal.svg
       (Ancient Chinese characters project, Shuowen seal). Public domain
       (PD-ancient-script). Scaled and centered only; path data is unmodified. -->
  <defs>${field}
  </defs>
  <rect width="512" height="512" fill="url(#field)" filter="url(#grain)"/>
  <rect width="512" height="512" fill="url(#sheen)"/>
  <rect width="512" height="512" fill="url(#vignette)"/>
  <g transform="translate(256 256) scale(${SCALE.toFixed(6)}) translate(${(-CX).toFixed(4)} ${(-CY).toFixed(4)})">
    <path d="${D}" fill="url(#gold)"${stroke}/>
  </g>
</svg>
`;
}

const large = svgOf();
// Favicon: a hairline gold outline in viewBox units, so thin strokes hold at 32px.
// 8px in 512 ≈ 0.5px at 32px, around the already-filled glyph.
const small = svgOf({ outline: 8 });
fs.writeFileSync(path.join(OUT_PUB, 'logo.svg'), large);
fs.writeFileSync(path.join(OUT_PUB, 'favicon.svg'), small);
fs.writeFileSync('design/icons/icon-ming.svg', large);
console.log('wrote svgs', 'scale', SCALE.toFixed(4), 'glyphH', TARGET_H.toFixed(1), 'glyphW', (BBOX.w * SCALE).toFixed(1));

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
// also 32 without outline, for comparison
await raster(large, '/tmp/ming/icon-32-nooutline.png', 32);
await b.close();
console.log('done');
