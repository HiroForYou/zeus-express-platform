"""The client's mockup (mejoras.pdf, page 1): extraction and the regions cut from it.

The page holds a single 1024x1536 raster image with the whole landing design baked in.
Boxes are (x0, y0, x1, y1) in that image's pixels.
"""
import hashlib
from pathlib import Path

import cv2
import numpy as np
import pymupdf

from common import cache_path, log, read_image

MOCKUP_SIZE = (1024, 1536)

# Service card photos, inset to skip the rounded corners and the coloured title bar.
CARD_BOXES = {
    'cargo-agricola': (30, 224, 352, 395),
    'cargo-paqueteria': (378, 224, 660, 395),
    'cargo-general': (682, 224, 1000, 386),
}

# Road + truck band under the mockup's header, full width.
HERO_BAND_BOX = (0, 60, 1024, 206)
# Where the baked-in headline sits, relative to the hero band.
HEADLINE_BOX = (30, 0, 610, 132)


def load_mockup(pdf: Path) -> np.ndarray:
    """Returns the page-1 image as BGR, extracting it once per PDF (cached by file content)."""
    if not pdf.exists():
        raise FileNotFoundError(f'mockup PDF not found: {pdf} (pass --pdf)')
    key = hashlib.sha256(pdf.read_bytes()).hexdigest()[:12]
    path = cache_path(f'mockup-page1-{key}.png')
    if not path.exists():
        doc = pymupdf.open(pdf)
        xref = doc[0].get_images()[0][0]
        info = doc.extract_image(xref)
        if (info['width'], info['height']) != MOCKUP_SIZE:
            raise ValueError(f"unexpected mockup size {info['width']}x{info['height']}; boxes need updating")
        path.write_bytes(info['image'])
        log(f'extracted mockup image from {pdf.name}')
    return read_image(path)


def crop(img: np.ndarray, box: tuple[int, int, int, int]) -> np.ndarray:
    x0, y0, x1, y1 = box
    return img[y0:y1, x0:x1].copy()


def remove_headline(band: np.ndarray) -> np.ndarray:
    """Inpaints the headline letters baked into the hero band, leaving the scenery.

    A letter pixel stands out from its neighbourhood: noticeably brighter than the local median
    and unsaturated (white text), or strongly orange (the second headline line).
    """
    x0, y0, x1, y1 = HEADLINE_BOX
    region = band[y0:y1, x0:x1]
    gray = cv2.cvtColor(region, cv2.COLOR_BGR2GRAY)
    local = cv2.medianBlur(gray, 31)
    hsv = cv2.cvtColor(region, cv2.COLOR_BGR2HSV)
    white = ((gray.astype(np.int16) - local.astype(np.int16)) > 28) & (hsv[..., 1] < 90)
    orange = (hsv[..., 0] >= 4) & (hsv[..., 0] <= 22) & (hsv[..., 1] > 130) & (hsv[..., 2] > 160)

    letters = ((white | orange) * 255).astype(np.uint8)
    letters = cv2.morphologyEx(letters, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    letters = cv2.dilate(letters, np.ones((3, 3), np.uint8), iterations=2)

    mask = np.zeros(band.shape[:2], np.uint8)
    mask[y0:y1, x0:x1] = letters
    return cv2.inpaint(band, mask, 5, cv2.INPAINT_TELEA)
