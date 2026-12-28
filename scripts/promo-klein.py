"""Wandelt die Bilder aus scripts/promo.mjs in WebP um, das Format des Katalogs. Braucht Pillow.
Aufruf: python3 scripts/promo-klein.py <Quellordner> <Zielordner>"""
import sys
from pathlib import Path
from PIL import Image

src, dst = map(Path, sys.argv[1:3])
for f in sorted(src.glob('??/*.png')):
    out = (dst / f.relative_to(src)).with_suffix('.webp')
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.open(f).convert('RGB').save(out, quality=88, method=6)
