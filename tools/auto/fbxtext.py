# Liest eine Text-FBX (7.x), die Blender nicht öffnen kann: Knoten = [Name, [Werte], [Kinder]]
import re, numpy as np
KOPF = re.compile(r'^\s*([A-Za-z_][\w|]*):\s*(.*)$')
def werte(t):
    aus = []
    for q, z in re.findall(r'"([^"]*)"|([^,\s][^,]*)', t):
        z = z.strip()
        if z: 
            try: aus.append(float(z) if '.' in z or 'e' in z.lower() else int(z))
            except ValueError: aus.append(z)
        else: aus.append(q)
    return aus
def lies(pfad):
    wurzel = ['', [], []]; stapel = [wurzel]; feld = None
    for z in open(pfad, encoding='utf-8', errors='replace'):
        s = z.strip()
        if feld is not None:
            if s == '}' or s.endswith('}'):
                feld.append(s.rstrip('}')); k = stapel.pop(); k[1] = [np.fromstring(''.join(feld).split(':', 1)[1], sep=',')]; feld = None
            else: feld.append(s)
            continue
        if not s or s[0] == ';': continue
        if s == '}': stapel.pop(); continue
        m = KOPF.match(z)
        if not m: continue
        auf = m[2].rstrip().endswith('{'); r = m[2].rstrip()[:-1].strip() if auf else m[2].strip()
        k = [m[1], werte(r) if not r.startswith('*') else [], []]; stapel[-1][2].append(k)
        if auf:
            stapel.append(k)
            if r.startswith('*'): feld = []
    return wurzel
def kind(k, n): return next((c for c in k[2] if c[0] == n), None)
def kinder(k, n): return [c for c in k[2] if c[0] == n]
def props(k):
    p = kind(k, 'Properties70'); return {c[1][0]: c[1][4:] for c in p[2]} if p else {}
