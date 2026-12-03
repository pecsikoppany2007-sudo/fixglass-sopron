"""A polírozható búra körvonala lámpánként (900×600-as rácson kézzel felvéve) → site/img/polir-m-N.png (alfa maszk, 600×400)."""
import cv2, numpy as np, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[2]
P = {
 '51': [(10,262),(80,225),(200,182),(320,145),(450,100),(560,62),(680,36),(790,20),(845,20),(876,48),(882,115),(866,215),(838,320),(800,398),(740,442),(640,466),(520,474),(380,470),(240,460),(120,447),(52,420),(20,370),(6,310)],
 '37': [(150,215),(250,172),(330,150),(500,140),(700,135),(830,128),(884,138),(880,240),(860,330),(800,350),(700,380),(600,412),(450,450),(300,476),(150,488),(40,484),(55,390),(110,290)],
 '68': [(0,428),(60,330),(150,240),(260,176),(400,132),(520,104),(650,70),(780,44),(870,32),(900,36),(900,250),(870,300),(815,355),(760,410),(700,452),(620,490),(520,520),(400,532),(250,522),(120,492),(30,458),(0,445)],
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
    mm = rajz(n, P[n]); k = cv2.morphologyEx(mm, cv2.MORPH_GRADIENT, np.ones((5, 5), np.uint8)); k = cv2.GaussianBlur(k, (0, 0), 2.2)
    rgba = np.dstack([np.full_like(k, 255)] * 3 + [k]); cv2.imwrite(str(R / 'site' / 'img' / f'polir-k-{n}.png'), cv2.resize(rgba, (900, 600)))
if __name__ == '__main__':
    for n in sys.argv[1:]: kepek(n)
