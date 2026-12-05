"""Generate three logo concepts as self-contained SVGs (glyphs outlined, no font dependency)."""
import math
from fontTools.ttLib import TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

def glyph_path(ch, size, cx, cy, ttc='/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'):
    col = TTCollection(ttc)
    font = next(f for f in col.fonts if 'TC' in f['name'].getDebugName(1))
    gs = font.getGlyphSet(); name = font.getBestCmap()[ord(ch)]
    upm = font['head'].unitsPerEm; s = size / upm
    # CJK glyph box roughly 0..upm wide, descender -120..880 ; centre on the em box
    pen = SVGPathPen(gs, ntos=lambda v: f'{v:.1f}')
    tp = TransformPen(pen, (s, 0, 0, -s, cx - size / 2, cy + size * 0.38))
    gs[name].draw(tp)
    return pen.getCommands()

def arc(cx, cy, r, a0, a1):
    p = lambda a: (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
    x0, y0 = p(a0); x1, y1 = p(a1)
    large = 1 if (a1 - a0) % 360 > 180 else 0
    return f'M{x0:.2f} {y0:.2f} A{r} {r} 0 {large} 1 {x1:.2f} {y1:.2f}'

GOLD = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E3B0"/><stop offset=".55" stop-color="#E2BE7A"/><stop offset="1" stop-color="#B98A45"/></linearGradient>'
BG = '<radialGradient id="bg" cx=".5" cy=".38" r=".85"><stop offset="0" stop-color="#262B63"/><stop offset=".6" stop-color="#151846"/><stop offset="1" stop-color="#0B0D2B"/></radialGradient>'

def svg(body, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">\n<defs>{defs}</defs>\n{body}\n</svg>\n'

# ---------- (a) 紫微星 + 十二宮 ring ----------
def concept_a():
    segs = []
    for i in range(12):
        a0 = -90 - 12 + i * 30 + 3.5   # centred on 12 o'clock for i=0
        a1 = a0 + 30 - 7
        hot = (i == 0)  # 命宮 highlighted
        segs.append(f'<path d="{arc(256,256,186,a0,a1)}" fill="none" stroke="url(#g)" stroke-width="{16 if hot else 11}" stroke-linecap="round" opacity="{1 if hot else .55}"/>')
    star = 'M256 120 Q272 238 352 256 Q272 274 256 392 Q240 274 160 256 Q240 238 256 120 Z'
    body = f'''<rect width="512" height="512" fill="url(#bg)"/>
{''.join(segs)}
<path d="{star}" fill="url(#g)"/>
<circle cx="256" cy="256" r="150" fill="none" stroke="url(#g)" stroke-width="2.5" opacity=".35"/>
<circle cx="256" cy="256" r="11" fill="#151846"/><circle cx="256" cy="256" r="5.5" fill="url(#g)"/>'''
    return svg(body, GOLD + BG)

# ---------- (b) refined taiji, gold on indigo ----------
def concept_b():
    R = 128
    segs = ''.join(f'<path d="{arc(256,256,188,i*45-22.5+6,i*45+22.5-6)}" fill="none" stroke="url(#g)" stroke-width="13" stroke-linecap="round" opacity="{1 if i%2==0 else .5}"/>' for i in range(8))
    h = R / 2
    yang = f'M256 {256-R} A{R} {R} 0 0 1 256 {256+R} A{h} {h} 0 0 1 256 256 A{h} {h} 0 0 0 256 {256-R} Z'
    body = f'''<rect width="512" height="512" fill="url(#bg)"/>
{segs}
<g transform="rotate(-35 256 256)">
<circle cx="256" cy="256" r="{R}" fill="#10133A" stroke="url(#g)" stroke-width="7"/>
<path d="{yang}" fill="url(#g)"/>
<circle cx="256" cy="{256-h}" r="20" fill="url(#g)"/>
<circle cx="256" cy="{256+h}" r="20" fill="#10133A"/>
<circle cx="256" cy="256" r="{R-22}" fill="none" stroke="#10133A" stroke-width="1.6" opacity=".0"/>
</g>'''
    return svg(body, GOLD + BG)

# ---------- (c) 命 seal ----------
def concept_c():
    path = glyph_path("命", 250, 256, 256)
    defs = '''<filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4"/></filter>
<linearGradient id="red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C8372D"/><stop offset="1" stop-color="#9E241E"/></linearGradient>'''
    body = f'''<rect width="512" height="512" fill="#F1E6D0"/>
<g filter="url(#rough)">
<rect x="96" y="96" width="320" height="320" rx="26" fill="url(#red)"/>
<rect x="114" y="114" width="284" height="284" rx="14" fill="none" stroke="#F1E6D0" stroke-width="5" opacity=".92"/>
<path d="{path}" fill="#F1E6D0"/>
</g>'''
    return svg(body, defs)

for name, fn in [('a', concept_a), ('b', concept_b), ('c', concept_c)]:
    open(f'icons/icon-{name}.svg', 'w').write(fn())
print('ok')
