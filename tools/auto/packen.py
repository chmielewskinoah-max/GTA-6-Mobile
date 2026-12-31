# Packt die Zwischendateien von export.py in eine Datei fürs Spiel: python packen.py <ordner mit k1,k2,r0..r6.npz> <ziel.bin>
# Dustcrown: python packen.py <ordner mit dust.npz> <ziel.bin> dustcrown
# Nerevo: python packen.py <ordner mit nerevo-k.npz, nerevo-r.npz> <ziel.bin> nerevo
# Aufbau: "OCM1", Länge des Kopfes (u32), Kopf (JSON), dann je Teil Lage (i16 ×3, 0,1 mm), Normale (i8 ×3), Farbe (u8 ×3, sRGB), Dreiecke (u16/u32)
import sys, json, struct
import numpy as np
O, Z = sys.argv[1:3]; kopf = {'teile': {}}; blob = bytearray()
def lege(a):
    while len(blob) % 4: blob.append(0)
    s = len(blob); blob.extend(a.tobytes()); return s
def dazu(name, d, g):
    P = np.round(d[g+'_p'].reshape(-1, 3)*10000).astype(np.int16); N = np.round(d[g+'_n'].reshape(-1, 3)*127).astype(np.int8); C = np.repeat(d[g+'_c'], 3, 0).astype(np.uint8)
    grob = np.round(N/6).astype(np.int8)                       # fast gleiche Normalen am selben Punkt zusammenlegen
    K = np.concatenate([P.astype(np.int32), grob, C], 1); _, erst, idx = np.unique(K, axis=0, return_index=True, return_inverse=True); idx = idx.reshape(-1)
    summe = np.zeros((len(erst), 3)); np.add.at(summe, idx, N.astype(float)); summe /= np.maximum(1e-9, np.linalg.norm(summe, axis=1))[:, None]
    ordnung = []; neu = -np.ones(len(erst), int)               # Ecken in der Reihenfolge der Benutzung (Grafikspeicher)
    for i in idx:
        if neu[i] < 0: neu[i] = len(ordnung); ordnung.append(i)
    P, N, C, I = P[erst][ordnung], np.round(summe[ordnung]*127).astype(np.int8), C[erst][ordnung], neu[idx]
    T = I.reshape(-1, 3); T = T[(T[:,0] != T[:,1]) & (T[:,1] != T[:,2]) & (T[:,0] != T[:,2])]
    kopf['teile'][name] = [len(P), T.size, lege(P), lege(N), lege(C), lege(T.astype(np.uint16 if len(P) < 65536 else np.uint32))]; print(name, 'Ecken', len(P), 'Dreiecke', len(T))
AUTO = sys.argv[3] if len(sys.argv) > 3 else 'frencini'
if AUTO == 'dustcrown':
    d = np.load(f'{O}/dust.npz')
    for g in sorted(k[:-2] for k in d.files if k.endswith('_p')): dazu(g, d, g)
if AUTO == 'nerevo':
    for datei in ('k', 'r'):
        d = np.load(f'{O}/nerevo-{datei}.npz'); kopf['info'] = {**kopf.get('info', {}), **json.loads(str(d['info']))}
        for g in sorted(k[:-2] for k in d.files if k.endswith('_p')): dazu(g, d, g)
for f in (1, 2) if AUTO == 'frencini' else ():
    d = np.load(f'{O}/k{f}.npz'); kopf[f'info{f}'] = json.loads(str(d['info']))
    for g in ('nah_lack','nah_trim','nah_glas','nah_licht','fern_lack','fern_trim','fern_glas','fern_licht','klappe'): dazu(f'{f}_{g}', d, g)
if AUTO == 'frencini':
  for r in range(7): dazu(f'rad{r}', np.load(f'{O}/r{r}.npz'), 'rad')
  d = np.load(f'{O}/r0.npz')
  for g in ('sattelV', 'sattelH', 'kappe'): dazu(g, d, g)
  dazu('kappe6', np.load(f'{O}/r6.npz'), 'kappe')
h = json.dumps(kopf, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4)
open(Z, 'wb').write(b'OCM1'+struct.pack('<I', len(h))+h+bytes(blob)); print('Bytes', len(blob))
