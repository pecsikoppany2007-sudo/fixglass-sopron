"""Előtte–utána párok torzítás nélkül (v4.1).
A v4.0 hibája: a homográfia + optikai áramlás meghajlította az előtte-képet, a muapi-szerkesztés pedig 1248 px-en újrarajzolta az utána-képet (kitalált részletek).
Most: eredeti fotók; az utána-képen csak a vízjel helyére kerül a muapi által tisztított rész; az előtte-kép csak eltolás + forgatás + egyenletes nagyítás (hasonlósági transzformáció) az utána képkockájára; közös 3:2 vágás; enyhe, egyforma színkorrekció."""
import sys, cv2, numpy as np, pathlib
D = pathlib.Path(__file__).parent; N = D / 'par' / 'nyers'; K = pathlib.Path(sys.argv[1]); O = D / 'kepek'
sift = cv2.SIFT_create(6000)
def egyez(a, b, arany=.72):
    ka, da = sift.detectAndCompute(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), None); kb, db = sift.detectAndCompute(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), None)
    m = cv2.FlannBasedMatcher({'algorithm': 1, 'trees': 5}, {'checks': 80}).knnMatch(da, db, k=2)
    g = [x for x, y in m if x.distance < arany * y.distance]
    return np.float32([ka[x.queryIdx].pt for x in g]), np.float32([kb[x.trainIdx].pt for x in g])
def vizjel(u, n):
    p = K / f'{n}-u.png'
    k = cv2.imread(str(p))
    if k is None or k.shape[1] != 4992: return u, 0
    k = cv2.resize(k, (u.shape[1], int(k.shape[0] * u.shape[1] / k.shape[1])), interpolation=cv2.INTER_AREA)
    pa, pb = egyez(k, u)
    M, inl = cv2.estimateAffine2D(pa, pb, method=cv2.RANSAC, ransacReprojThreshold=2.0)
    k = cv2.warpAffine(k, M, (u.shape[1], u.shape[0]), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    h, w = u.shape[:2]
    d = cv2.absdiff(cv2.GaussianBlur(u, (0, 0), 2), cv2.GaussianBlur(k, (0, 0), 2)).max(2)
    m = np.zeros((h, w), np.uint8); y0, x0 = int(h * .78), int(w * .58)
    m[y0:, x0:] = (d[y0:, x0:] > 28).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); m = cv2.dilate(m, np.ones((19, 19), np.uint8))
    a = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 5)[..., None]
    return (k * a + u * (1 - a)).astype(np.uint8), int((m > 0).sum())
def hasonlo(e, u):
    pa, pb = egyez(e, u)
    M, inl = cv2.estimateAffinePartial2D(pa, pb, method=cv2.RANSAC, ransacReprojThreshold=4.0, maxIters=20000)
    h, w = u.shape[:2]
    we = cv2.warpAffine(e, M, (w, h), flags=cv2.INTER_LANCZOS4)
    v = cv2.warpAffine(np.full(e.shape[:2], 255, np.uint8), M, (w, h), flags=cv2.INTER_NEAREST)
    s = float(np.sqrt(abs(np.linalg.det(M[:, :2])))); r = float(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
    return we, v, f'inlier {int(inl.sum())}/{len(pa)} nagyítás {s:.3f} forgatás {r:.2f}°'
def keret32(v, bias=(0.5, 0.5)):
    vv = cv2.erode(v, np.ones((7, 7), np.uint8)) > 127; k = 4
    s = vv[::k, ::k].astype(np.int32); ii = np.pad(s.cumsum(0).cumsum(1), ((1, 0), (1, 0))); H, W = s.shape
    for sc in np.arange(1.0, .4, -.005):
        rw = int(min(W, H * 1.5) * sc); rh = int(rw / 1.5); best = None
        for y in range(0, H - rh + 1):
            for x in range(0, W - rw + 1):
                if ii[y + rh, x + rw] - ii[y, x + rw] - ii[y + rh, x] + ii[y, x] == rw * rh:
                    d = abs(x + rw / 2 - W * bias[0]) + abs(y + rh / 2 - H * bias[1])
                    if best is None or d < best[0]: best = (d, x, y)
        if best: return best[1] * k + 2, best[2] * k + 2, rw * k - 4, rh * k - 4
    raise SystemExit('nincs keret')
def szinez(im, lo, hi, wb, er):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); L = lab[..., 0]
    Ls = np.clip((L - lo) / max(hi - lo, 1) * 249 + 3, 0, 255); L = L * (1 - .6 * er) + Ls * .6 * er
    x = np.clip(L / 255, 0, 1); L = 255 * (x - .35 * er * np.sin(2 * np.pi * x) / (2 * np.pi))
    bl = cv2.GaussianBlur(L, (0, 0), 24); L = L + (L - bl) * .12 * er
    lab[..., 0] = np.clip(L, 0, 255)
    lab[..., 1] = 128 + (lab[..., 1] - 128 - wb[0]) * 1.08; lab[..., 2] = 128 + (lab[..., 2] - 128 - wb[1]) * 1.08
    return cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
def eles(im, a=.28, s=1.1): return cv2.addWeighted(im, 1 + a, cv2.GaussianBlur(im, (0, 0), s), -a, 0)
ER = {'74': .5, '75': .8}
for n in sys.argv[2:]:
    e = cv2.imread(str(N / f'{n}-e.jpg')); u = cv2.imread(str(N / f'{n}-u.jpg'))
    u, wm = vizjel(u, n)
    if n in ('74', '75'):  # jellegtelen üveg: a kollázsban egymás alatt, ugyanabból a helyből; csak méretre hozzuk + eltolás
        h, w = u.shape[:2]; e = cv2.resize(e, (w, h), interpolation=cv2.INTER_LANCZOS4)
        M = np.eye(2, 3, dtype=np.float32)
        if n == '75':
            g = lambda im: cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), 2)
            try: _, M = cv2.findTransformECC(g(u), g(e), M, cv2.MOTION_TRANSLATION, (3, 200, 1e-6), None, 5)
            except cv2.error: pass
        we = cv2.warpAffine(e, M, (w, h), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        v = np.full((h, w), 255, np.uint8); info = f'üveg eltolás {M[0, 2]:.1f},{M[1, 2]:.1f}'
    else: we, v, info = hasonlo(e, u)
    x, y, rw, rh = keret32(v)
    we, u = we[y:y + rh, x:x + rw], u[y:y + rh, x:x + rw]
    L = cv2.cvtColor(u, cv2.COLOR_BGR2LAB)[..., 0]; lo, hi = np.percentile(L, (0.3, 99.8))
    lab = cv2.cvtColor(u, cv2.COLOR_BGR2LAB).astype(np.float32); wb = ((lab[..., 1].mean() - 128) * .3, (lab[..., 2].mean() - 128) * .3)
    er = ER.get(n, .7); out = []
    for im in (we, u):
        im = szinez(im, float(lo), float(hi), wb, er)
        im = cv2.resize(im, (3200, round(3200 / im.shape[1] * im.shape[0])), interpolation=cv2.INTER_LANCZOS4)
        out.append(eles(im))
    o = D / 'lampa' if n in ('51', '37', '68') else O
    for nev, im in zip(('elotte', 'utana'), out): cv2.imwrite(str(o / f'{nev}-{n}.jpg'), im, [cv2.IMWRITE_JPEG_QUALITY, 93])
    print(n, info, f'vágás {rw}x{rh} a {u.shape[1]}… vízjel px {wm}', out[0].shape, flush=True)
