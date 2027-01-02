"""Kachelbare Stoffbilder: <name>_n (Normalen), <name>_c (Helligkeit/Farbe)"""
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
import tex
S = 512; Y, X = np.mgrid[0:S, 0:S] / S; TAU = 2 * np.pi
def pn(lo, hi, seed, an=1.0):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(S, S))); k = np.fft.fftfreq(S) * S; ky, kx = np.meshgrid(k, k, indexing='ij'); q = np.hypot(kx * an, ky); f = f * np.exp(-((np.log(q + 1e-6) - np.log((lo * hi) ** .5)) / (np.log(hi / lo) / 2 + .2)) ** 2); o = np.real(np.fft.ifft2(f)); return o / o.std()
def nrm(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; n = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return Image.fromarray(((n * .5 + .5) * 255).astype(np.uint8))
def out(n, h, k, c):
    nrm(h, k).save(f'out/{n}_n.png'); c = np.asarray(c, float); c = np.repeat(c[..., None], 3, 2) if c.ndim == 2 else c; Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'out/{n}_c.png')
def jersey():   # 8 cm Kachel
    a = 44; r = np.abs(np.sin(TAU * X * a / 2)); v = np.sin(TAU * (Y * 52 + .28 * np.abs(((X * a) % 1) - .5) * 2)); h = r * .8 + .35 * v * r + .25 * pn(20, 90, 1); out('jersey', h, 1.1, .93 + .025 * pn(6, 60, 2) + .03 * (r - .6))
def fleece(): a = 40; r = np.abs(np.sin(TAU * X * a / 2)); h = .55 * r + .30 * np.sin(TAU * (Y * 46 + .3 * np.abs(((X * a) % 1) - .5) * 2)) * r + .22 * pn(60, 220, 3); out('fleece', h, .62, .955 + .012 * pn(60, 240, 5) + .02 * (r - .6))
def denim():    # 6 cm Kachel, Köper
    d = (X * 40 + Y * 40) % 1; tw = np.sin(TAU * d) ; th = pn(2, 250, 7, .04) * .5; h = tw * .8 + .3 * th + .2 * pn(60, 200, 8); w = np.clip((tw - .45) * 1.4, 0, 1); c = .74 + .07 * th + .22 * w + .04 * pn(30, 200, 9); out('denim', h, 1.4, np.stack([c * 1.0, c * 1.0, c * 1.0], -1))
def twill(): d = (X * 44 - Y * 44) % 1; h = np.sin(TAU * d) + .3 * pn(50, 200, 10); out('twill', h, .8, .94 + .02 * np.sin(TAU * d) + .015 * pn(10, 100, 11))
def wool(): d = (X * 32 + Y * 32) % 1; h = np.sin(TAU * d) * .5 + .7 * pn(40, 180, 12); out('wool', h, .7, .88 + .05 * pn(30, 200, 13) + .03 * np.sin(TAU * d))
def poplin(): h = np.sin(TAU * X * 90) + np.sin(TAU * Y * 90) + .4 * pn(30, 120, 14); out('poplin', h, .28, .965 + .01 * pn(8, 60, 15))
def leather():  # Narbung über Zellen
    r = np.random.default_rng(16); from scipy.spatial import cKDTree; p = r.random((1500, 2)); q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); d, _ = cKDTree(q).query(np.stack([X.ravel(), Y.ravel()], 1), 2); e = (d[:, 1] - d[:, 0]).reshape(S, S) * 40; h = np.clip(e, 0, .9) + .15 * pn(4, 14, 17); out('leather', h, 2.0, .86 + .10 * np.clip(e, 0, 1) + .05 * pn(2, 8, 18))
def rib(): h = np.abs(np.sin(TAU * X * 14)) ** .7 * 2.2 + .12 * pn(40, 200, 19); out('rib', h, 2.0, .80 + .16 * np.abs(np.sin(TAU * X * 14)))
def cable():    # 16 cm Kachel: Zopf, Rippen, Zopf
    h = np.zeros((S, S)); st = .10 * np.sin(TAU * (Y * 80)) * np.abs(np.sin(TAU * X * 34))
    def plait(cx, w, n, ph=0):
        nonlocal h
        for k in range(3):
            c = cx + w * np.sin(TAU * (Y * n + k / 3 + ph)); z = np.cos(TAU * 2 * (Y * n + k / 3 + ph)) * .35; dx = (X - c + .5) % 1 - .5; b = np.sqrt(np.clip(1 - (dx / (w * .62)) ** 2, 0, 1)); h = np.maximum(h, b * (1.0 + z))
    plait(.25, .055, 3); plait(.75, .055, 3, .5)
    for c in (.08, .42, .58, .92): h = np.maximum(h, .75 * np.sqrt(np.clip(1 - ((X - c) / .016) ** 2, 0, 1)))
    di = np.abs(((X - .5) * 14 + Y * 14) % 1 - .5) * 2; m = (np.abs(X - .5) < .06) | (np.abs((X + .5) % 1 - .5) < .06); h = np.where(m & (h < .1), .35 * di, h); h = h + st + .05 * pn(60, 200, 20); out('cable', h * 1.0, 9.0, .78 + .17 * np.clip(h, 0, 1.2) + .02 * pn(20, 100, 21))
def canvas(): h = np.sin(TAU * X * 48) * np.sin(TAU * Y * 48) + .4 * pn(30, 150, 22); out('canvas', h, .9, .94 + .03 * np.sin(TAU * X * 48) * np.sin(TAU * Y * 48))
def suede(): h = pn(30, 200, 23); out('suede', h, .7, .88 + .06 * pn(3, 12, 24) + .05 * pn(40, 200, 25))
def rubber(): h = pn(60, 200, 26); out('rubber', h, .25, .96 + .01 * h)
def streif():   # 6 cm Kachel, feine Längsstreifen auf Leinen
    h = .5 * np.sin(TAU * X * 70) * np.sin(TAU * Y * 70) + .5 * pn(30, 140, 11, .3); w = np.clip((np.cos(TAU * X * 3) - .80) / .12, 0, 1); b = .96 + .03 * pn(20, 160, 12, .3); out('streif', h, .55, np.stack([b * (1 - .30 * w), b * (1 - .27 * w), b * (1 - .22 * w)], -1))
def print_():   # Blättermuster fürs Strandhemd, 32 cm Kachel
    K = 2; r = np.random.default_rng(27); im = Image.new('RGB', (S * K, S * K), (28, 74, 84)); 
    def leaf(cx, cy, a, L, col, n=8):
        g = Image.new('L', im.size); d = ImageDraw.Draw(g)
        for ox in (-S * K, 0, S * K):
            for oy in (-S * K, 0, S * K):
                for i in range(-n, n + 1):
                    t = i / n; b = a + t * 1.5; l = L * (1 - .40 * abs(t)); w = L * .040; px, py = cx + ox, cy + oy; e = (px + l * np.cos(b), py + l * np.sin(b)); q = (-np.sin(b) * w, np.cos(b) * w); m = (px + .55 * l * np.cos(b), py + .55 * l * np.sin(b)); d.polygon([(px, py), (m[0] + q[0], m[1] + q[1]), e, (m[0] - q[0], m[1] - q[1])], fill=255)
        im.paste(Image.new('RGB', im.size, col), (0, 0), g)
    P = [(226, 214, 184), (92, 150, 128), (214, 138, 92), (52, 112, 112), (236, 226, 200)]
    for i in range(26): leaf(r.uniform(0, S * K), r.uniform(0, S * K), r.uniform(0, TAU), r.uniform(170, 270), P[[3, 1, 0, 2, 4][i % 5]])
    im = im.resize((S, S), Image.LANCZOS); im.save('out/print_c.png'); h = np.sin(TAU * X * 120) + np.sin(TAU * Y * 120) + .4 * pn(30, 120, 14); nrm(h, .25).save('out/print_n.png')
if __name__ == '__main__':
    for f in (jersey, fleece, denim, twill, wool, poplin, leather, rib, cable, canvas, suede, rubber, streif, print_): f()
