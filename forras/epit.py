# Fix Glass: a forras/index.src.html-ből megírja a site/index.html-t (képek <picture>-ként, logó, munkák).
# Futtatás: python3 forras/epit.py (előtte eszkozok/kepek.py, utána eszkozok/beallit.py nem kell, a fej megmarad)
import json, pathlib, re, html
R = pathlib.Path(__file__).resolve().parent.parent
S = R / 'site'
src = (R / 'forras' / 'index.src.html').read_text()
cur = (S / 'index.html').read_text()
fej = re.search(r'<!-- fej:.*?<!-- /fej -->\n<!-- korai.*?</script>', cur, re.S).group(0)
szo = (R / 'forras' / 'fixglass-szo.svg').read_text().strip()
szo = szo.replace('<svg ', '<svg class="szo" aria-hidden="true" focusable="false" ').replace('fill="#C4C5C7"', 'fill="currentColor"')
imgs = {}
for f in (S / 'img').glob('*.jpg'):
    m = re.match(r'(.+)-(\d+)\.jpg$', f.name)
    if m: imgs.setdefault(m.group(1), []).append(int(m.group(2)))
def dims(name):
    from PIL import Image
    w = max(imgs[name]); im = Image.open(S / 'img' / f'{name}-{w}.jpg'); return im.size
def pic(name, sizes, alt, mode, cls=''):
    ws = sorted(imgs[name]); W, H = dims(name)
    def ss(ext): return ', '.join(f'img/{name}-{w}.{ext} {w}w' for w in ws)
    mid = [w for w in ws if w >= 1280] or ws
    att = 'fetchpriority="high" decoding="async"' if mode == 'hero' else 'loading="lazy" decoding="async"'
    c = f' class="{cls}"' if cls else ''
    return (f'<picture><source type="image/avif" srcset="{ss("avif")}" sizes="{sizes}">'
            f'<source type="image/webp" srcset="{ss("webp")}" sizes="{sizes}">'
            f'<img{c} src="img/{name}-{mid[0]}.jpg" srcset="{ss("jpg")}" sizes="{sizes}" width="{W}" height="{H}" alt="{html.escape(alt, True)}" {att}></picture>')
def rep(m):
    p = [x.strip() for x in m.group(1).split('|')]
    return pic(p[0], p[1], p[2], p[3])
munkak = json.loads((R / 'forras' / 'munkak.json').read_text())
sin = ''.join(f'<li><button type="button" data-dia="{i}" aria-label="{html.escape(w["cim"][0])}">{pic("utana-"+w["n"], "80px", "", "lazy")}</button></li>' for i, w in enumerate(munkak))
diak = ''.join(f'<div class="dia__kep{" is-on" if i == 0 else ""}" data-i="{i}"><div class="dia__e">{pic("elotte-"+w["n"], "(max-width: 900px) 100vw, 64vw", w["cim"][0] + ", előtte", "lazy")}</div><div class="dia__u">{pic("utana-"+w["n"], "(max-width: 900px) 100vw, 64vw", w["cim"][0] + ", utána", "lazy")}</div></div>' for i, w in enumerate(munkak))
out = src.replace('{{FEJ}}', fej).replace('{{SZO}}', szo).replace('{{SIN}}', sin).replace('{{DIAK}}', diak)
out = re.sub(r'\{\{PIC ([^}]+)\}\}', rep, out)
# telefonon álló kivágás a nyitóképből (muhely-allo-*, a muhely.jpg x 200–1900 sávja), hogy 3x kijelzőn se nagyítson a böngésző
allo = lambda ext: ', '.join(f'img/muhely-allo-{w}.{ext} {w}w' for w in (640, 1280, 1700))
out = out.replace('<div class="hero__kep"><picture>', '<div class="hero__kep"><picture>' + f'<source media="(orientation: portrait)" type="image/avif" srcset="{allo("avif")}" sizes="80vh"><source media="(orientation: portrait)" type="image/webp" srcset="{allo("webp")}" sizes="80vh">', 1)
keszito = re.search(r'<!-- keszito -->.*?<!-- /keszito -->', cur, re.S)
if keszito: out = re.sub(r'<!-- keszito -->.*?<!-- /keszito -->', lambda m: keszito.group(0), out, flags=re.S)
(S / 'index.html').write_text(out)
(S / 'js' / 'munkak.js').write_text('/* Az előtte–utána diák szövegei (forras/munkak.json-ból, az epit.py írja). */\nwindow.MUNKAK = ' + json.dumps([{'cim': w['cim'], 'le': w['le']} for w in munkak], ensure_ascii=False) + ';\n')
print('ok', len(out))

# --- egy csomag: a hat szkript tömörítve egy fájlba (Lighthouse: kevesebb kérés, kisebb JS) ---
import subprocess, hashlib
JS = ['oldal.js', 'szovegek.js', 'munkak.js', 'kit.js', 'main.js', 'reszletek.js', 'uveg.js']
subprocess.run(['npx', 'terser', *[str(S / 'js' / f) for f in JS], '-c', '-m', '-o', str(S / 'js' / 'app.js')], check=True, cwd=str(S.parent))
ver = hashlib.md5((S / 'js' / 'app.js').read_bytes()).hexdigest()[:8]
html = (S / 'index.html').read_text()
html = re.sub(r'<script src="js/(?:oldal|szovegek|munkak|kit|uveg|main|reszletek)\.js[^"]*"( defer)?></script>\n?', '', html)
html = html.replace('</body>', f'<script src="js/app.js?v={ver}" defer></script>\n</body>', 1)
(S / 'index.html').write_text(html)
print('app.js', (S / 'js' / 'app.js').stat().st_size)
