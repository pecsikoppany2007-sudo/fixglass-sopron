"""Széles előtte–utána: az "utána" teljes képkockája marad, az "előtte" rá van húzva (homográfia + sima áramlás);
ahol az előtte-kép nem fedi a keretet, ott az utána-kép áll (karosszéria, motortér: polírozástól nem változik)."""
import sys, cv2, numpy as np, pathlib
K = pathlib.Path(__file__).parent / 'kepek'; O = pathlib.Path(__file__).parent / 'szeles'
def norm(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); g = cv2.createCLAHE(3.0, (8, 8)).apply(g); return cv2.GaussianBlur(g, (0, 0), 2.2)
for n in sys.argv[1:]:
    a = cv2.imread(str(K / f'teljes-e-{n}.jpg')); b = cv2.imread(str(K / f'teljes-u-{n}.jpg'))
    h, w = b.shape[:2]
    # az "iCollage" felirat (fehér, árnyékos) az utána-kép jobb alsó sarkából kitöltve
    y0, x0 = int(h * .84), int(w * .6); reg = b[y0:, x0:]
    v = cv2.cvtColor(reg, cv2.COLOR_BGR2GRAY).astype(np.int16); med = cv2.medianBlur(v.astype(np.uint8), 61).astype(np.int16)
    mk = (((v - med) > 14) | ((med - v) > 12)).astype(np.uint8) * 255
    mk = cv2.morphologyEx(mk, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    mk = cv2.dilate(mk, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    cv2.imwrite(str(O / f'{n}-wm.png'), mk)
    fill = cv2.inpaint(reg, mk, 9, cv2.INPAINT_TELEA).astype(np.float32)
    zaj = np.random.default_rng(int(n)).normal(0, 3.2, fill.shape[:2]).astype(np.float32)[..., None]
    sm = cv2.GaussianBlur(mk.astype(np.float32) / 255, (0, 0), 3)[..., None]
    b = b.copy(); b[y0:, x0:] = np.clip(fill + zaj * sm, 0, 255).astype(np.uint8)
    sift = cv2.SIFT_create(8000)
    ka, da = sift.detectAndCompute(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), None); kb, db = sift.detectAndCompute(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), None)
    m = cv2.FlannBasedMatcher({'algorithm': 1, 'trees': 5}, {'checks': 80}).knnMatch(da, db, k=2)
    good = [x for x, y in m if x.distance < .72 * y.distance]
    pa = np.float32([ka[g.queryIdx].pt for g in good]); pb = np.float32([kb[g.trainIdx].pt for g in good])
    H, inl = cv2.findHomography(pa, pb, cv2.RANSAC, 3.0)
    wa = cv2.warpPerspective(a, H, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    valid = cv2.warpPerspective(np.full(a.shape[:2], 255, np.uint8), H, (w, h))
    valid = cv2.erode(valid, np.ones((25, 25), np.uint8))
    # finom igazítás áramlással (csak az érvényes részen számít)
    fl = cv2.calcOpticalFlowFarneback(norm(b), norm(wa), None, .5, 5, 45, 6, 7, 1.5, cv2.OPTFLOW_FARNEBACK_GAUSSIAN)
    fl = cv2.GaussianBlur(fl, (0, 0), 18)
    fl *= (cv2.GaussianBlur(valid.astype(np.float32) / 255, (0, 0), 30))[..., None]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wa = cv2.remap(wa, gx + fl[..., 0], gy + fl[..., 1], cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    # puha átmenet az előtte és az utána között a fedés szélén
    al = cv2.GaussianBlur(valid.astype(np.float32) / 255, (0, 0), 28)[..., None]
    out = (wa * al + b * (1 - al)).astype(np.uint8)
    cv2.imwrite(str(O / f'{n}-e.jpg'), out, [cv2.IMWRITE_JPEG_QUALITY, 95]); cv2.imwrite(str(O / f'{n}-u.jpg'), b, [cv2.IMWRITE_JPEG_QUALITY, 95])
    cv2.imwrite(str(O / f'{n}-valid.png'), valid)
    print(n, 'inlier', int(inl.sum()), '/', len(good), 'fedés %.0f%%' % (valid.mean() / 2.55), 'méret', w, h)
