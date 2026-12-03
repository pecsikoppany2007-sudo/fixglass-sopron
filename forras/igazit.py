"""Előtte–utána párok pontos egymásra igazítása (SIFT + homográfia), a polírozós/porszívós húzáshoz.
Használat: /tmp/srv/bin/python forras/igazit.py 51 68 37 ...
Kimenet: forras/igazitott/<n>-elotte.jpg és <n>-utana.jpg, azonos méret, közös kivágás, 3:2."""
import sys, cv2, numpy as np, pathlib
K = pathlib.Path(__file__).parent / 'kepek'
O = pathlib.Path(__file__).parent / 'igazitott'; O.mkdir(exist_ok=True)

def igazit(n):
    a = cv2.imread(str(K / f'elotte-{n}.jpg')); b = cv2.imread(str(K / f'utana-{n}.jpg'))
    # az "utána" a cél: az "előtte" képet húzzuk rá
    s = 1400 / max(b.shape[:2])
    b = cv2.resize(b, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (int(a.shape[1] * 1400 / max(a.shape[:2])), int(a.shape[0] * 1400 / max(a.shape[:2]))), interpolation=cv2.INTER_AREA)
    sift = cv2.SIFT_create(6000)
    ga, gb = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), cv2.cvtColor(b, cv2.COLOR_BGR2GRAY)
    ka, da = sift.detectAndCompute(ga, None); kb, db = sift.detectAndCompute(gb, None)
    m = cv2.FlannBasedMatcher({'algorithm': 1, 'trees': 5}, {'checks': 80}).knnMatch(da, db, k=2)
    good = [x for x, y in m if x.distance < .72 * y.distance]
    pa = np.float32([ka[g.queryIdx].pt for g in good]); pb = np.float32([kb[g.trainIdx].pt for g in good])
    H, inl = cv2.findHomography(pa, pb, cv2.RANSAC, 3.0)
    ni = int(inl.sum())
    w = cv2.warpPerspective(a, H, (b.shape[1], b.shape[0]), flags=cv2.INTER_LANCZOS4, borderValue=(0, 0, 0))
    valid = cv2.warpPerspective(np.full(a.shape[:2], 255, np.uint8), H, (b.shape[1], b.shape[0]))
    # legnagyobb teljesen érvényes téglalap (egyszerűen: befelé szűkítünk, amíg az egész érvényes)
    ys, xs = np.where(valid > 250)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    for _ in range(400):
        if valid[y0:y1, x0:x1].min() > 250: break
        x0 += 3; x1 -= 3; y0 += 2; y1 -= 2
    # 3:2 középre
    cw, ch = x1 - x0, y1 - y0
    if cw / ch > 1.5: nw = int(ch * 1.5); x0 += (cw - nw) // 2; x1 = x0 + nw
    else: nh = int(cw / 1.5); y0 += (ch - nh) // 2; y1 = y0 + nh
    ea, eb = w[y0:y1, x0:x1], b[y0:y1, x0:x1]
    # maradék elcsúszás mérése: optikai áramlás medián
    fl = cv2.calcOpticalFlowFarneback(cv2.cvtColor(ea, cv2.COLOR_BGR2GRAY), cv2.cvtColor(eb, cv2.COLOR_BGR2GRAY), None, .5, 4, 25, 4, 7, 1.5, 0)
    mag = np.linalg.norm(fl, axis=2)
    cv2.imwrite(str(O / f'{n}-elotte.jpg'), ea, [cv2.IMWRITE_JPEG_QUALITY, 94])
    cv2.imwrite(str(O / f'{n}-utana.jpg'), eb, [cv2.IMWRITE_JPEG_QUALITY, 94])
    print(n, 'inlier', ni, '/', len(good), 'méret', ea.shape[1], 'x', ea.shape[0], 'elcsúszás medián %.1f px, 90%%: %.1f px' % (np.median(mag), np.percentile(mag, 90)))

for n in sys.argv[1:]: igazit(n)
