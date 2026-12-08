"""Paths and small image helpers shared by the build scripts."""
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT_DIR = ROOT / 'front' / 'public' / 'images'
CACHE_DIR = HERE / '.cache'  # model, downloads, intermediate results and previews (git-ignored)
DEFAULT_PDF = ROOT / 'mejoras.pdf'


def cache_path(name: str) -> Path:
    CACHE_DIR.mkdir(exist_ok=True)
    return CACHE_DIR / name


def log(msg: str) -> None:
    print(msg, flush=True)


def read_image(path: Path) -> np.ndarray:
    """Reads a BGR uint8 image, failing loudly instead of returning None."""
    img = cv2.imread(str(path))
    if img is None:
        raise FileNotFoundError(f'not an image or missing: {path}')
    return img


def write_png(path: Path, bgr: np.ndarray) -> None:
    cv2.imwrite(str(path), bgr)


def write_jpg(path: Path, bgr: np.ndarray, quality: int) -> None:
    cv2.imwrite(str(path), bgr, [cv2.IMWRITE_JPEG_QUALITY, quality, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])


def resize_to_width(bgr: np.ndarray, width: int) -> np.ndarray:
    """Downscale keeping the aspect ratio (INTER_AREA also smooths upscaling artefacts)."""
    height = round(width * bgr.shape[0] / bgr.shape[1])
    return cv2.resize(bgr, (width, height), interpolation=cv2.INTER_AREA)


def to_uint8(img: np.ndarray) -> np.ndarray:
    return np.clip(img, 0, 255).astype(np.uint8)


def bgr_to_lab(bgr: np.ndarray) -> np.ndarray:
    """BGR (any dtype, 0..255) to OpenCV 8-bit LAB as float32."""
    return cv2.cvtColor(to_uint8(bgr), cv2.COLOR_BGR2LAB).astype(np.float32)


def lab_to_bgr(lab: np.ndarray) -> np.ndarray:
    """OpenCV 8-bit LAB (float) back to BGR float32."""
    return cv2.cvtColor(to_uint8(lab), cv2.COLOR_LAB2BGR).astype(np.float32)
