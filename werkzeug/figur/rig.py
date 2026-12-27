"""Bindehaltung (Arme leicht abgespreizt) + vereinfachtes Skelett fürs Spiel mit 4 Gewichten je Punkt."""
import numpy as np, mh, pose, skin
from scipy.spatial import cKDTree
ARM, ELB, LEG = 27, 14, 2.4
BONES = ['hips', 'upper', 'chest', 'neck', 'head', 'clavL', 'shoulderL', 'elbowL', 'handL', 'clavR', 'shoulderR', 'elbowR', 'handR', 'thighL', 'kneeL', 'footL', 'toeL', 'thighR', 'kneeR', 'footR', 'toeR']
PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19]
def bone_of(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''; n = b[:-2] if s else b
    if n in ('root', 'pelvis', 'spine05'): return 'hips'
    if n in ('spine04', 'spine03'): return 'upper'
    if n in ('spine02', 'spine01', 'breast'): return 'chest'
    if n in ('neck01', 'neck02'): return 'neck'
    if n in ('clavicle', 'shoulder01'): return 'clav' + s
    if n.startswith('upperarm'): return 'shoulder' + s
    if n.startswith('lowerarm'): return 'elbow' + s
    if n == 'wrist' or n.startswith('metacarpal') or n.startswith('finger'): return 'hand' + s
    if n.startswith('upperleg'): return 'thigh' + s
    if n.startswith('lowerleg'): return 'knee' + s
    if n == 'foot': return 'foot' + s
    if n.startswith('toe'): return 'toe' + s
    return 'head'
class Body:
    def __init__(s, rec=None, arm=ARM, elb=ELB, leg=LEG, curl=1.0):
        pose.TW = 28; v0 = mh.finish(mh.shape(rec or skin.rec)); s.vt, s.G = mh.base()[1:]; W = pose.weights(); s.v, J = pose.rest(v0, arm, elb, leg, curl, W)
        s.W = np.zeros((len(s.v), len(BONES)))
        for b, w in W.items(): s.W[:, BONES.index(bone_of(b))] += w
        s.J = J; g = lambda b: J[b][0]; s.joint = np.array([g({'hips': 'spine05', 'upper': 'spine04', 'chest': 'spine02', 'neck': 'neck01', 'head': 'neck03'}.get(b) or {'clav': 'clavicle', 'shoulder': 'upperarm01', 'elbow': 'lowerarm01', 'hand': 'wrist', 'thigh': 'upperleg01', 'knee': 'lowerleg01', 'foot': 'foot', 'toe': 'toe1-1'}[b[:-1]] + '.' + b[-1]) for b in BONES]); s.v0 = v0
        s.bid = np.unique([c[0] for f in s.G['body'] for c in f]); s.n = skin.vnormals(s.v, s.G['body']); s.kd = cKDTree(s.v[s.bid])
    def weights_at(s, p, k=6):
        d, i = s.kd.query(p, k); w = 1 / (d + .004) ** 2; w /= w.sum(1)[:, None]; return (s.W[s.bid[i]] * w[..., None]).sum(1)
def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1)[:, None]; return i.astype(np.float32), w.astype(np.float32)
