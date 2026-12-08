"""Builds the landing images in front/public from the client's mockup.

    python scripts/images/build.py            # everything
    python scripts/images/build.py cards      # cargo-*.jpg only
    python scripts/images/build.py hero       # hero-ruta.jpg only
    python scripts/images/build.py logo       # logo SVGs and favicons (no PDF needed)
    python scripts/images/build.py --pdf path/to/mejoras.pdf

Downloads, the model and intermediate results go to scripts/images/.cache/.
See docs/imagenes-real-esrgan.md for how and why.
"""
import argparse
import sys
from pathlib import Path

from cards import build_cards
from common import DEFAULT_PDF
from hero import build_hero
from logo import build_logo
from mockup import load_mockup


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('target', nargs='?', choices=['all', 'cards', 'hero', 'logo'], default='all')
    parser.add_argument('--pdf', type=Path, default=DEFAULT_PDF, help='mockup PDF (default: mejoras.pdf at the repo root)')
    args = parser.parse_args()

    if args.target in ('all', 'logo'):
        build_logo()
    if args.target == 'logo':
        return

    try:
        mockup = load_mockup(args.pdf)
    except (FileNotFoundError, ValueError) as err:
        sys.exit(f'error: {err}')
    if args.target in ('all', 'cards'):
        build_cards(mockup)
    if args.target in ('all', 'hero'):
        build_hero(mockup)


if __name__ == '__main__':
    main()
