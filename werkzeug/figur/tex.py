"""Bild-Werkzeuge: Netz in den Texturraum zeichnen, Rauschen, Höhen -> Normalen."""
import numpy as np
from scipy import ndimage as ndi
def raster(tri_uv, tri_attr, size):
    """tri_uv (n,3,2) 0..1, tri_attr (n,3,k) -> Bild (size,size,k), Maske"""
    k = tri_attr.shape[2]; im = np.zeros((size, size, k), np.float32); ok = np.zeros((size, size), bool)
    P = tri_uv.copy(); P[..., 0] *= size; P[..., 1] = (1 - P[..., 1]) * size
    for t in range(len(P)):
        a, b, c = P[t]; x0, y0 = np.floor(P[t].min(0) - .5).astype(int); x1, y1 = np.ceil(P[t].max(0) + .5).astype(int)
        x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, size); y1 = min(y1, size)
        if x1 <= x0 or y1 <= y0: continue
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; w2 = 1 - w0 - w1
        m = (w0 >= -.01) & (w1 >= -.01) & (w2 >= -.01)
        if not m.any(): continue
        im[y0:y1, x0:x1][m] = w0[m, None] * tri_attr[t, 0] + w1[m, None] * tri_attr[t, 1] + w2[m, None] * tri_attr[t, 2]; ok[y0:y1, x0:x1] |= m
    return im, ok
def pad(im, ok):
    i = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True); return im[i[0], i[1]]
_R = np.random.default_rng(3); _T = _R.random((32, 32, 32)).astype(np.float32)
def noise(p, f):
    """weiches 3D-Rauschen 0..1"""
    q = p * f; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (t[..., 0] if a else 1 - t[..., 0]) * (t[..., 1] if b else 1 - t[..., 1]) * (t[..., 2] if c else 1 - t[..., 2])
                r = r + w * _T[(i[..., 0] + a) % 32, (i[..., 1] + b) % 32, (i[..., 2] + c) % 32]
    return r
def fbm(p, f, n=4):
    s = 0; a = .5; t = 0
    for k in range(n): s = s + a * noise(p + k * 7.3, f * 2 ** k); t += a; a *= .5
    return s / t
def normals(h, strength):
    gx = ndi.sobel(h, 1) / 8; gy = ndi.sobel(h, 0) / 8; n = np.stack([-gx * strength, gy * strength, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return ((n * .5 + .5) * 255).astype(np.uint8)
sm = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t[..., None]
