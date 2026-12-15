"""Builds every logo file from branding/source/.

  python3 branding/build.py

Needs Google Chrome (to draw the SVGs) and Pillow. The square icons use the mark redrawn on exact numbers
(see glyph_paths); the wide logos are the files in source/ with their glyph swapped for the redrawn one and
their empty edges cut off.
"""
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'branding' / 'source'
OUT = ROOT / 'branding'
WEB = ROOT / 'apps' / 'web' / 'public'
GITHUB = ROOT / '.github'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
INK = '#111111'
WHITE = '#FFFFFF'

# The mark on a 1000 square centred on 500: two hooks turning around the middle (the second is the first
# turned half a turn) and a four-pointed star. Measured from source/mark.svg and made exactly symmetric.
THICK, OUTER, INNER, END = 170, 205, 90, 38
LEFT, TOP, REACH, DROP = 150, 148, 695, 605
STAR, PINCH = 115, 20
TILE, TILE_RADIUS = 940, 98

# Where the glyph sits in source/logo.svg: logo = mark * LOGO_SCALE + LOGO_SHIFT, where the mark is
# source/mark.svg's 768 square (fitted from the points of both files), and that square is 1000 / 768 of ours.
LOGO_SCALE, LOGO_SHIFT = 0.275318 * 768 / 1000, (-24.4746, -8.2098)


def hook():
    x0, y0, x1, y1, t, R, r, c = LEFT, TOP, REACH, DROP, THICK, OUTER, INNER, END
    return (f'M{x0} {y0 + R}A{R} {R} 0 0 1 {x0 + R} {y0}H{x1 - c}A{c} {c} 0 0 1 {x1} {y0 + c}V{y0 + t - c}'
            f'A{c} {c} 0 0 1 {x1 - c} {y0 + t}H{x0 + t + r}A{r} {r} 0 0 0 {x0 + t} {y0 + t + r}V{y1 - c}'
            f'A{c} {c} 0 0 1 {x0 + t - c} {y1}H{x0 + c}A{c} {c} 0 0 1 {x0} {y1 - c}Z')


def glyph_paths():
    a, b, k = 500 - STAR, 500 + STAR, PINCH
    star = f'M500 {a}Q{500 + k} {500 - k} {b} 500Q{500 + k} {500 + k} 500 {b}Q{500 - k} {500 + k} {a} 500Q{500 - k} {500 - k} 500 {a}Z'
    return [hook(), star]


def glyph_group(color, transform=''):
    first, star = glyph_paths()
    attr = f' transform="{transform}"' if transform else ''
    return (f'<g fill="{color}"{attr}><path d="{first}"/><path d="{first}" transform="rotate(180 500 500)"/>'
            f'<path d="{star}"/></g>')


def glyph_svg(color):
    lo, hi = min(LEFT, TOP), 1000 - min(LEFT, TOP)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{lo} {lo} {hi - lo} {hi - lo}">'
            f'{glyph_group(color)}</svg>\n')


def tile_svg(radius=TILE_RADIUS * 1000 / TILE, scale=1000 / TILE):
    """The mark on a full tile. scale is the size of the glyph against the redrawn mark."""
    off = 500 - 500 * scale
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">'
            f'<rect width="1000" height="1000" rx="{radius:g}" fill="{INK}"/>'
            f'{glyph_group(WHITE, f"translate({off:g} {off:g}) scale({scale:g})")}</svg>\n')


def chrome_png(html, width, height, path):
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / 'page.html'
        page.write_text(html, encoding='utf-8')
        args = [CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
                '--allow-file-access-from-files', f'--user-data-dir={tmp}/profile', '--no-first-run',
                f'--window-size={width},{height}', f'--screenshot={path}', page.as_uri()]
        # Headless Chrome now and then never exits after writing the picture.
        for _ in range(3):
            try:
                subprocess.run(args, check=True, capture_output=True, timeout=30)
                break
            except subprocess.TimeoutExpired:
                if Path(path).exists():
                    break
        else:
            raise RuntimeError('Chrome did not draw ' + str(path))
        return Image.open(path).convert('RGBA')


def draw_svg(svg_text, width, height, path):
    """Draws an SVG at exactly width x height (supersampled, then reduced)."""
    big = 4 if max(width, height) <= 512 else 2
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / 'a.svg'
        file.write_text(svg_text, encoding='utf-8')
        html = f'<html><body style="margin:0"><img src="{file.as_uri()}" style="display:block;width:{width * big}px;height:{height * big}px"></body></html>'
        im = chrome_png(html, width * big, height * big, Path(tmp) / 'a.png')
    im = im.resize((width, height), Image.LANCZOS)
    im.save(path, optimize=True)
    return im


def wide_logo(name, color):
    """source/<name> with the redrawn glyph, one color and its empty edges cut off."""
    text = (SRC / name).read_text(encoding='utf-8')
    head, body = text.split('</defs>', 1)
    start = body.index('<g transform="matrix(')
    k, (dx, dy) = LOGO_SCALE, LOGO_SHIFT
    body = glyph_group(color, f'matrix({k:g} 0 0 {k:g} {dx:g} {dy:g})') + body[start:]
    text = re.sub(r'fill="#[0-9a-fA-F]{6}"', f'fill="{color}"', head + '</defs>' + body)
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', text).group(1).split()]
    scale = 4096 / vb[2]
    h = round(vb[3] * scale)
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / 'a.svg'
        file.write_text(text, encoding='utf-8')
        html = f'<html><body style="margin:0"><img src="{file.as_uri()}" style="display:block;width:4096px;height:{h}px"></body></html>'
        im = chrome_png(html, 4096, h, Path(tmp) / 'a.png')
    x0, y0, x1, y1 = im.split()[-1].point(lambda a: 255 if a > 8 else 0).getbbox()
    box = [vb[0] + x0 / scale, vb[1] + y0 / scale, (x1 - x0) / scale, (y1 - y0) / scale]
    text = re.sub(r'viewBox="[^"]+"', 'viewBox="%s"' % ' '.join(f'{v:.3f}' for v in box), text, count=1)
    opening, rest = text.split('>', 1)
    opening = re.sub(r'\s(width|height|zoomAndPan|preserveAspectRatio|version)="[^"]*"', '', opening)
    return opening + '>' + rest, box[2] / box[3]


def render_page(width, height, css, body, path):
    fonts = ROOT / 'apps' / 'web' / 'node_modules' / '@fontsource-variable'
    html = f'''<html><head>
<link rel="stylesheet" href="{(fonts / 'inter' / 'index.css').as_uri()}">
<link rel="stylesheet" href="{(fonts / 'noto-sans-jp' / 'index.css').as_uri()}">
<style>
  body {{ margin:0; width:{width}px; height:{height}px; position:relative; overflow:hidden;
         font-family:'Inter Variable','Noto Sans JP Variable',sans-serif; }}
  .grid {{ position:absolute; inset:0; background-size:48px 48px; }}
  {css}
</style></head><body>{body}</body></html>'''
    with tempfile.TemporaryDirectory() as tmp:
        im = chrome_png(html, width, height, Path(tmp) / 'a.png')
    im.convert('RGB').save(path, optimize=True)


def share_image(width, height, path):
    """The picture shown when a link is shared (and the GitHub social preview)."""
    pad = round(width * 0.075)
    css = f'''body {{ background:#fff; color:{INK}; }}
  .grid {{ background-image:linear-gradient(#0000000a 1px,transparent 1px),linear-gradient(90deg,#0000000a 1px,transparent 1px);
          mask-image:linear-gradient(90deg,transparent 35%,#000); }}
  .glyph {{ position:absolute; right:{-round(height * 0.14)}px; top:50%; transform:translateY(-50%); width:{round(height * 0.86)}px; opacity:.07; }}
  .logo {{ position:absolute; left:{pad}px; top:{pad}px; height:{round(height * 0.1)}px; }}
  .text {{ position:absolute; left:{pad}px; bottom:{pad}px; width:{round(width * 0.8)}px; }}
  h1 {{ margin:0; font-size:{round(height * 0.1)}px; line-height:1.15; font-weight:700; letter-spacing:-0.01em; }}
  p {{ margin:{round(height * 0.035)}px 0 0; font-size:{round(height * 0.042)}px; color:#5c5c5c; font-weight:500; }}'''
    body = f'''<div class="grid"></div><img class="glyph" src="{(OUT / 'glyph.svg').as_uri()}"><img class="logo" src="{(OUT / 'logo.svg').as_uri()}">
<div class="text"><h1>Discordの管理を、<br>AIに頼めるBot</h1>
<p>Ask AI to run your Discord server. Every change is previewed and approved.</p></div>'''
    render_page(width, height, css, body, path)


def bot_banner(width, height, path):
    """The bot's profile banner. Discord puts the avatar over the lower left, so everything sits to the right."""
    u = height / 240
    css = f'''body {{ background:{INK}; color:#fff; }}
  .grid {{ background-image:linear-gradient(#ffffff0d 1px,transparent 1px),linear-gradient(90deg,#ffffff0d 1px,transparent 1px);
          background-size:{round(40 * u)}px {round(40 * u)}px; mask-image:radial-gradient(ellipse at 70% 50%,#000,transparent 75%); }}
  .glyph {{ position:absolute; left:{round(-40 * u)}px; top:50%; transform:translateY(-50%); width:{round(300 * u)}px; opacity:.06; }}
  .text {{ position:absolute; right:{round(48 * u)}px; top:50%; transform:translateY(-50%); text-align:right; }}
  .logo {{ height:{round(34 * u)}px; }}
  p {{ margin:{round(12 * u)}px 0 0; font-size:{round(15 * u)}px; font-weight:500; color:#a3a3a3; }}'''
    body = f'''<div class="grid"></div><img class="glyph" src="{(OUT / 'glyph-white.svg').as_uri()}">
<div class="text"><img class="logo" src="{(OUT / 'logo-white.svg').as_uri()}"><p>Discordの管理を、AIに頼めるBot</p></div>'''
    render_page(width, height, css, body, path)


def main():
    png = OUT / 'png'
    upload = OUT / 'upload'
    for d in (png, upload, WEB / 'brand', GITHUB):
        d.mkdir(parents=True, exist_ok=True)

    tile = tile_svg()
    flat = tile_svg(radius=0)                   # iOS rounds it itself
    discord = tile_svg(radius=0, scale=0.78)    # Discord cuts it to a circle, which would touch the glyph's corners
    maskable = tile_svg(radius=0, scale=0.9)    # Android may cut it to a circle of 80%
    (OUT / 'mark.svg').write_text(tile, encoding='utf-8')
    (OUT / 'glyph.svg').write_text(glyph_svg(INK), encoding='utf-8')
    (OUT / 'glyph-white.svg').write_text(glyph_svg(WHITE), encoding='utf-8')
    ratios = {}
    for name, color in (('logo.svg', INK), ('logo-white.svg', WHITE)):
        text, ratios[name] = wide_logo(name, color)
        (OUT / name).write_text(text, encoding='utf-8')

    for size in (16, 32, 48, 64, 128, 180, 192, 256, 512, 1024):
        draw_svg(tile, size, size, png / f'mark-{size}.png')
    draw_svg(flat, 180, 180, WEB / 'apple-touch-icon.png')
    draw_svg(maskable, 512, 512, WEB / 'icon-maskable-512.png')
    shutil.copy(png / 'mark-192.png', WEB / 'icon-192.png')
    shutil.copy(png / 'mark-512.png', WEB / 'icon-512.png')
    Image.open(png / 'mark-48.png').save(WEB / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)],
                                         append_images=[Image.open(png / 'mark-16.png'), Image.open(png / 'mark-32.png')])
    (WEB / 'favicon.svg').write_text(tile, encoding='utf-8')

    for name in ('logo.svg', 'logo-white.svg'):
        shutil.copy(OUT / name, WEB / 'brand' / name)
    shutil.copy(OUT / 'logo.svg', GITHUB / 'logo.svg')
    shutil.copy(OUT / 'logo-white.svg', GITHUB / 'logo-dark.svg')
    draw_svg((OUT / 'logo.svg').read_text(), round(256 * ratios['logo.svg']), 256, png / 'logo-256h.png')
    draw_svg((OUT / 'logo-white.svg').read_text(), round(256 * ratios['logo-white.svg']), 256, png / 'logo-white-256h.png')

    share_image(1200, 630, WEB / 'og.png')
    share_image(1280, 640, upload / 'github-social-preview-1280x640.png')
    draw_svg(discord, 1024, 1024, upload / 'discord-app-icon-1024.png')
    bot_banner(680, 240, upload / 'discord-bot-banner-680x240.png')
    bot_banner(1360, 480, upload / 'discord-bot-banner-1360x480.png')

    (WEB / 'site.webmanifest').write_text(json.dumps({
        'name': 'CordPilot',
        'short_name': 'CordPilot',
        'start_url': '/dashboard',
        'display': 'standalone',
        'background_color': '#ffffff',
        'theme_color': '#ffffff',
        'icons': [
            {'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
            {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': '/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }, indent=2) + '\n', encoding='utf-8')
    print('done')


if __name__ == '__main__':
    main()
