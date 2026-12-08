"""Service card photos (cargo-*.jpg), cropped from the mockup and upscaled 4x."""
import numpy as np

from common import OUT_DIR, log, resize_to_width, write_jpg
from mockup import CARD_BOXES, crop
from sr import upscale4_natural

WIDTH = 960        # covers a ~380 px card on 2x screens
QUALITY = 84
BICUBIC_MIX = 0.25


def build_cards(mockup: np.ndarray) -> None:
    for name, box in CARD_BOXES.items():
        log(f'{name}...')
        up = upscale4_natural(crop(mockup, box), BICUBIC_MIX)
        out = resize_to_width(up, WIDTH)
        write_jpg(OUT_DIR / f'{name}.jpg', out, QUALITY)
        log(f'{name}.jpg {out.shape[1]}x{out.shape[0]}')
