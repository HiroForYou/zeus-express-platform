"""4x super-resolution with Real-ESRGAN x4plus (ONNX, BSD-3) on CPU.

Model: real_esrgan_x4.onnx from https://huggingface.co/SceneWorks/real-esrgan-onnx, a 1:1 export
of RealESRGAN_x4plus.pth. Input [1, 3, h, w] float32 RGB in [0, 1]; output [1, 3, 4h, 4w].
"""
import hashlib
import urllib.request
from functools import lru_cache

import cv2
import numpy as np
import onnxruntime as ort

from common import cache_path, log

MODEL_URL = 'https://huggingface.co/SceneWorks/real-esrgan-onnx/resolve/main/real_esrgan_x4.onnx'
MODEL_SHA256 = '5c586662929cbc686c1a5c38d9c060dbdb4ea5863a1f7672b8c0761e6b89c033'
SCALE = 4
TILE = 192  # px per tile; memory use stays flat whatever the image size
PAD = 12    # context around each tile, cropped away after inference so tiles leave no seams


def _sha256(path) -> str:
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


@lru_cache(maxsize=1)
def _session() -> ort.InferenceSession:
    path = cache_path('real_esrgan_x4.onnx')
    if not path.exists():
        log('downloading Real-ESRGAN x4 model (~67 MB)...')
        urllib.request.urlretrieve(MODEL_URL, path)
    if _sha256(path) != MODEL_SHA256:
        path.unlink()
        raise RuntimeError('Real-ESRGAN model checksum mismatch; the file was removed, run again')
    return ort.InferenceSession(str(path), providers=['CPUExecutionProvider'])


def upscale4(bgr: np.ndarray) -> np.ndarray:
    """Plain Real-ESRGAN 4x of a BGR uint8 image."""
    sess = _session()
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32) / 255
    h, w = rgb.shape[:2]
    out = np.zeros((h * SCALE, w * SCALE, 3), np.float32)
    for y0 in range(0, h, TILE):
        for x0 in range(0, w, TILE):
            y1, x1 = min(y0 + TILE, h), min(x0 + TILE, w)
            py0, px0 = max(y0 - PAD, 0), max(x0 - PAD, 0)
            py1, px1 = min(y1 + PAD, h), min(x1 + PAD, w)
            tile = rgb[py0:py1, px0:px1].transpose(2, 0, 1)[None]
            res = sess.run(None, {'input': tile})[0][0].transpose(1, 2, 0)
            oy, ox = (y0 - py0) * SCALE, (x0 - px0) * SCALE
            out[y0 * SCALE:y1 * SCALE, x0 * SCALE:x1 * SCALE] = \
                res[oy:oy + (y1 - y0) * SCALE, ox:ox + (x1 - x0) * SCALE]
        log(f'  upscaled rows {y0}-{min(y0 + TILE, h)} of {h}')
    return cv2.cvtColor((np.clip(out, 0, 1) * 255).round().astype(np.uint8), cv2.COLOR_RGB2BGR)


def upscale4_natural(bgr: np.ndarray, bicubic_mix: float) -> np.ndarray:
    """Real-ESRGAN 4x blended with a plain bicubic 4x.

    Real-ESRGAN alone gives skin, fabric and foliage a painted look; mixing in a share of the
    bicubic result keeps some natural texture while edges stay sharp.
    """
    up = upscale4(bgr)
    plain = cv2.resize(bgr, (up.shape[1], up.shape[0]), interpolation=cv2.INTER_CUBIC)
    return cv2.addWeighted(up, 1 - bicubic_mix, plain, bicubic_mix, 0)
