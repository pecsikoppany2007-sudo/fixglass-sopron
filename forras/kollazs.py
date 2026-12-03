"""A Google-fotók előtte–utána kollázsaiból (fent előtte, lent utána, fehér keret) a két fél kivágása."""
import sys, numpy as np, pathlib
from PIL import Image
SRC = pathlib.Path('/mnt/user-data/uploads/Downloads/fixglass-foto'); O = pathlib.Path(__file__).parent / 'kepek'
for n in sys.argv[1:]:
    im = Image.open(SRC / f'fixglass-gm-{n}.jpg').convert('RGB'); a = np.asarray(im.convert('L')).astype(float); h, w = a.shape
    rw = a.mean(1) > 240; cw = a.mean(0) > 240
    t0 = next(i for i in range(h) if not rw[i]); b1 = next(i for i in range(h - 1, 0, -1) if not rw[i])
    c0 = next(i for i in range(w) if not cw[i]); c1 = next(i for i in range(w - 1, 0, -1) if not cw[i])
    mid = [i for i in range(int(h * .4), int(h * .6)) if rw[i]]; m0, m1 = mid[0], mid[-1]
    p = 4  # a kollázs fehér szegélyének maradéka
    im.crop((c0 + p, t0 + p, c1 - p, m0 - p)).save(O / f'teljes-e-{n}.jpg', quality=95)
    im.crop((c0 + p, m1 + 1 + p, c1 - p, b1 - p)).save(O / f'teljes-u-{n}.jpg', quality=95)
    print(n, (c1 - c0 - 2 * p, m0 - t0 - 2 * p), (c1 - c0 - 2 * p, b1 - m1 - 1 - 2 * p))
