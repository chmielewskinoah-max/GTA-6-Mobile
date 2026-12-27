"""Grundhaltung: Arme hängen, Finger locker, Beine unter der Hüfte. Volle MakeHuman-Knochen, lineare Haut."""
import numpy as np, mh
from scipy.spatial.transform import Rotation as Rt
def arc(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); d = a @ b
    return Rt.identity() if s < 1e-9 else Rt.from_rotvec(c / s * np.arctan2(s, d))
def weights():
    W = {}
    for b, l in mh.rig()[1].items():
        w = np.zeros(19158)
        for i, x in l: w[i] = x
        W[b] = w
    t = sum(W.values()); t[t == 0] = 1
    return {b: w / t for b, w in W.items()}
def order(J):
    done, out = set(), []
    while len(out) < len(J):
        for b, (_, _, p) in J.items():
            if b not in done and (p is None or p in done): out.append(b); done.add(b)
    return out
def rest(v, arm=11, elbow=9, leg=1.2, curl=1.0, W=None):
    """-> neue Punkte, neue Gelenkpositionen {name: (kopf, ende)}"""
    J = mh.joints(v); W = W or weights(); G = {}
    r = np.radians
    for b in order(J):
        h, t, p = J[b]
        PR, Ph = (Rt.identity(), h) if p is None else (G[p][0], G[p][0].apply(h - G[p][1]) + G[p][2])
        R = PR; s = 1 if b.endswith('.L') else -1; n = b[:-2] if b[-2:] in ('.L', '.R') else b
        d = t - h
        if n == 'clavicle': R = Rt.from_euler('z', -s * 5, degrees=True) * PR
        elif n == 'shoulder01': R = PR
        elif n in ('upperarm01', 'upperarm02'):
            e = J['lowerarm01' + b[-2:]][0] - J['upperarm01' + b[-2:]][0]
            R = Rt.from_rotvec([0, s * r(0), 0]) * arc(e, np.array([s * np.sin(r(arm)), -np.cos(r(arm)), -.03]))
        elif n in ('lowerarm01', 'lowerarm02'):
            e = J['wrist' + b[-2:]][0] - J['lowerarm01' + b[-2:]][0]; U = G['upperarm02' + b[-2:]][0]
            tgt = np.array([s * np.sin(r(arm * .35)), -np.cos(r(elbow)), np.sin(r(elbow))]); R = arc(U.apply(e), tgt) * U
            # Unterarm drehen, bis der Handrücken nach außen/vorn zeigt
            tw = TW * (.45 if n == 'lowerarm01' else 1); R = Rt.from_rotvec(tgt / np.linalg.norm(tgt) * s * r(tw)) * R
        elif n == 'upperleg01' or n == 'upperleg02':
            e = J['foot' + b[-2:]][0] - J['upperleg01' + b[-2:]][0]; R = arc(e, np.array([s * -np.sin(r(leg)), -1, e[2] / -e[1]]))
        elif n == 'foot': R = Rt.from_euler('y', s * 7, degrees=True)
        elif n.startswith('finger') and curl:
            k, seg = int(n[6]), int(n[8])
            if k > 1:
                # Beugeachse: quer zur Hand
                side = J['finger2-1' + b[-2:]][0] - J['finger5-1' + b[-2:]][0]; ax = PR.apply(side / np.linalg.norm(side))
                a = {1: 20, 2: 30, 3: 18}[seg] * (1 + .13 * (k - 2)) * curl if curl <= 1.5 else {1: 62, 2: 78, 3: 46}[seg] * (1 + .03 * (k - 2)); Q = PR
                if seg == 1:   # Finger schließen
                    m = J['finger3-1' + b[-2:]]; m = PR.apply(m[1] - m[0]); q = PR.apply(d); q = q / np.linalg.norm(q); m = m / np.linalg.norm(m); Q = arc(q, q * .25 + m * .75) * PR
                R = Rt.from_rotvec(-ax * r(a) * s) * Q
            else:
                R = PR
                if seg == 1: m = J['finger3-1' + b[-2:]]; m = PR.apply(m[1] - m[0]); q = PR.apply(d); q = q / np.linalg.norm(q); R = arc(q, q * .62 + m / np.linalg.norm(m) * .38) * PR
                if curl > 1.5:   # Griff: Daumen legt sich quer über die Finger (Zielrichtung je Glied im Handsystem)
                    W0 = G['wrist' + b[-2:]][0]; n1 = lambda q: q / np.linalg.norm(q)
                    side = n1(W0.apply(J['finger2-1' + b[-2:]][0] - J['finger5-1' + b[-2:]][0]))
                    f = n1(W0.apply(J['finger3-1' + b[-2:]][0] - J['wrist' + b[-2:]][0])); palm = n1(np.cross(side, f)) * -s
                    q = DAU[seg - 1]; R = arc(PR.apply(d), n1(f * q[0] + palm * q[1] + side * q[2])) * PR
        G[b] = (R, h, Ph)
    out = np.zeros_like(v); tot = np.zeros(len(v))
    for b, w in W.items():
        i = np.nonzero(w)[0]
        if len(i) == 0: continue
        R, h, nh = G[b]; out[i] += w[i, None] * (R.apply(v[i] - h) + nh); tot[i] += w[i]
    out[tot == 0] = v[tot == 0]
    JN = {b: (G[b][2], G[b][0].apply(J[b][1] - J[b][0]) + G[b][2]) for b in J}
    return out, JN
TW = 0
DAU = [(.6, .75, .28), (.5, .78, -.42), (.3, .12, -.95)]   # Daumen im Griff je Glied: (zu den Knöcheln, zur Handfläche, zum Zeigefinger)
