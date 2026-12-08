"""Zeus Express logo and favicons, rebuilt as vectors from the mockup (mejoras.pdf, page 1).

The mockup only has the logo as ~70 px of raster, so it is redrawn instead of upscaled:
- The mark (navy bar, two orange speed lines, orange blade) is vectorised from the mockup:
  the crop is upscaled with Real-ESRGAN, split by colour and each region simplified to a
  polygon. The resulting points are fixed below (MARK), so the build does not depend on it.
- "ZEUS / EXPRESS" is set in Montserrat Black Italic (SIL OFL), converted to paths, so the SVG
  renders the same without the font installed. Sizes and positions follow the mockup.

Outputs in front/public: images/logo-zeus-express.svg (light backgrounds),
images/logo-zeus-express-light.svg (dark backgrounds), favicon.svg, favicon.ico, apple-touch-icon.png.
"""
import struct
import urllib.request

import pymupdf
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

from common import OUT_DIR, cache_path, log

NAVY = '#0E2C4E'
ORANGE = '#E2520E'
WHITE = '#FFFFFF'

FONT_URL = 'https://github.com/JulietaUla/Montserrat/raw/master/fonts/ttf/Montserrat-BlackItalic.ttf'

# Mark polygons, traced from the mockup (4x crop of x 30-104, y 8-62). Units: px of that crop.
MARK = {
    'bar': (NAVY, [(153, 20), (284, 20), (240, 51), (134, 46)]),
    'line-top': (ORANGE, [(116, 63), (237, 61), (194, 90), (87, 87)]),
    'line-bottom': (ORANGE, [(83, 99), (177, 99), (129, 125), (55, 124)]),
    'blade': (ORANGE, [(277, 45), (221, 124), (142, 195), (17, 197), (181, 112)]),
}
MARK_BOX = (17, 20, 284, 197)  # x0, y0, x1, y1 of the mark

# Word boxes measured on the same 4x crop: left edge, right edge, cap top, baseline.
ZEUS_BOX = (300, 744, 20, 116)
EXPRESS_BOX = (284, 720, 140, 196)
LOGO_WIDTH = 760  # viewBox width; the height follows the mark
TRACKING = -0.02  # gap between letters, as a share of the cap height


def _font() -> TTFont:
    path = cache_path('Montserrat-BlackItalic.ttf')
    if not path.exists():
        log('downloading Montserrat Black Italic (SIL OFL)...')
        req = urllib.request.Request(FONT_URL, headers={'User-Agent': 'ZeusExpressImageBuild/1.0'})
        path.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    return TTFont(str(path))  # raises if the download is not a font


def _word_path(font: TTFont, text: str, box: tuple[int, int, int, int]) -> str:
    """SVG path data for `text`, with cap height and width fitted to the box."""
    left, right, top, baseline = box
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    scale = (baseline - top) / font['OS/2'].sCapHeight
    names = [cmap[ord(ch)] for ch in text]
    advances = [font['hmtx'][n][0] * scale for n in names]
    # The mockup sets both words tight and slightly extended: keep a small fixed gap and
    # stretch the letters horizontally until the word fills its box.
    tracking = TRACKING * (baseline - top)
    natural = sum(advances[:-1]) + glyphs[names[-1]].width * scale + tracking * (len(text) - 1)
    stretch = (right - left) / natural
    pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
    x = left
    for name, adv in zip(names, advances):
        # Font units are y-up; flip onto the baseline.
        glyphs[name].draw(TransformPen(pen, (scale * stretch, 0, 0, -scale, x, baseline)))
        x += (adv + tracking) * stretch
    return pen.getCommands()


def _polygon(points) -> str:
    return 'M' + ' L'.join(f'{x},{y}' for x, y in points) + ' Z'


def _mark_paths(dx: float = 0, dy: float = 0, k: float = 1) -> str:
    out = []
    for color, pts in MARK.values():
        moved = [(round((x - dx) * k, 2), round((y - dy) * k, 2)) for x, y in pts]
        out.append(f'<path fill="{color}" d="{_polygon(moved)}"/>')
    return ''.join(out)


def _logo_svg(font: TTFont, zeus_color: str) -> str:
    x0, y0, _, y1 = MARK_BOX
    pad = 4
    height = y1 - y0 + 2 * pad
    shift = (x0 - pad, y0 - pad)
    zeus = _word_path(font, 'ZEUS', ZEUS_BOX)
    express = _word_path(font, 'EXPRESS', EXPRESS_BOX)
    width = LOGO_WIDTH - shift[0]
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img">'
        f'<title>Zeus Express</title>'
        f'<g transform="translate({-shift[0]} {-shift[1]})">'
        f'{_mark_paths()}'
        f'<path fill="{zeus_color}" d="{zeus}"/>'
        f'<path fill="{ORANGE}" d="{express}"/>'
        f'</g></svg>'
    )


def _favicon_svg() -> str:
    """The mark centred on a white rounded square, readable on light and dark tab bars."""
    x0, y0, x1, y1 = MARK_BOX
    size = 64
    inner = 52
    k = inner / max(x1 - x0, y1 - y0)
    ox = (size - (x1 - x0) * k) / 2
    oy = (size - (y1 - y0) * k) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<rect width="{size}" height="{size}" rx="14" fill="{WHITE}"/>'
        f'<g transform="translate({round(ox, 2)} {round(oy, 2)})">{_mark_paths(x0, y0, k)}</g>'
        f'</svg>'
    )


def _render_png(svg: str, px: int) -> bytes:
    doc = pymupdf.open(stream=svg.encode(), filetype='svg')
    page = doc[0]
    zoom = px / page.rect.width
    return page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=True).tobytes('png')


def _ico(pngs: dict[int, bytes]) -> bytes:
    """ICO container with PNG entries (supported by every current browser and Windows)."""
    header = struct.pack('<HHH', 0, 1, len(pngs))
    entries, data = b'', b''
    offset = 6 + 16 * len(pngs)
    for size, png in sorted(pngs.items()):
        dim = 0 if size >= 256 else size
        entries += struct.pack('<BBBBHHII', dim, dim, 0, 0, 1, 32, len(png), offset)
        data += png
        offset += len(png)
    return header + entries + data


def build_logo() -> None:
    font = _font()
    (OUT_DIR / 'logo-zeus-express.svg').write_text(_logo_svg(font, NAVY), encoding='utf-8')
    (OUT_DIR / 'logo-zeus-express-light.svg').write_text(_logo_svg(font, WHITE), encoding='utf-8')
    favicon = _favicon_svg()
    public = OUT_DIR.parent
    (public / 'favicon.svg').write_text(favicon, encoding='utf-8')
    (public / 'favicon.ico').write_bytes(_ico({s: _render_png(favicon, s) for s in (16, 32, 48)}))
    (public / 'apple-touch-icon.png').write_bytes(_render_png(favicon, 180))
    # Preview of the logo, to review without opening the site.
    cache_path('logo-preview.png').write_bytes(_render_png(_logo_svg(font, NAVY), 1200))
    log('logo: logo-zeus-express(.svg, -light.svg), favicon.svg, favicon.ico, apple-touch-icon.png')
