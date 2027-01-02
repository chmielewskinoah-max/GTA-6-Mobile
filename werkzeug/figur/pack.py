"""Teile in eine .json + .bin schreiben (Lab und später Spiel)."""
import json, numpy as np
def write(path, parts, **extra):
    b = bytearray(); H = []
    for p in parts:
        h = {'name': p['name'], 'mat': p['mat'], 'attr': {}}
        for k, a in p['attr'].items():
            a = np.asarray(a, np.uint32 if k == 'index' else np.float32); h['attr'][k] = [len(b), int(a.size), int(a.shape[1]) if a.ndim > 1 else 1]; b += a.tobytes()
        H.append(h)
    open(path + '.bin', 'wb').write(b); json.dump({'parts': H, **extra}, open(path + '.json', 'w'))
def part(name, mat, v, n, faces, uv, **per_vertex):
    """Flächen mit (punkt, uv)-Ecken -> Dreiecke mit gemeinsamen Ecken"""
    key, idx = {}, []
    for f in faces:
        c = [key.setdefault((a[0], a[1]), len(key)) for a in f]
        for i in range(1, len(c) - 1): idx += [c[0], c[i], c[i + 1]]
    k = np.array(list(key)); at = {'position': v[k[:, 0]], 'normal': n[k[:, 0]], 'uv': uv[k[:, 1]], 'index': np.array(idx)}
    for q, a in per_vertex.items(): at[q] = np.asarray(a)[k[:, 0]]
    return {'name': name, 'mat': mat, 'attr': at, 'src': k[:, 0]}
