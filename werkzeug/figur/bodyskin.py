"""Hautbild für Hals, Arme, Hände, Beine (gleiche Farben wie der Kopf) -> out/body_color/normal/rough.png"""
import sys, numpy as np, mh, skin, tex; from tex import sm, mix; from PIL import Image
S = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
v = mh.finish(mh.shape(skin.rec)); _, vt, G = mh.base(); head, rest = skin.split(); J = mh.joints(v); n = skin.vnormals(v, G['body']); T = skin.tris(rest)
im, ok = tex.raster(vt[T[:, :, 1]], np.concatenate([v, n], 1)[T[:, :, 0]].astype(np.float32), S); P, N = im[..., :3], im[..., 3:]; f = lambda q, k=4: tex.fbm(P, q, k)
c = np.broadcast_to(np.array([205, 156, 126.]), P.shape).astype(np.float32); c = c * (1 + (f(28) - .5)[..., None] * [.10, .14, .16]); c = c * (1 + (f(160) - .5)[..., None] * [.10, .13, .14])
red = np.zeros(P.shape[:2]); nail = red.copy(); h = red.copy(); d = lambda q: np.linalg.norm(P - q, axis=-1)
for s in 'LR':
    for q, r, k in ((J['lowerarm01.' + s][0], .055, .30), (J['lowerleg01.' + s][0], .075, .28)): red = np.maximum(red, k * sm(r - d(q), 0, r * .7))
    for k in range(1, 6):
        for g in (1, 2, 3):
            b = J.get(f'finger{k}-{g}.{s}')
            if b is None: continue
            red = np.maximum(red, (.34 if g < 3 else .26) * sm(.013 - d(b[0]), 0, .008)); h += -.5 * np.exp(-((d(b[0]) - .0) / .004) ** 2) * (g > 1)
        a, e = J[f'finger{k}-3.{s}'][:2]; u = (e - a) / np.linalg.norm(e - a); si = J['finger2-1.' + s][0] - J['finger5-1.' + s][0]; si = si - u * (si @ u); si /= np.linalg.norm(si); do = np.cross(u, si); do *= np.sign(do[1]) or 1
        if k == 1: do = do * .5 + np.array([0, .3, .8]) ; do -= u * (do @ u); do /= np.linalg.norm(do); si = np.cross(u, do)
        q = P - e; l = q @ u; w = q @ si; o = N @ do; L = np.linalg.norm(e - a); m = sm(o, .55, .75) * sm(l, -L * .62, -L * .55) * (np.abs(w) < .0062) * (d(e) < .022); nail = np.maximum(nail, m); red = np.maximum(red, .30 * sm(.012 - d(e), 0, .008))
c = mix(c, np.array([196, 104, 88.]), np.clip(red * .62, 0, 1)); c = mix(c, np.array([226, 178, 158.]), nail * .75)
vein = np.abs(f(34, 3) - .5); c = mix(c, np.array([150, 140, 128.]), sm(.035 - vein, 0, .035) * .10); por = tex.fbm(P, 900, 2); c = c * (1 - .05 * sm(por, .52, .75)[..., None])
Image.fromarray(np.clip(tex.pad(c, ok), 0, 255).astype(np.uint8)).save('out/body_color.png'); h += -.55 * sm(por, .5, .78) * (1 - nail) + .4 * (tex.fbm(P, 300, 2) - .5) * (1 - nail); Image.fromarray(tex.normals(tex.pad(h, ok), .9 * S / 2048)).save('out/body_normal.png')
ro = tex.pad(np.clip(.56 - .24 * nail, .2, 1), ok); Image.fromarray((np.stack([np.ones_like(ro), ro, np.zeros_like(ro)], -1) * 255).astype(np.uint8)).save('out/body_rough.png'); print('ok', S)
