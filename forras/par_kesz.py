"""muapi-val felskálázott előtte–utána felek (forras/par/kesz) → illesztés, egységes színkorrekció, 3:2 vágás → forras/kepek/elotte-N.jpg, utana-N.jpg
Az előtte-kép az utána képkockájára van húzva (homográfia + sima áramlás); a tónusgörbét az utána-képből számoljuk, és mindkettőre ugyanazt tesszük,
így a javítás előtti fátyol, kosz is megmarad (nem simítja el az automatikus szintezés)."""
import sys, cv2, numpy as np, pathlib
D = pathlib.Path(__file__).parent; P = D / 'par' / 'kesz'; O = D / 'kepek'
def gr(im, s):
    g = cv2.cvtColor(cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    return g
def norm(g): return cv2.GaussianBlur(cv2.createCLAHE(3.0, (8, 8)).apply(g), (0, 0), 2.2)
def illeszt(a, b, uveg):
    h, w = b.shape[:2]; s = 1400 / w
    ga, gb = gr(a, 1400 / a.shape[1]), gr(b, s)
    if uveg:  # jellegtelen üveg: a két fél eredetileg is egymáson volt, csak átméretezünk + ECC finomítás
        a = cv2.resize(a, (w, h), interpolation=cv2.INTER_LANCZOS4); ga = gr(a, s)
        M = np.eye(2, 3, dtype=np.float32)
        if NOECC: pass
        else:
         try: _, M = cv2.findTransformECC(norm(gb), norm(ga), M, cv2.MOTION_EUCLIDEAN, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
         except cv2.error: pass
        M[:, 2] /= s
        return cv2.warpAffine(a, M, (w, h), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT), 'ecc', np.full((h, w), 255, np.uint8)
    sift = cv2.SIFT_create(8000)
    sim = lambda g: cv2.GaussianBlur(g, (0, 0), SIMA)
    ka, da = sift.detectAndCompute(sim(ga), None); kb, db = sift.detectAndCompute(sim(gb), None)
    m = cv2.FlannBasedMatcher({'algorithm': 1, 'trees': 5}, {'checks': 80}).knnMatch(da, db, k=2)
    good = [x for x, y in m if x.distance < ARANY * y.distance]
    sa = a.shape[1] / 1400
    pa = np.float32([ka[g.queryIdx].pt for g in good]) * sa; pb = np.float32([kb[g.trainIdx].pt for g in good]) / s
    H, inl = cv2.findHomography(pa, pb, cv2.RANSAC, 3.0 / s)
    if NYERS:  # a homográfia az eredeti (nem felskálázott) feleken számolva, átszámolva a nagy méretre
        na = cv2.imread(str(D / 'par' / 'nyers' / f'{NYERS}-e.jpg'), 0); nb = cv2.imread(str(D / 'par' / 'nyers' / f'{NYERS}-u.jpg'), 0)
        ka, da = sift.detectAndCompute(na, None); kb, db = sift.detectAndCompute(nb, None)
        m = cv2.FlannBasedMatcher({'algorithm': 1, 'trees': 5}, {'checks': 80}).knnMatch(da, db, k=2)
        good = [x for x, y in m if x.distance < .72 * y.distance]
        Hn, inl = cv2.findHomography(np.float32([ka[g.queryIdx].pt for g in good]), np.float32([kb[g.trainIdx].pt for g in good]), cv2.RANSAC, 3.0)
        Sa = np.diag([na.shape[1] / a.shape[1], na.shape[0] / a.shape[0], 1]); Sb = np.diag([nb.shape[1] / w, nb.shape[0] / h, 1])
        H = np.linalg.inv(Sb) @ Hn @ Sa
    wa = cv2.warpPerspective(a, H, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    valid = cv2.erode(cv2.warpPerspective(np.full(a.shape[:2], 255, np.uint8), H, (w, h)), np.ones((121, 121), np.uint8))
    fl = cv2.calcOpticalFlowFarneback(norm(gb), norm(gr(wa, s)), None, .5, 5, 45, 6, 7, 1.5, cv2.OPTFLOW_FARNEBACK_GAUSSIAN)
    fl = cv2.GaussianBlur(fl, (0, 0), 18) / s
    vb = cv2.erode(valid, np.ones((int(.08 * w), int(.08 * w)), np.uint8))
    fl = cv2.resize(fl, (w, h), interpolation=cv2.INTER_CUBIC) * cv2.GaussianBlur(vb.astype(np.float32) / 255, (0, 0), .04 * w)[..., None]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wa = cv2.remap(wa, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    al = cv2.GaussianBlur(valid.astype(np.float32) / 255, (0, 0), 28 / s * .4)[..., None]
    return (wa * al + b * (1 - al)).astype(np.uint8), f'inlier {int(inl.sum())}/{len(good)} fedés {valid.mean() / 2.55:.0f}%', valid
def gorbe(ref):
    L = cv2.cvtColor(ref, cv2.COLOR_BGR2LAB)[..., 0]
    lo, hi = np.percentile(L, (0.4, 99.7)); return float(lo), float(hi)
def szinez(im, lo, hi, wb, er):
    lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[..., 0]
    Ls = np.clip((L - lo) / max(hi - lo, 1) * 247 + 4, 0, 255)
    L = L * (1 - .75 * er) + Ls * .75 * er
    x = np.clip(L / 255, 0, 1); L = 255 * (x - .5 * er * np.sin(2 * np.pi * x) / (2 * np.pi))  # enyhe S-görbe
    cl = cv2.createCLAHE(1.5, (8, 8)).apply(np.clip(L, 0, 255).astype(np.uint8)).astype(np.float32)
    L = L * .55 + cl * .45
    bl = cv2.GaussianBlur(L, (0, 0), 18); L = L + (L - bl) * .32 * er  # tisztaság
    lab[..., 0] = np.clip(L, 0, 255)
    lab[..., 1] = 128 + (lab[..., 1] - 128 - wb[0]) * 1.12; lab[..., 2] = 128 + (lab[..., 2] - 128 - wb[1]) * 1.12
    return cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
def eles(im, a=.38, s=1.0):
    b = cv2.GaussianBlur(im, (0, 0), s); return cv2.addWeighted(im, 1 + a, b, -a, 0)
def belso32(valid):
    # a legnagyobb 3:2 téglalap, amit az előtte-kép teljesen lefed (így nincs kevert, elkent szél)
    v = cv2.erode(valid, np.ones((9, 9), np.uint8)) > 127; h, w = v.shape; k = 8
    vs = v[::k, ::k].astype(np.int32); ii = np.pad(vs.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    H, Wd = vs.shape
    for sc in np.arange(1.0, .5, -.01):
        rw = int(min(Wd, H * 1.5) * sc); rh = int(rw / 1.5)
        if rw < 2 or rh < 2: break
        best = None
        for y in range(0, H - rh + 1):
            for x in range(0, Wd - rw + 1, 2):
                if ii[y + rh, x + rw] - ii[y, x + rw] - ii[y + rh, x] + ii[y, x] == rw * rh:
                    d = abs(x + rw / 2 - Wd / 2) + abs(y + rh / 2 - H / 2)
                    if best is None or d < best[0]: best = (d, x, y)
        if best: return best[1] * k, best[2] * k, rw * k, rh * k, sc
    return 0, 0, w, h, 1
def vag32(im):
    h, w = im.shape[:2]
    if w / h > 1.5: nw = int(h * 1.5); x = (w - nw) // 2; return im[:, x:x + nw]
    nh = int(w / 1.5); y = (h - nh) // 2; return im[y:y + nh]
ER = {'74': .5, '75': 1.0}
NOECC = False; NYERS = None
SIMA, ARANY = 1.0, .72
for n in sys.argv[1:]:
    a = cv2.imread(str(P / f'{n}-e.png')); b = cv2.imread(str(P / f'{n}-u.png'))
    NOECC = n == '74'; NYERS = n if n in ('59', '65') else None
    a, info, valid = illeszt(a, b, n in ('74', '75'))
    x, y, rw, rh, sc = belso32(valid)
    if sc >= .9: a = a[y:y + rh, x:x + rw]; b = b[y:y + rh, x:x + rw]; info += f' vágás {sc:.2f}'
    lo, hi = gorbe(np.vstack([b, cv2.resize(a, (b.shape[1], b.shape[0]))]) if n == '74' else b)
    lab = cv2.cvtColor(b, cv2.COLOR_BGR2LAB).astype(np.float32); wb = ((lab[..., 1].mean() - 128) * .35, (lab[..., 2].mean() - 128) * .35)
    er = ER.get(n, .8)
    out = []
    for im in (a, b):
        im = szinez(vag32(im), lo, hi, wb, er)
        im = cv2.resize(im, (3200, int(3200 / im.shape[1] * im.shape[0])), interpolation=cv2.INTER_AREA)
        out.append(eles(im))
    o = D / 'lampa' if n in ('51', '37', '68') else O  # a polírozós lámpák a forras/lampa-ba (az utana-51 a weboldalon is kell)
    cv2.imwrite(str(o / f'elotte-{n}.jpg'), out[0], [cv2.IMWRITE_JPEG_QUALITY, 93]); cv2.imwrite(str(o / f'utana-{n}.jpg'), out[1], [cv2.IMWRITE_JPEG_QUALITY, 93])
    print(n, info, out[0].shape)
