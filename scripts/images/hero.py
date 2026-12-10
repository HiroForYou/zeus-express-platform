"""Hero background (hero-ruta.jpg).

Foreground: the truck + road band of the mockup, headline removed, upscaled 4x.
Background: a CC0 photo of snowy mountains for the sky, the peaks and the left side, recoloured
to match the mockup. Soft masks join both, so the peaks the mockup's header cut off flat melt into
the real ones and only the truck stays fully opaque.

All coordinates below are in mockup pixels; `S` converts them to the 4x canvas.
"""
import hashlib
import urllib.request

import cv2
import numpy as np

from common import (OUT_DIR, bgr_to_lab, cache_path, lab_to_bgr, log, read_image, resize_to_width,
                    to_uint8, write_jpg, write_png)
from mockup import HERO_BAND_BOX, crop, remove_headline
from sr import MODEL_SHA256, SCALE as S, upscale4_natural

OUTPUT_WIDTH = 2560
QUALITY = 82
BAND_BICUBIC_MIX = 0.2

# Sky added above the band so the image fits the hero (~4.5:1) without enlarging the truck.
SKY_ROWS = 80

# "Snowy Annapurna Range - panorama" by Ali Sabbagh, Wikimedia Commons, CC0 1.0.
# Wikimedia only serves thumbnails at its standard widths (3840 is one of them).
BACKGROUND_URL = ('https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/'
                  'Snowy_Annapurna_Range_-_panorama.jpg/3840px-Snowy_Annapurna_Range_-_panorama.jpg')
# Which row of the (width-fitted) photo lands just below the band's top edge.
BACKGROUND_ROW = 0.40

# Mockup regions with mountains only (no truck, no headline): the colour reference.
MOUNTAIN_REFS = [(945, 0, 1024, 60), (560, 0, 635, 40)]  # x0, y0, x1, y1 within the band

# Sky colours, BGR.
SKY_DEEP = np.array([150, 108, 70], np.float32)    # afternoon blue at the top
SKY_PALE = np.array([226, 214, 200], np.float32)   # cool near-white at the horizon
SKY_TOP_TINT = np.array([150, 110, 74], np.float32)
SUN_COLOR = np.array([200, 228, 255], np.float32)
SUN_POS = (986, 14)  # where the mockup's sun is, band coordinates

# Horizontal extent of the truck in the band; the cab starts at x≈640.
TRUCK_X = (632, 942)


def band_x4(mockup: np.ndarray) -> np.ndarray:
    """The hero band without headline, upscaled 4x. Cached by input, so it only reruns on change."""
    band = remove_headline(crop(mockup, HERO_BAND_BOX))
    key = hashlib.sha256(band.tobytes() + f'{BAND_BICUBIC_MIX}{MODEL_SHA256}'.encode()).hexdigest()[:12]
    path = cache_path(f'hero-band-x4-{key}.png')
    if path.exists():
        log('hero band: using cached upscale')
    else:
        log('hero band: upscaling (takes a few minutes on CPU)...')
        write_png(path, upscale4_natural(band, BAND_BICUBIC_MIX))
    return read_image(path).astype(np.float32)


def background_photo(width: int, height: int) -> np.ndarray:
    """The mountain photo fitted to `width`, cropped to `height` rows, as BGR float32."""
    path = cache_path('background-annapurna.jpg')
    img = cv2.imread(str(path)) if path.exists() else None
    if img is None:
        log('downloading background photo...')
        req = urllib.request.Request(BACKGROUND_URL, headers={'User-Agent': 'ZeusExpressImageBuild/1.0'})
        path.write_bytes(urllib.request.urlopen(req, timeout=90).read())
        img = read_image(path)
    img = cv2.resize(img, (width, round(img.shape[0] * width / img.shape[1])), interpolation=cv2.INTER_AREA)
    offset = int(img.shape[0] * BACKGROUND_ROW) - (SKY_ROWS + 8) * S
    offset = int(np.clip(offset, 0, img.shape[0] - height))
    return img[offset:offset + height].astype(np.float32)


def sky_mask(photo: np.ndarray) -> np.ndarray:
    """1 above the photo's mountain crests, 0 on the mountains, with a soft edge.

    Per column, the crest is the first row (from the top) with strong edges after a blur; clouds are
    soft, so they count as sky. A sliding median drops columns where a cloud edge still fired too
    high, and a short erosion keeps real narrow summits.
    """
    h, w = photo.shape[:2]
    gray = cv2.GaussianBlur(cv2.cvtColor(to_uint8(photo), cv2.COLOR_BGR2GRAY), (0, 0), 3).astype(np.float32)
    edge = np.abs(cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=5)) + np.abs(cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=5))
    strong = edge > np.percentile(edge, 93)
    crest = np.where(strong.any(axis=0), strong.argmax(axis=0), h - 1).astype(np.float32)

    win = 151
    padded = np.pad(crest, win // 2, mode='edge')
    median = np.median(np.lib.stride_tricks.sliding_window_view(padded, win), axis=1).astype(np.float32)
    crest = np.maximum(crest, median - 40 * S)
    crest = cv2.erode(crest[None], np.ones((1, 31), np.float32))[0]
    crest = cv2.GaussianBlur(crest[None], (0, 0), 6)[0]

    rows = np.arange(h, dtype=np.float32)[:, None]
    # The sky colour reaches a few px past the crest, so the snow there turns slightly blue (as in
    # the mockup) and no sky pixel near the ridge gets the warm mountain colours.
    return np.clip((crest[None, :] + 5 * S - rows) / (9 * S), 0, 1)


def recolor_mountains(photo: np.ndarray, band: np.ndarray, is_sky: np.ndarray) -> np.ndarray:
    """Transfers the mockup's mountain colours to the photo (LAB mean/std on mountain pixels)."""
    ref = np.concatenate([bgr_to_lab(band[y0 * S:y1 * S, x0 * S:x1 * S]).reshape(-1, 3)
                          for x0, y0, x1, y1 in MOUNTAIN_REFS])
    lab = bgr_to_lab(photo)
    mountains = is_sky < 0.5
    mu_src, sd_src = lab[mountains].mean(0), lab[mountains].std(0) + 1e-3
    mu_ref, sd_ref = ref.mean(0), ref.std(0)
    keep = np.array([0.85, 1.0, 1.0], np.float32)  # keep a bit of the photo's own contrast in L
    return lab_to_bgr((lab - mu_src) * (sd_ref / sd_src * keep + (1 - keep)) + mu_ref)


def paint_sky(photo: np.ndarray) -> np.ndarray:
    """The mockup's gradient colours with the photo's luminance (clouds, any missed peak)."""
    h, w = photo.shape[:2]
    t = (np.clip(np.arange(h, dtype=np.float32)[:, None] / h, 0, 1) ** 0.9)[:, :, None] * np.ones((1, w, 1), np.float32)
    gradient = bgr_to_lab(SKY_DEEP * (1 - t) + SKY_PALE * t)
    gradient[..., 0] = 0.55 * bgr_to_lab(photo)[..., 0] + 0.45 * gradient[..., 0]
    return lab_to_bgr(gradient)


def add_light(img: np.ndarray) -> np.ndarray:
    """Sun glow where the mockup's sun is, and a deeper blue along the very top."""
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    sx, sy = SUN_POS[0] * S, (SKY_ROWS + SUN_POS[1]) * S
    glow = np.exp(-(((xx - sx) / (230 * S)) ** 2 + ((yy - sy) / (95 * S)) ** 2))[..., None]
    img = img * (1 - 0.5 * glow) + SUN_COLOR * 0.5 * glow
    top = np.clip(1 - yy / (SKY_ROWS * S * 0.9), 0, 1)[..., None] ** 1.5
    return img * (1 - 0.45 * top) + SKY_TOP_TINT * 0.45 * top


def truck_mask(band: np.ndarray) -> np.ndarray:
    """1 on the truck. Per column, start inside the body (row 50) and walk up while pixels stay
    white; the mountains behind the roof stop the walk, so the mockup's pale sky never counts."""
    bh, bw = band.shape[:2]
    hsv = cv2.cvtColor(to_uint8(band), cv2.COLOR_BGR2HSV)
    bright = ((hsv[..., 2] > 150) & (hsv[..., 1] < 70)).astype(np.uint8)
    bright = cv2.morphologyEx(bright, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)).astype(bool)
    mask = np.zeros((bh, bw), np.float32)
    start = 50 * S
    for x in range(TRUCK_X[0] * S, TRUCK_X[1] * S):
        col = bright[:start + 1, x]
        if not col[start]:
            continue
        dark = np.where(~col[::-1])[0]  # first non-bright pixel walking up from `start`
        top = start - dark[0] + 1 if len(dark) else 0
        mask[top:, x] = 1
    mask[60 * S:] = 1
    mask[:, :TRUCK_X[0] * S] = 0
    mask[:, TRUCK_X[1] * S:] = 0
    return cv2.GaussianBlur(mask, (0, 0), 1.5)


def band_alpha(band: np.ndarray) -> np.ndarray:
    """Opacity of the band over the background, shape (h, w, 1)."""
    bh, bw = band.shape[:2]
    bx = np.arange(bw, dtype=np.float32) / S
    by = np.arange(bh, dtype=np.float32) / S
    from_left = np.clip((bx - 560) / 110, 0, 1) ** 1.2       # background only on the left
    from_top = np.clip(by / 34, 0, 1) ** 1.3                  # clipped peaks fade into the real ones
    alpha = from_left[None, :] * from_top[:, None]
    alpha = np.maximum(alpha, truck_mask(band) * from_left[None, :])
    # Road and lower hills: kept almost everywhere, fading in from row 80.
    lower = np.clip((by - 80) / 30, 0, 1)[:, None] * np.clip((bx - 330) / 200, 0, 1)[None, :]
    alpha = np.maximum(alpha, lower)
    return cv2.GaussianBlur(alpha, (0, 0), 2)[..., None]


# ---------------------------------------------------------------------------------------------
# Extension below the photo (hero-ruta-ext.jpg)
#
# The web hero puts the service tiles over the lower part of the picture, so the picture has to
# keep going below the road and end in the page background colour. Mirroring the road or stretching
# its last rows looks artificial, so the extension is built the way the real scene would look:
#   1. the ground colours of the photo's lower edge continue downwards (smoothed along x),
#   2. a soft contact shadow sits under the truck,
#   3. banks of fog (noise stretched along x) thicken until the image is the page colour.
# Sizes are fractions of the image width, so it does not depend on the output resolution.
# ---------------------------------------------------------------------------------------------
PAGE_BG = np.array([244, 246, 247], np.float32)        # #f7f6f4 as BGR; the end colour
FOG_TINT = np.array([250, 243, 236], np.float32)       # a touch cooler than the page, for the fog's body
SHADOW_COLOR = np.array([52, 46, 42], np.float32)
EXTENSION = 0.28                  # rows added, as a fraction of the image width
FOG_RISE = 0.5                    # the fog starts this far (fraction of the photo's height) above its lower edge
FOG_FULL = 0.88                   # of the fog's total height: fully opaque from here
FOG_CLOUDINESS = 0.09             # how much the density varies, in density units
TRUCK_FOG_CUT = 0.75              # the fog over the truck is reduced by this much, so it stays crisp
SHADOW_STRENGTH = 0.5
SHADOW_DEPTH = 0.06               # of the extension's height
SHADOW_RISE = 0.03                # how far up into the photo the shadow starts (fraction of the width)
SEAM_ROWS = 0.075                 # last rows of the photo (fraction of the width) that blur out
SEAM_BLUR = 0.012                 # blur radius reached at the photo's last row (fraction of the width)
TRUCK_SEAM_KEEP = 0.9             # under the truck the seam blur is cut by this much, to keep the wheels sharp
GROUND_SMOOTH = (0.02, 0.05, 0.11)  # horizontal blur steps of the ground (fraction of the width)
GROUND_SMOOTH_DEPTH = 0.45        # fraction of the extension over which it reaches the last step
NOISE_SEED = 7


def _noise(h: int, w: int, rng: np.random.Generator, sigma_x: float, sigma_y: float) -> np.ndarray:
    """Zero-mean, unit-variance noise blurred by (sigma_x, sigma_y): wider than tall reads as fog."""
    n = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0, 0), sigmaX=sigma_x, sigmaY=sigma_y)
    return (n - n.mean()) / (n.std() + 1e-6)


def _smoothstep(t: np.ndarray) -> np.ndarray:
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def extend_with_haze(photo: np.ndarray) -> np.ndarray:
    """`photo` (BGR uint8, the finished hero) taller by a ground-and-fog extension.

    The fog begins inside the photo (it rises over the base of the mountains and the road) and keeps
    thickening below it, so there is no seam to hide; it ends in the page colour.
    """
    h, w = photo.shape[:2]
    rows = round(w * EXTENSION)
    total = h + rows
    rng = np.random.default_rng(NOISE_SEED)
    ys = np.arange(total, dtype=np.float32)[:, None]
    xs = np.arange(w, dtype=np.float32)[None, :]

    # Where the truck is (x range from the mockup's truck box): it stays crisp, wheels included.
    x0, x1 = TRUCK_X[0] / 1024 * w, TRUCK_X[1] / 1024 * w
    feather = w * 0.025
    along = _smoothstep((xs - x0) / feather) * _smoothstep((x1 - xs) / feather)  # shape (1, w)

    # The photo's last rows go gradually out of focus, so its detail melts into the smooth ground
    # below instead of ending on a sharp line. Under the truck they stay almost sharp.
    seam = round(w * SEAM_ROWS)
    blurred = cv2.GaussianBlur(photo, (0, 0), sigmaX=w * SEAM_BLUR).astype(np.float32)
    ramp = _smoothstep(np.arange(seam, dtype=np.float32) / (seam - 1))[:, None, None]
    amount = ramp * (1 - TRUCK_SEAM_KEEP * along[..., None])
    body = photo.astype(np.float32)
    body[-seam:] = body[-seam:] * (1 - amount) + blurred[-seam:] * amount

    # The contact shadow starts inside the photo (under the wheels) and reaches, at the photo's last
    # row, exactly the strength it has at the ground's first row: no line where the two meet.
    sh_rows = round(w * SHADOW_RISE)
    sh_ramp = _smoothstep(np.arange(sh_rows, dtype=np.float32) / (sh_rows - 1))[:, None] ** 1.5
    sh_up = (SHADOW_STRENGTH * along * sh_ramp)[..., None]
    body[-sh_rows:] = body[-sh_rows:] * (1 - sh_up) + SHADOW_COLOR * sh_up

    # Ground below the photo. It is born from the photo's own last row (so there is no step at the
    # join) and, going down, is smoothed along x more and more: first the lower edge's detail, then
    # only its broad colours. A faint variation grows in from zero so the ground does not look flat.
    row = blurred[-1:]                                                      # (1, w, 3)
    stack = np.stack([row] + [cv2.GaussianBlur(row, (0, 0), sigmaX=w * s, sigmaY=0.1) for s in GROUND_SMOOTH])[:, 0]
    depth = np.arange(rows, dtype=np.float32) / rows
    pos = np.clip(depth / GROUND_SMOOTH_DEPTH, 0, 1) * (len(stack) - 1)
    lo = np.floor(pos).astype(int)
    hi = np.minimum(lo + 1, len(stack) - 1)
    frac = (pos - lo)[:, None, None]
    ground = stack[lo] * (1 - frac) + stack[hi] * frac                      # (rows, w, 3)
    grow = _smoothstep(depth / 0.25)[:, None, None]
    ground = ground * (1 + 0.05 * grow * _noise(rows, w, rng, w * 0.08, rows * 0.15)[..., None])

    # Contact shadow under the truck.
    below = np.arange(rows, dtype=np.float32)[:, None]
    shadow = (SHADOW_STRENGTH * along * np.exp(-(below / (rows * SHADOW_DEPTH)) ** 1.5))[..., None]
    ground = ground * (1 - shadow) + SHADOW_COLOR * shadow
    img = np.vstack([body, ground])

    # Fog density over the whole picture: 0 above the fog's start, 1 at the bottom.
    start = h - h * FOG_RISE
    v = (ys - start) / (total - start)
    base = _smoothstep(v / FOG_FULL) ** 0.85
    cloud = 0.7 * _noise(total, w, rng, w * 0.10, total * 0.035) + 0.3 * _noise(total, w, rng, w * 0.035, total * 0.02)
    density = np.clip(base + FOG_CLOUDINESS * cloud * np.sin(np.pi * np.clip(base, 0, 1)), 0, 1)
    density = np.maximum(density, _smoothstep((v - FOG_FULL) / (1 - FOG_FULL)))

    # Keep the truck crisp: less fog over it, fading back to full fog just below the photo.
    fade_out = np.clip((h + rows * 0.12 - ys) / (rows * 0.12), 0, 1)
    density = density * (1 - TRUCK_FOG_CUT * along * fade_out)

    fog = FOG_TINT * (1 - base[..., None]) + PAGE_BG * base[..., None]
    return to_uint8(img * (1 - density[..., None]) + fog * density[..., None])


def build_hero(mockup: np.ndarray) -> None:
    band = band_x4(mockup)
    bh, bw = band.shape[:2]
    sky_h = SKY_ROWS * S
    photo = background_photo(bw, sky_h + bh)

    is_sky = sky_mask(photo)
    write_png(cache_path('hero-sky-mask.png'), (is_sky * 255).astype(np.uint8))
    background = recolor_mountains(photo, band, is_sky)
    background = background * (1 - is_sky[..., None]) + paint_sky(photo) * is_sky[..., None]
    background = add_light(background)

    alpha = band_alpha(band)
    canvas = background.copy()
    canvas[sky_h:] = background[sky_h:] * (1 - alpha) + band * alpha
    canvas = to_uint8(canvas)

    final = resize_to_width(canvas, OUTPUT_WIDTH)
    # The plain road photo is only an intermediate; the site uses the extended version.
    write_jpg(cache_path('hero-ruta.jpg'), final, QUALITY)
    write_jpg(cache_path('hero-preview.jpg'), resize_to_width(final, 1600), 85)

    extended = extend_with_haze(final)
    # Written to the cache, not to front/public: the hero the site uses is now supplied by the owner and
    # a rebuild must not overwrite it. Copy this file over front/public/images/hero-ruta-ext.jpg to use it.
    write_jpg(cache_path('hero-ruta-ext.jpg'), extended, QUALITY)
    log(f'hero-ruta-ext.jpg {extended.shape[1]}x{extended.shape[0]} in {cache_path("hero-ruta-ext.jpg")} '
        f'(preview in {cache_path("hero-preview.jpg")})')
