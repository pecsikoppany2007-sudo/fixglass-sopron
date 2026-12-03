"""A homográfiával igazított pár finomítása sűrű optikai áramlással (nagy ablak, normalizált képeken).
Használat: /tmp/srv/bin/python forras/finom-igazit.py 68 51 37"""
import sys, cv2, numpy as np, pathlib
O = pathlib.Path(__file__).parent / 'igazitott'

def norm(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    g = cv2.createCLAHE(3.0, (8, 8)).apply(g)
    return cv2.GaussianBlur(g, (0, 0), 2.2)

for n in sys.argv[1:]:
    a = cv2.imread(str(O / f'{n}-elotte.jpg')); b = cv2.imread(str(O / f'{n}-utana.jpg'))
    h, w = b.shape[:2]
    # áramlás a "utána" -> "előtte" irányban: minden utána-pixelhez hol van az előtte-pixel
    fl = cv2.calcOpticalFlowFarneback(norm(b), norm(a), None, .5, 5, 45, 6, 7, 1.5, cv2.OPTFLOW_FARNEBACK_GAUSSIAN)
    fl = cv2.GaussianBlur(fl, (0, 0), 18)  # csak sima, nagy léptékű torzítás: a tartalmat nem gyűri
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wa = cv2.remap(a, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    cv2.imwrite(str(O / f'{n}-elotte-f.jpg'), wa, [cv2.IMWRITE_JPEG_QUALITY, 94])
    m = np.linalg.norm(fl, axis=2)
    print(n, 'korrekció medián %.1f px, max %.1f px' % (np.median(m), m.max()))
