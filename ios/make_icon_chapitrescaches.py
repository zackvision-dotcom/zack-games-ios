"""Chapitres Cachés app icon, vector only (no AI image): cream page, serif title as on the game's cover/brand,
a faint letter grid and one highlighted word stroke. Rendered with Playwright Chromium at 1024x1024 (opaque).
python ios/make_icon_chapitrescaches.py -> ios/ChapitresCaches/Assets.xcassets/AppIcon.appiconset/icon-1024.png"""
import json, os, random
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'ChapitresCaches', 'Assets.xcassets', 'AppIcon.appiconset')
SERIF = "'Palatino Linotype',Palatino,Georgia,'Times New Roman',serif"
random.seed(7)
L = 'ABCDEFGHIJLMNOPRSTUVE'
cells = []
for r in range(9):
    for c in range(10):
        ch = random.choice(L)
        if r == 6 and 1 <= c <= 8: continue
        cells.append(f'<text x="{62 + c * 100}" y="{112 + r * 100}">{ch}</text>')
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><radialGradient id="g" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fbf7ef"/><stop offset="1" stop-color="#e9dfcd"/></radialGradient></defs>
<rect width="1024" height="1024" fill="url(#g)"/>
<g font-family="{SERIF}" font-size="46" fill="#2a2320" fill-opacity=".09" text-anchor="middle" dominant-baseline="central">{''.join(cells)}</g>
<rect x="114" y="664" width="796" height="96" rx="48" fill="#8c1d3a" fill-opacity=".16"/>
<g font-family="{SERIF}" text-anchor="middle" fill="#2a2320">
<text x="512" y="430" font-size="168" font-weight="700">Chapitres</text>
<text x="512" y="610" font-size="176" font-weight="700" font-style="italic" fill="#8c1d3a">Cachés</text>
</g>
<g fill="none" stroke="#c9a24b" stroke-width="7"><path d="M182 248h270M572 248h270"/><path d="M512 220l28 28-28 28-28-28z"/></g>
<circle cx="472" cy="248" r="8" fill="#c9a24b"/><circle cx="552" cy="248" r="8" fill="#c9a24b"/>
<g font-family="{SERIF}" font-size="60" font-weight="700" fill="#8c1d3a" text-anchor="middle" dominant-baseline="central">{''.join(f'<text x="{162 + i * 100}" y="712">{ch}</text>' for i, ch in enumerate('HISTOIRE'))}</g>
</svg>'''
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1024, 'height': 1024})
    pg.set_content('<html><body style="margin:0">' + svg + '</body></html>'); pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(OUT, 'icon-1024.png'), omit_background=False); b.close()
json.dump({"images": [{"filename": "icon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
           "info": {"author": "xcode", "version": 1}}, open(os.path.join(OUT, 'Contents.json'), 'w'), indent=2)
print('ok', OUT)
