/**
 * App icon: Wikimedia Commons File:命-seal.svg (Ancient Chinese characters
 * project, Shuowen seal 命). Public domain (PD-ancient-script). The glyph
 * path is used as-is; only scaled and centered. Slightly boldened bright gold-foil (燙金) fill on a burgundy field with an iOS-style top sheen and edge vignette.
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
    <!-- 燙金（hot-stamped gold foil）：亮香檳金高光 → 亮金 → 深暖金邊，帶一道反光帶。
         objectBoundingBox：字的路徑座標在 y≈767–1033，userSpaceOnUse 的 0–512 座標會落在漸層之外。 -->
    <linearGradient id="gold" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#D9A32E"/>
      <stop offset="0.14" stop-color="#F6CC55"/>
      <stop offset="0.27" stop-color="#FFF3BC"/>
      <stop offset="0.38" stop-color="#FFDF72"/>
      <stop offset="0.52" stop-color="#F2BE3C"/>
      <stop offset="0.66" stop-color="#DDA42B"/>
      <stop offset="0.78" stop-color="#FBE08A"/>
      <stop offset="0.9" stop-color="#E9B53A"/>
      <stop offset="1" stop-color="#C58B1E"/>
    </linearGradient>
    <!-- 壓印感：左上柔和高光（specular）＋下方柔和暗影，讓金字像燙在酒紅紙上的金箔。 -->
    <filter id="foil" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b"/>
      <feSpecularLighting in="b" surfaceScale="2.2" specularConstant="0.55" specularExponent="16" lighting-color="#FFF8DC" result="sp">
        <feDistantLight azimuth="235" elevation="58"/>
      </feSpecularLighting>
      <feComposite in="sp" in2="SourceAlpha" operator="in" result="spc"/>
      <feComposite in="SourceGraphic" in2="spc" operator="arithmetic" k1="0" k2="1" k3="0.45" k4="0" result="lit"/>
      <feDropShadow in="lit" dx="0" dy="3.5" stdDeviation="2.6" flood-color="#160205" flood-opacity="0.62"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="n"/>
      <feComponentTransfer in="n" result="a"><feFuncA type="linear" slope="0.08"/></feComponentTransfer>
      <feBlend in="SourceGraphic" in2="a" mode="multiply"/>
    </filter>`;

// 稍微加粗：沿字形外擴同色描邊（path 座標單位；×1.4035 ≈ 畫面單位），口／卩 的內空仍保持清楚。
const BOLD = 3;
// crisp 版的壓印陰影：往下偏移（512 座標單位）與不透明度。
const SHADOW_DY = +(process.env.SHADOW_DY ?? 4);
const SHADOW_OPACITY = +(process.env.SHADOW_OPACITY ?? 0.5);

function svgOf({ outline = 0, crisp = false } = {}) {
  const sw = BOLD + outline;
  const stroke = sw > 0
    ? ` stroke="url(#gold)" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke fill"`
    : '';
  const T = `translate(256 256) scale(${SCALE.toFixed(6)}) translate(${(-CX).toFixed(4)} ${(-CY).toFixed(4)})`;
  // crisp = true：給網頁內 <img>（標題列 logo）與 favicon 用。WebKit／iOS Safari 會把帶 <filter>
  // 的 SVG 以低解析度算圖，28px 的標題 logo 會糊掉；所以完全不用 filter，改用純向量：
  // 底色不加顆粒濾鏡，金字下方墊一個不模糊、往下偏移的深酒紅字形當壓印陰影。
  const defs = crisp
    ? field.replace(/\n    <!-- 壓印感[\s\S]*?<\/filter>\n    <filter id="grain"[\s\S]*?<\/filter>/, '')
    : field;
  const bg = crisp
    ? '<rect width="512" height="512" fill="url(#field)"/>'
    : '<rect width="512" height="512" fill="url(#field)" filter="url(#grain)"/>';
  const glyph = crisp
    ? `  <g transform="translate(0 ${SHADOW_DY}) ${T}" opacity="${SHADOW_OPACITY}">
    <path d="${D}" fill="#160205" stroke="#160205" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke fill"/>
  </g>
  <g transform="${T}">
    <path d="${D}" fill="url(#gold)"${stroke}/>
  </g>`
    : `  <g filter="url(#foil)" transform="${T}">
    <path d="${D}" fill="url(#gold)"${stroke}/>
  </g>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="紫微八字">
  <!-- Glyph path from Wikimedia Commons File:命-seal.svg
       (Ancient Chinese characters project, Shuowen seal). Public domain
       (PD-ancient-script). Scaled and centered only; path data is unmodified.
       Strokes slightly boldened with a same-colour outline; bright gold-foil gradient.${crisp ? '\n       Crisp variant: no SVG filters (iOS Safari rasterizes filtered SVG at low resolution).' : ''} -->
  <defs>${defs}
  </defs>
  ${bg}
  <rect width="512" height="512" fill="url(#sheen)"/>
  <rect width="512" height="512" fill="url(#vignette)"/>
${glyph}
</svg>
`;
}

const large = svgOf();
// Favicon: a hairline gold outline in viewBox units, so thin strokes hold at 32px.
// 8px in 512 ≈ 0.5px at 32px, around the already-filled glyph.
const small = svgOf({ outline: 8 });
// 網頁內使用的 SVG 一律用無濾鏡的 crisp 版；PNG 圖示由 large（含燙金濾鏡）算圖。
fs.writeFileSync(path.join(OUT_PUB, 'logo.svg'), svgOf({ crisp: true }));
fs.writeFileSync(path.join(OUT_PUB, 'favicon.svg'), svgOf({ outline: 8, crisp: true }));
fs.writeFileSync('design/icons/icon-ming.svg', large);
console.log('wrote svgs', 'scale', SCALE.toFixed(4), 'glyphH', TARGET_H.toFixed(1), 'glyphW', (BBOX.w * SCALE).toFixed(1));

const b = await chromium.launch().catch(() =>
  chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' }));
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
