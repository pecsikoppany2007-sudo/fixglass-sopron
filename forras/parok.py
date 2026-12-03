"""Előtte–utána párok a Google-kollázsokból: két fél kivágása, iCollage felirat kitöltése az utána-képen,
az előtte-kép ráillesztése az utána teljes képkockájára (SIFT homográfia + sima áramlás). Kimenet: forras/par/N-e.jpg, N-u.jpg"""
import sys, cv2, numpy as np, pathlib
SRC = pathlib.Path('/mnt/project-files/fixglass/forras/gmaps'); O = pathlib.Path(__file__).parent / 'par'
def felek(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32); h, w = g.shape
    feher = lambda v, s: (v > 236) & (s < 14)
    rw = feher(g.mean(1), g.std(1)); cw = feher(g.mean(0), g.std(0))
    def sav(f, n):
        a = next(i for i in range(n) if not f[i]); b = next(i for i in range(n - 1, 0, -1) if not f[i]); return a, b
    t, b = sav(rw, h); l, r = sav(cw, w)
    mid = [i for i in range(int(h * .35), int(h * .65)) if rw[i]]
    p = 3
    if mid:
        m0, m1 = mid[0], mid[-1]; return im[t + p:m0 - p, l + p:r - p], im[m1 + 1 + p:b - p, l + p:r - p]
    midc = [i for i in range(int(w * .35), int(w * .65)) if cw[i]]
    if not midc:  # fehér csík nélküli kollázs: a varrat a legnagyobb sorugrás
        d = np.abs(np.diff(g, axis=0)).mean(1); i0 = int(h * .35); k = i0 + int(np.argmax(d[i0:int(h * .65)])) + 1
        return im[t:k - 1, l:r], im[k + 1:b, l:r]
    m0, m1 = midc[0], midc[-1]; return im[t + p:b - p, l + p:m0 - p], im[t + p:b - p, m1 + 1 + p:r - p]
def vizjel(b, seed):
    h, w = b.shape[:2]; y0, x0 = int(h * .84), int(w * .58); reg = b[y0:, x0:]
    v = cv2.cvtColor(reg, cv2.COLOR_BGR2GRAY).astype(np.int16); med = cv2.medianBlur(v.astype(np.uint8), 61).astype(np.int16)
    mk = (((v - med) > 14) | ((med - v) > 12)).astype(np.uint8) * 255
    # csak a feliratot: a nagy, világos foltok a jobb alsó sarokban
    mk = cv2.morphologyEx(mk, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    mk = cv2.dilate(mk, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    fill = cv2.inpaint(reg, mk, 9, cv2.INPAINT_TELEA).astype(np.float32)
    zaj = np.random.default_rng(seed).normal(0, 3.0, fill.shape[:2]).astype(np.float32)[..., None]
    sm = cv2.GaussianBlur(mk.astype(np.float32) / 255, (0, 0), 3)[..., None]
    b = b.copy(); b[y0:, x0:] = np.clip(fill + zaj * sm, 0, 255).astype(np.uint8); return b
def norm(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); g = cv2.createCLAHE(3.0, (8, 8)).apply(g); return cv2.GaussianBlur(g, (0, 0), 2.2)
RATIO, RT = float(sys.argv[1]), float(sys.argv[2])
for n in sys.argv[3:]:
    a, b = felek(cv2.imread(str(SRC / f'fixglass-gm-{int(n):02d}.jpg'))); b = vizjel(b, int(n))
    h, w = b.shape[:2]
    sift = cv2.SIFT_create(8000)
    ka, da = sift.detectAndCompute(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), None); kb, db = sift.detectAndCompute(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), None)
    m = cv2.FlannBasedMatcher({'algorithm': 1, 'trees': 5}, {'checks': 80}).knnMatch(da, db, k=2)
    good = [x for x, y in m if x.distance < RATIO * y.distance]
    pa = np.float32([ka[g.queryIdx].pt for g in good]); pb = np.float32([kb[g.trainIdx].pt for g in good])
    if len(good) < 12:  # jellegtelen üveg: a két fél átméretezve egymásra
        H = np.float64([[w / a.shape[1], 0, 0], [0, h / a.shape[0], 0], [0, 0, 1]]); inl = np.zeros(1)
    else: H, inl = cv2.findHomography(pa, pb, cv2.RANSAC, RT)
    wa = cv2.warpPerspective(a, H, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    valid = cv2.erode(cv2.warpPerspective(np.full(a.shape[:2], 255, np.uint8), H, (w, h)), np.ones((25, 25), np.uint8))
    fl = cv2.calcOpticalFlowFarneback(norm(b), norm(wa), None, .5, 5, 45, 6, 7, 1.5, cv2.OPTFLOW_FARNEBACK_GAUSSIAN)
    fl = cv2.GaussianBlur(fl, (0, 0), 18) * cv2.GaussianBlur(valid.astype(np.float32) / 255, (0, 0), 30)[..., None]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wa = cv2.remap(wa, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    al = cv2.GaussianBlur(valid.astype(np.float32) / 255, (0, 0), 28)[..., None]
    out = (wa * al + b * (1 - al)).astype(np.uint8)
    cv2.imwrite(str(O / f'{n}-e.jpg'), out, [cv2.IMWRITE_JPEG_QUALITY, 96]); cv2.imwrite(str(O / f'{n}-u.jpg'), b, [cv2.IMWRITE_JPEG_QUALITY, 96])
    print(n, 'inlier', int(inl.sum()), '/', len(good), 'fedés %.0f%%' % (valid.mean() / 2.55), 'méret', w, h)
