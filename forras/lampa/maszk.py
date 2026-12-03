"""A polírozható búra körvonala lámpánként (900×600-as rácson kézzel felvéve) → site/img/polir-m-N.png (alfa maszk, 600×400)."""
import cv2, numpy as np, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[2]
P = {
 '51': [(0, 325),(0, 279),(75, 226),(224, 180),(386, 124),(523, 77),(672, 44),(808, 24),(877, 24),(900, 59),(900, 142),(900, 267),(868, 397),(821, 494),(746, 549),(622, 578),(473, 588),(299, 583),(125, 571),(0, 555),(0, 521),(0, 459),(0, 385)],
 '37': [(82, 176),(192, 129),(280, 104),(468, 93),(688, 87),(832, 79),(891, 90),(887, 203),(865, 302),(799, 324),(689, 358),(578, 393),(413, 435),(247, 464),(82, 477),(0, 473),(0, 369),(38, 259)],
 '68': [(0, 430),(56, 334),(145, 246),(252, 183),(389, 140),(507, 113),(634, 79),(762, 54),(850, 42),(879, 46),(879, 256),(850, 305),(796, 358),(742, 412),(683, 454),(605, 491),(507, 520),(390, 532),(243, 522),(115, 493),(27, 460),(0, 447)],
}
def rajz(n, pts, out=None):
    m = np.zeros((600, 900), np.uint8); cv2.fillPoly(m, [np.int32(pts)], 255)
    m = cv2.GaussianBlur(m, (0, 0), 3)
    return m
if __name__ == '__main__':
    for n in sys.argv[1:]:
        if not P[n]: continue
        m = rajz(n, P[n])
        cv2.imwrite(str(R / 'site' / 'img' / f'polir-m-{n}.png'), cv2.resize(m, (600, 400), interpolation=cv2.INTER_AREA))
        im = cv2.resize(cv2.imread(str(R / 'forras' / 'lampa' / f'elotte-{n}.jpg')), (900, 600))
        ov = im.copy(); ov[m < 128] = (ov[m < 128] * .35).astype(np.uint8)
        cv2.imwrite(f'/tmp/claude-0/-home-user/614bd59c-0f60-58ef-be1d-793440537451/scratchpad/mk{n}.jpg', ov, [1, 80])

def kepek(n):
    """polír-képek: előtte (a búrán enyhén erősített fátyollal) és utána, 1200/1800 szélesen, + a búra körvonala fénynek."""
    from PIL import Image
    e = cv2.imread(str(R / 'forras' / 'lampa' / f'elotte-{n}.jpg')); u = cv2.imread(str(R / 'forras' / 'lampa' / f'utana-{n}.jpg'))
    h, w = e.shape[:2]
    m = cv2.resize(rajz(n, P[n]), (w, h), interpolation=cv2.INTER_LINEAR).astype(np.float32)[..., None] / 255
    haze = cv2.GaussianBlur(e, (0, 0), 3).astype(np.float32) * .55 + np.float32([196, 204, 210]) * .45
    e2 = e.astype(np.float32) * (1 - .22 * m) + haze * .22 * m
    for W in (1200, 1800):
        for nev, im in (('e', e2), ('u', u.astype(np.float32))):
            x = cv2.resize(np.clip(im, 0, 255).astype(np.uint8), (W, int(W / 1.5)), interpolation=cv2.INTER_AREA)
            Image.fromarray(cv2.cvtColor(x, cv2.COLOR_BGR2RGB)).save(R / 'site' / 'img' / f'polir-{nev}-{n}-{W}.webp', quality=86, method=6)
    # körvonal 2400×1600-ban (nagy kijelzőn se nagyítson a böngésző): a sokszöget háromszoros rácson rajzoljuk
    mm = np.zeros((1800, 2700), np.uint8); cv2.fillPoly(mm, [np.int32(np.float32(P[n]) * 3)], 255); mm = cv2.GaussianBlur(mm, (0, 0), 9)
    k = cv2.morphologyEx(mm, cv2.MORPH_GRADIENT, np.ones((15, 15), np.uint8)); k = cv2.GaussianBlur(k, (0, 0), 6.6)
    rgba = np.dstack([np.full_like(k, 255)] * 3 + [k]); cv2.imwrite(str(R / 'site' / 'img' / f'polir-k-{n}.png'), cv2.resize(rgba, (2400, 1600), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_PNG_COMPRESSION, 9])
if __name__ == '__main__':
    for n in sys.argv[1:]: kepek(n)
