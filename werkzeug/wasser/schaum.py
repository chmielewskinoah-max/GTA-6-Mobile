"""Schaumbild (nahtlos): R = Netz aus Schaumfäden mit Löchern verschiedener Größe, G = feine Bläschen.
Gespeichert ist eine Schwelle: Je mehr Schaum an einer Stelle liegt, desto dunklere Bildpunkte werden weiß."""
import sys, numpy as np
from PIL import Image
N = 512; rng = np.random.default_rng(11)

def rauschen(zellen, okt=4):  # nahtloses weiches Rauschen −1 … 1
    out = np.zeros((N, N)); a = 1; s = 0
    for o in range(okt):
        z = zellen * 2**o; g = rng.uniform(-1, 1, (z, z)); t = np.arange(N) * z / N; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
        A = g[np.ix_(i % z, i % z)]; B = g[np.ix_(i % z, (i + 1) % z)]; C = g[np.ix_((i + 1) % z, i % z)]; D = g[np.ix_((i + 1) % z, (i + 1) % z)]
        fx = f[None, :]; fy = f[:, None]; out += a * ((A * (1 - fx) + B * fx) * (1 - fy) + (C * (1 - fx) + D * fx) * fy); s += a; a *= 0.5
    return out / s

def zellen(z, U, V):  # Abstand zum nächsten und zweitnächsten Punkt (nahtlos), in Zellen
    J = rng.uniform(0.08, 0.92, (z, z, 2)); X = (U * z) % z; Y = (V * z) % z; i = X.astype(int); j = Y.astype(int)
    F1 = np.full(U.shape, 9.0); F2 = F1.copy()
    for a in range(-2, 3):
        for b in range(-2, 3):
            P = J[(j + b) % z, (i + a) % z]; d = np.hypot(i + a + P[..., 0] - X, j + b + P[..., 1] - Y)
            m = d < F1; F2 = np.where(m, F1, np.minimum(F2, d)); F1 = np.where(m, d, F1)
    return F1, F2

u, v = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
wx = rauschen(5, 5) * 0.075; wy = rauschen(5, 5) * 0.075
U = u + wx; V = v + wy
netz = np.zeros((N, N))
for z, breit, k in [(6, 0.42, 1.0), (13, 0.5, 0.86), (27, 0.6, 0.7)]:
    a, b = zellen(z, U, V); netz = np.maximum(netz, k * np.clip(1 - (b - a) / breit, 0, 1) ** 1.6)
netz = netz * (0.8 + 0.26 * rauschen(5, 4)) + 0.10 * rauschen(40, 3) + 0.05
a, b = zellen(46, u + wx * 0.4, v + wy * 0.4); c, d = zellen(80, u, v)
blas = np.clip(1.05 - a * 1.25, 0, 1) * 0.6 + np.clip(1.0 - c * 1.3, 0, 1) * 0.45 + 0.12 * rauschen(60, 2)
# gleichmäßig verteilen: eine Schwelle von 0,7 lässt dann genau 30 % der Fläche weiß
rang = lambda x: np.argsort(np.argsort(x.ravel())).reshape(x.shape) / x.size
R = rang(netz); G = rang(blas)
Image.fromarray(np.dstack([R, G, 0 * R]).__mul__(255).astype(np.uint8)).save(sys.argv[1] if len(sys.argv) > 1 else 'schaum.webp', quality=82, method=6)
z = np.concatenate([np.clip((R - (1 - q)) * 6, 0, 1) * (0.55 + 0.45 * G) for q in (0.2, 0.45, 0.75)], 1); Image.fromarray((z * 255).astype(np.uint8)).save('/tmp/schaumprobe.png')
