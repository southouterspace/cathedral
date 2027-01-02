"""
Sculpts the Crucified. Bones are set in a pose, muscle is laid on them as soft solids that melt into one another, and the skin is the surface of the whole.
    pip install numpy scikit-image numba
    python3 corpus.py suffering out.bin [cell=0.0022]      then      node corpus.mjs suffering out.bin
Metres, y up, facing +z, the figure's left at +x. The face of the cross is z = 0. Nothing here is copied from another work.
"""
import sys
import numpy as np
from numba import njit, prange
from skimage.measure import marching_cubes

V = lambda *a: np.array(a, float)
unit = lambda v: v / np.linalg.norm(v)
mix = lambda a, b, t: a + (b - a) * t
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
rid_ = lambda x: np.abs(np.cos(x)) ** 0.75
G = lambda d, s: np.exp(-(d / s) ** 2)
REGIONS = ['skin', 'hair', 'tunic', 'mantle', 'lining', 'gold', 'silver', 'stone', 'wood', 'leather', 'white', 'red', 'blue', 'eyewhite', 'iris', 'lips']

# ---- soft solids. Each row: kind, k, sign, a(3), b(3), ra, rb, axes(9). kind 0 is a cone with round ends, 1 an ellipsoid.
class Clay:
    def __init__(s): s.rows = []
    def cone(s, a, b, ra, rb=None, k=0.02, sign=1): s.rows.append([0, k, sign, *a, *b, ra, ra if rb is None else rb, *([0] * 9)])
    def egg(s, c, r, k=0.02, ax=None, sign=1): m = np.eye(3) if ax is None else np.array(ax); s.rows.append([1, k, sign, *c, *r, 0, 0, *m.ravel()])
    def chain(s, pts, rs, k=0.01, sign=1):
        for i in range(len(pts) - 1): s.cone(pts[i], pts[i + 1], rs[i], rs[i + 1], k, sign)
    def table(s): return np.array(s.rows, float)

@njit(cache=True, fastmath=True)
def one(r, x, y, z):
    if r[0] == 0:
        bx, by, bz = r[6] - r[3], r[7] - r[4], r[8] - r[5]; px, py, pz = x - r[3], y - r[4], z - r[5]
        l = bx * bx + by * by + bz * bz; t = 0.0 if l < 1e-12 else min(1.0, max(0.0, (px * bx + py * by + pz * bz) / l))
        return np.sqrt((px - t * bx) ** 2 + (py - t * by) ** 2 + (pz - t * bz) ** 2) - (r[9] + (r[10] - r[9]) * t)
    px, py, pz = x - r[3], y - r[4], z - r[5]
    u = (px * r[11] + py * r[12] + pz * r[13]) / r[6]; v = (px * r[14] + py * r[15] + pz * r[16]) / r[7]; w = (px * r[17] + py * r[18] + pz * r[19]) / r[8]
    k0 = np.sqrt(u * u + v * v + w * w); k1 = np.sqrt((u / r[6]) ** 2 + (v / r[7]) ** 2 + (w / r[8]) ** 2)
    return -min(r[6], r[7], r[8]) if k1 < 1e-9 else k0 * (k0 - 1) / k1

@njit(cache=True, fastmath=True)
def field(T, x, y, z):
    d = 1e3
    for i in range(T.shape[0]):
        r = T[i]; e = one(r, x, y, z); k = r[1]
        if r[2] > 0: h = max(k - abs(d - e), 0.0) / k; d = min(d, e) - h * h * k * 0.25
        else: h = max(k - abs(d + e), 0.0) / k; d = max(d, -e) + h * h * k * 0.25
    return d

@njit(cache=True, parallel=True, fastmath=True)
def fields(T, P):
    out = np.empty(P.shape[0])
    for i in prange(P.shape[0]): out[i] = field(T, P[i, 0], P[i, 1], P[i, 2])
    return out

def grad(f, P, e=0.0012):
    g = np.stack([f(P + d) - f(P - d) for d in np.eye(3) * e], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

def skin(f, lo, hi, cell, slack=0.02):
    """The surface where f = 0. Only blocks that the surface may cross are filled in finely."""
    B = 8; n = [int(np.ceil((h - l) / cell / B)) for l, h in zip(lo, hi)]; lo = np.array(lo, float)
    C = np.stack(np.meshgrid(*[np.arange(m) for m in n], indexing='ij'), -1).reshape(-1, 3)
    d = f(lo + (C + 0.5) * B * cell); vol = np.repeat(np.repeat(np.repeat(d.reshape(n), B, 0), B, 1), B, 2).astype(np.float32)
    live = C[np.abs(d) < B * cell * 0.87 + slack]; off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for s in range(0, len(live), 4000):
        I = (live[s:s + 4000, None] * B + off[None]).reshape(-1, 3); vol[I[:, 0], I[:, 1], I[:, 2]] = f(lo + I * cell)
    p, t, _, _ = marching_cubes(vol, 0.0); p = lo + p * cell
    nor = grad(f, p); a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    if (np.cross(b - a, c - a) * nor[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    return p, nor, t

# ---- sheets and tubes
def grid(P, wrap=False, flip=False):
    """Faces and normals of a net of points, rows by columns."""
    R, C = P.shape[:2]; i, j = np.meshgrid(np.arange(R - 1), np.arange(C if wrap else C - 1), indexing='ij'); k = (j + 1) % C
    q = [i * C + j, i * C + k, (i + 1) * C + k, (i + 1) * C + j]; t = np.concatenate([np.stack([q[0], q[1], q[2]], -1).reshape(-1, 3), np.stack([q[0], q[2], q[3]], -1).reshape(-1, 3)])
    if flip: t = t[:, ::-1]
    p = P.reshape(-1, 3); n = np.zeros_like(p); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for c in range(3): np.add.at(n, t[:, c], f)
    return p, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12), t
def tube(pts, rs, segs=9, flat=1.0):
    pts = np.array(pts, float); T = np.gradient(pts, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); up = V(0.13, 0.2, 1) if abs(T[0][2]) < 0.9 else V(1, 0, 0); rows = []
    for p, t, r in zip(pts, T, np.broadcast_to(rs, len(pts))):
        up = unit(up - t * (up @ t)); s = np.cross(t, up); a = np.arange(segs) / segs * 2 * np.pi; rows.append(p + r * (np.cos(a)[:, None] * up * flat + np.sin(a)[:, None] * s))
    rows = [np.repeat(pts[:1], segs, 0)] + rows + [np.repeat(pts[-1:], segs, 0)]; return grid(np.array(rows), True)
def spline(P, n=8):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        for u in np.arange(n) / n: a, b, c, d = Q[i - 1:i + 3]; out.append(b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))))
    return np.array(out + [P[-1]])

# ---- the head, by the same formulas as the saints' (figure.pipe), so that he and those who stand by him come from one workshop
def eu(X): return 0.0088 * np.maximum(0, 1 - ((X - 0.0315) / 0.0175) ** 2) ** 0.8
def el(X): return -0.0056 * np.maximum(0, 1 - ((X - 0.0315) / 0.0175) ** 2) ** 0.9
def face(X, z, p):
    smile, gaunt, frown, age, opened = p; lid = eu(X) * opened if opened >= 0 else el(X) * 0.98
    eye = 0.0092 * np.exp(-(((X - 0.0315) / 0.0205) ** 2 + (z / 0.0150) ** 2) ** 1.6) - 0.0026 * ss(0, 0.0013, np.minimum(lid - z, z - el(X))) * (opened >= 0) + 0.0011 * G(z - lid - 0.0010, 0.0016) * (np.abs(X - 0.0315) < 0.0195) + 0.0007 * G(z - el(X) + 0.0010, 0.0014) * (np.abs(X - 0.0315) < 0.0195) - 0.0014 * G(z - eu(X) - 0.0062, 0.0014) * G(X - 0.0325, 0.017)
    if opened < 0: eye = eye - 0.0022 * G(z - el(X) * 0.9, 0.0011) * (np.abs(X - 0.0315) < 0.0180)
    brow = 0.0050 * G(X - 0.034, 0.026) * G(z - 0.0215 - 0.004 * (1 - ((X - 0.034) / 0.028) ** 2) + frown * 0.006 * G(X - 0.034 + 0.002, 0.030) * (X - 0.012) / 0.03, 0.0062) + frown * 0.0016 * (G(X - 0.0065, 0.0028) * G(z - 0.027, 0.010))
    socket = -0.0125 * G(X - 0.029, 0.0185) * G(z - 0.003, 0.0145)
    nh = mix(0.0095, 0.0265, np.clip((0.016 - z) / 0.060, 0, 1) ** 1.15) * ss(0.030, 0.008, z) * ss(-0.0555, -0.0465, z); nw = 0.0068 + 0.0048 * ss(-0.015, -0.044, z)
    nose = nh * np.exp(-(X / nw) ** 2.4) + 0.0095 * G(X - 0.0120, 0.0052) * G(z + 0.0462, 0.0062) - 0.004 * G(X - 0.0065, 0.0032) * G(z + 0.0545, 0.0028)
    part = 0.0016 if opened < 0 else 0.0015 # the lips of the dead lie a little apart
    mouth = 0.0060 * G(X, 0.024) * G(z + 0.074, 0.017) + 0.0030 * G(X, 0.017) * G(z + 0.0695 - 0.0010 * G(X - 0.005, 0.004), 0.0032) - (0.0075 if opened < 0 else 0.0050) * np.maximum(0, 1 - (X / 0.025) ** 2) ** 0.7 * G(z + 0.0742 - smile * 0.0035 * (X / 0.024) ** 2, part) + 0.0042 * G(X, 0.0135) * G(z + 0.0800, 0.0040) - 0.0035 * G(X, 0.016) * G(z + 0.0895, 0.0040) - 0.0020 * G(X, 0.0026) * G(z + 0.062, 0.006)
    cheeks = 0.0060 * G(X - 0.046, 0.019) * G(z + 0.022, 0.016) - gaunt * 0.0070 * G(X - 0.043, 0.014) * G(z + 0.062, 0.020) - 0.0024 * gaunt * G(X - 0.021 - (-0.045 - z) * 0.45, 0.0035) * G(z + 0.060, 0.016) - gaunt * 0.0018 * G(X - 0.020 - 0.3 * (-0.008 - z), 0.004) * G(z + 0.014, 0.005)
    return socket + eye + brow + nose + mouth + cheeks + 0.0120 * G(X, 0.020) * G(z + 0.104, 0.013) + age * 0.0011 * ss(0.055, 0.02, X) * ss(0.032, 0.040, z) * ss(0.078, 0.064, z) * np.sin((z + X * X * 1.2) * 620)
R = np.radians
jaw = lambda z: 1 - 0.24 * ss(-0.030, -0.118, z)
def skull(s, f):
    """Side angle s (0 front, 90 his left) and angle from the crown f, to x, y up, z forward."""
    z = 0.120 * np.cos(R(f)); c = np.cos(R(s))
    return np.stack([0.0770 * np.sin(R(f)) ** 0.66 * jaw(z) * np.sin(R(s)), z, 0.0960 * np.sin(R(f)) ** 0.70 * c * (1 - 0.22 * (c < 0) * ss(-0.01, -0.10, z))], -1)
def onskull(s, f, o):
    p = skull(np.float64(s), np.float64(f)); n = unit(V(p[0] / 0.6, p[1] / 1.4, p[2] / 0.9)); return p + n * o
def bottomed(x, z): return 0.0960 * max(0.02, 1 - (abs(x) / (0.0800 * jaw(z))) ** 2.4) ** 0.5 * max(0.05, 1 - (z / 0.128) ** 4) ** 0.5

def rot(pitch, yaw, roll):
    """Nod forward, turn to his left, lean to his left: degrees."""
    a, b, c = R(pitch), R(yaw), R(-roll)
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X

# ---- the poses
POSES = {
    # After about 1230: three nails, the knees driven up, the body sagging from the arms, the head fallen on his right shoulder.
    'suffering': dict(hand=V(0.735, 1.700, 0.030), handr=V(-0.730, 1.715, 0.030), shoulder=V(0.182, 1.425, 0.105), shoulderr=V(-0.176, 1.440, 0.110), hip=V(0.040, 0.985, 0.105), sway=0.032, arch=0.040, drop=0.015,
        knee=V(0.128, 0.610, 0.262), kneer=V(0.022, 0.600, 0.292), ankle=V(0.022, 0.222, 0.082), ankler=V(-0.012, 0.236, 0.136), toe=V(0.030, -0.86, 0.50), toer=V(0.05, -0.86, 0.50), head=V(-0.070, 1.622, 0.212), tilt=(34, -20, -24), eyes=-1, gaunt=1.0, frown=1.0,
        lean=0.93, hollow=1.0, crown='thorns', cloth='long', elbow=(0.020, 0.030), curl=0.62, dead=True),
    # Before that: four nails, upright and open-eyed, crowned as a king, his arms held level and his feet side by side.
    'reigning': dict(hand=V(0.775, 1.475, 0.030), handr=V(-0.775, 1.475, 0.030), shoulder=V(0.192, 1.425, 0.100), shoulderr=V(-0.192, 1.425, 0.100), hip=V(0, 0.955, 0.100), sway=0.0, arch=0.008, drop=0.0,
        knee=V(0.098, 0.520, 0.128), kneer=V(-0.098, 0.520, 0.128), ankle=V(0.088, 0.108, 0.080), ankler=V(-0.088, 0.108, 0.080), toe=V(0.11, -0.46, 0.88), toer=V(-0.11, -0.46, 0.88), head=V(0, 1.668, 0.140), tilt=(5, 0, 0), eyes=0.9, gaunt=0.35, frown=0.0,
        lean=1.0, hollow=0.15, crown='king', cloth='knee', elbow=(-0.010, 0.006), curl=0.12, dead=False),
    # The Renaissance: a strong body at rest in death, nearly upright, with a small cloth.
    'atrest': dict(hand=V(0.755, 1.620, 0.030), handr=V(-0.752, 1.630, 0.030), shoulder=V(0.196, 1.432, 0.105), shoulderr=V(-0.192, 1.442, 0.108), hip=V(0.018, 0.975, 0.105), sway=0.016, arch=0.022, drop=0.008,
        knee=V(0.098, 0.572, 0.205), kneer=V(0.000, 0.566, 0.232), ankle=V(0.026, 0.192, 0.082), ankler=V(-0.006, 0.206, 0.134), toe=V(0.030, -0.84, 0.54), toer=V(0.04, -0.84, 0.54), head=V(-0.046, 1.640, 0.196), tilt=(28, -14, -17), eyes=-1, gaunt=0.6, frown=0.45,
        lean=1.07, hollow=0.55, crown='none', cloth='short', elbow=(0.014, 0.020), curl=0.45, dead=True),
}

def sculpt(name, cell):
    P = POSES[name]; parts = []; m = P['lean']; W = V(0, 0, 0)
    hip, sh, shr = P['hip'], P['shoulder'], P['shoulderr']; top = (sh + shr) / 2; rise = top[1] - hip[1]
    def at(x, u, z):
        """A point of the trunk: u runs from 0 at the hips to 1 at the shoulders."""
        c = mix(hip, top, u); return V(c[0] - P['sway'] * np.sin(np.pi * u) * 0.8 + x, hip[1] + rise * u - x * P['drop'], c[2] + P['arch'] * np.sin(np.pi * u) ** 1.0 * (0.3 + u) + z)
    body = Clay(); low = Clay(); E = P['hollow']
    # ---- trunk
    for c in (body, low):
        c.egg(at(0, 0.06, -0.008), V(0.158, 0.105, 0.098), 0.03)
        for s in (1, -1): c.egg(at(s * 0.072, -0.03, -0.045), V(0.085, 0.095, 0.078), 0.05)
    body.egg(at(0, 0.36, -0.010 - 0.006 * E), V((0.124 + 0.012 * (1 - E)) * m, 0.140, 0.082 - 0.012 * E + 0.016 * (1 - E)), 0.06)
    body.egg(at(0, 0.70, -0.005), V(0.150 * m, 0.158, 0.104 + 0.008 * E), 0.05)
    body.cone(at(-0.115, 0.945, -0.020), at(0.115, 0.945, -0.020), 0.066 * m, k=0.05)
    for s in (1, -1):
        S = sh if s > 0 else shr; A = P['hand'] if s > 0 else P['handr']; out = unit(A - S)
        # the broad muscles of chest and back, drawn up by the arm
        body.egg(at(s * 0.070, 0.835, 0.066), V(0.078, 0.052, 0.036) * m, 0.028, [unit(V(1, s * 0.25, -s * 0.28)), unit(V(-s * 0.25, 1, 0)), unit(V(s * 0.28, 0, 1))])
        body.cone(at(s * 0.085, 0.86, 0.060), S + out * 0.075 + V(0, -0.006, 0.018), 0.034 * m, 0.022, 0.035)
        body.cone(at(s * 0.118, 0.66, -0.030), S + out * 0.055 + V(0, -0.030, -0.030), 0.040 * m, 0.026, 0.035)
        body.cone(at(s * 0.118, 0.66, -0.030), at(s * 0.085, 0.24, -0.040), 0.040 * m, 0.026, 0.04)
        body.cone(at(0, 1.13, -0.030), S + V(-s * 0.03, 0.022, -0.020), 0.036 * m, 0.032 * m, 0.045)
        body.cone(at(s * 0.014, 1.015, 0.062), S + V(-s * 0.022, 0.020, 0.010), 0.0095, 0.0095, 0.016)
        # the edge of the ribs, standing out over the belly
        arch = [at(s * 0.010, 0.615, 0.094 + 0.010 * E), at(s * 0.045, 0.520, 0.086 + 0.008 * E), at(s * 0.082, 0.415, 0.064 + 0.004 * E), at(s * 0.098, 0.335, 0.020)]
        body.chain(arch, [0.003 + 0.006 * E, 0.003 + 0.007 * E, 0.003 + 0.006 * E, 0.002], 0.040)
        body.egg(at(s * 0.036, 0.33, 0.056), V(0.030, 0.090, 0.018), 0.022)
        # the flank above the hip bone
        body.egg(at(s * 0.112, 0.185, 0.004), V(0.034, 0.042, 0.062), 0.03)
    body.egg(at(0, 0.440, 0.112), V(0.050, 0.055, 0.016 + 0.012 * E), 0.05, sign=-1)
    body.cone(at(0, 0.97, 0.094), at(0, 0.66, 0.121), 0.004, 0.004, 0.020, sign=-1)
    body.cone(at(0, 0.50, 0.082), at(0, 0.24, 0.078), 0.0035, 0.0035, 0.012, sign=-1)
    body.egg(at(0, 0.255, 0.078), V(0.0065, 0.009, 0.014), 0.008, sign=-1)
    for s in (1, -1): body.egg(at(s * 0.084, 0.800, 0.100), V(0.006, 0.006, 0.005), 0.006)
    body.egg(at(0, 1.03, 0.070), V(0.016, 0.014, 0.020), 0.014, sign=-1)
    # ---- neck
    hd = P['head']; T = rot(*P['tilt']); nape = hd + T @ V(0, -0.055, -0.030); gorge = hd + T @ V(0, -0.095, 0.022)
    body.cone(at(0, 1.02, -0.010), nape, 0.052, 0.050, 0.035); body.cone(at(0, 1.02, 0.022), gorge, 0.040, 0.034, 0.03)
    for s in (1, -1): body.cone(at(s * 0.016, 1.015, 0.060), hd + T @ V(s * 0.060, -0.050, -0.020), 0.0095, 0.013, 0.014)

    # ---- arms and hands
    nails, palms = [], []
    for s in (1, -1):
        S, H = (sh, P['hand']) if s > 0 else (shr, P['handr']); d = unit(H - S); wrist = H - d * 0.080 + V(0, 0, 0.004); up = unit(V(0, 1, 0) - d * d[1]); fw = V(0, 0, 1)
        el_ = mix(S, wrist, 0.525) + up * -P['elbow'][1] + fw * P['elbow'][0]; d1, d2 = unit(el_ - S), unit(wrist - el_); u1, u2 = unit(up - d1 * (up @ d1)), unit(up - d2 * (up @ d2)); f1, f2 = np.cross(d1, u1) * s, np.cross(d2, u2) * s
        L1, L2 = np.linalg.norm(el_ - S), np.linalg.norm(wrist - el_)
        body.egg(S + d1 * 0.030 + u1 * 0.010, V(0.072, 0.046, 0.050) * m, 0.03, [d1, u1, f1])
        body.cone(S + d1 * 0.02, el_, 0.035 * m, 0.027, 0.03)
        body.egg(S + d1 * L1 * 0.58 + f1 * 0.014 + u1 * 0.006, V(0.070, 0.027, 0.031) * m, 0.010, [d1, u1, f1]) # biceps
        body.egg(S + d1 * L1 * 0.50 - u1 * 0.016 - f1 * 0.008, V(0.088, 0.031, 0.028) * m, 0.011, [d1, u1, f1]) # triceps
        body.egg(el_ - u2 * 0.012 - f1 * 0.014, V(0.020, 0.016, 0.014), 0.014, [d1, u1, f1])
        body.cone(el_, wrist, 0.030, 0.0185, 0.02)
        body.egg(el_ + d2 * L2 * 0.24 + u2 * 0.014 + f2 * 0.006, V(0.085, 0.023, 0.025) * m, 0.011, [d2, u2, f2]); body.egg(el_ + d2 * L2 * 0.28 - u2 * 0.014 + f2 * 0.004, V(0.090, 0.022, 0.024) * m, 0.011, [d2, u2, f2])
        for o in (0.0095, -0.0095): body.cone(mix(el_, wrist, 0.7) + u2 * o, wrist + u2 * o * 1.25, 0.016, 0.0150, 0.016)
        for o in (0.004, -0.003): body.cone(mix(el_, wrist, 0.55) + f2 * 0.020 + u2 * o * 1.5, wrist + f2 * 0.0155 + u2 * o, 0.003, 0.0026, 0.007) # the strained cords of the wrist
        # the hand: palm to the people, the thumb uppermost
        h, c = d, P['curl']; n = fw; u = up; K = wrist + h * 0.006
        palm = lambda a, b, e: K + h * a + u * b + n * e
        for i, (b, l, r) in enumerate([(0.0285, 0.083, 0.0098), (0.0100, 0.088, 0.0100), (-0.0090, 0.084, 0.0097), (-0.0265, 0.075, 0.0086)]):
            base = palm(l, b, -0.001); body.cone(palm(0.006, b * 0.42, -0.001), base, 0.0135, 0.0115, 0.012)
            fan = unit(h + u * b * (4.2 if P['dead'] else 2.0)); cc = c * (1 + 0.16 * i); q, a = base, 0.0
            for j, (pl, turn) in enumerate([(0.043, 0.55), (0.028, 0.95), (0.021, 0.60)]):
                pl = pl * (1.0, 1.08, 1.02, 0.84)[i]; a += turn * cc; e = q + (fan * np.cos(a) + n * np.sin(a)) * pl; body.cone(q, e, r * (1 - 0.09 * j), r * (0.91 - 0.09 * j), 0.0045 if j else 0.009); q = e
        body.egg(palm(0.034, 0.023, 0.011), V(0.030, 0.014, 0.013), 0.012, [unit(h + u * 0.35), unit(u - h * 0.35), n]); body.egg(palm(0.040, -0.021, 0.009), V(0.033, 0.010, 0.010), 0.012, [h, u, n])
        body.egg(palm(0.050, 0.0, 0.019), V(0.020, 0.014, 0.008), 0.010, [h, u, n], sign=-1)
        body.chain([palm(0.016, 0.020, 0.004), palm(0.046, 0.041, 0.014), palm(0.072, 0.046 - 0.006 * c, 0.022 + 0.012 * c), palm(0.094, 0.043 - 0.014 * c, 0.027 + 0.022 * c)], [0.0135, 0.0115, 0.0108, 0.0085], 0.008)
        nail = palm(0.052, 0.002, 0.012); nails.append((nail, V(0, 0, 1))); palms.append(nail)

    # ---- legs and feet
    feet = []
    for s in (1, -1):
        K_, An, toe = (P['knee'], P['ankle'], unit(P['toe'])) if s > 0 else (P['kneer'], P['ankler'], unit(P['toer'])); Hj = at(s * 0.088, -0.02, 0.0); d1, d2 = unit(K_ - Hj), unit(An - K_); fw = V(0, 0, 1)
        f1, f2 = unit(fw - d1 * d1[2]), unit(fw - d2 * d2[2]); o1, o2 = np.cross(d1, f1) * -s, np.cross(d2, f2) * -s; o1 *= np.sign(o1[0]) * s; o2 *= np.sign(o2[0]) * s; L1, L2 = np.linalg.norm(K_ - Hj), np.linalg.norm(An - K_)
        for c in (body, low):
            c.cone(Hj, K_ - f1 * 0.010, 0.076 * m, 0.040, 0.03)
            c.egg(Hj + d1 * L1 * 0.46 + f1 * 0.020, V(0.150, 0.042, 0.040) * m, 0.03, [d1, o1, f1])
        body.egg(Hj + d1 * L1 * 0.60 + o1 * 0.030 + f1 * 0.008, V(0.120, 0.027, 0.034) * m, 0.025, [d1, o1, f1]); body.egg(Hj + d1 * L1 * 0.78 - o1 * 0.024 + f1 * 0.012, V(0.062, 0.024, 0.026) * m, 0.022, [d1, o1, f1])
        body.egg(Hj + d1 * L1 * 0.55 - f1 * 0.034, V(0.140, 0.040, 0.030) * m, 0.03, [d1, o1, f1])
        kn = unit(f1 + f2); body.egg(K_ + kn * 0.026, V(0.024, 0.022, 0.016), 0.016, [unit(d1 + d2), o1, kn]); body.cone(K_ + kn * 0.022 + d2 * 0.02, K_ + f2 * 0.022 + d2 * 0.062, 0.010, 0.009, 0.014)
        body.cone(K_ + d2 * 0.01, An, 0.036, 0.0235, 0.03)
        for o, l in ((0.018, 0.30), (-0.019, 0.33)): body.egg(K_ + d2 * L2 * l - f2 * 0.030 + o2 * o, V(0.092, 0.028, 0.031) * m, 0.014, [d2, o2, f2])
        body.cone(K_ + d2 * 0.05 + f2 * 0.022, An - d2 * 0.05 + f2 * 0.012, 0.011, 0.010, 0.016) # the shin
        body.cone(mix(K_, An, 0.62) - f2 * 0.026, An - f2 * 0.030 + d2 * 0.02, 0.011, 0.0085, 0.014) # the heel cord
        for o, y in ((0.029, 0.004), (-0.028, -0.008)): body.egg(An + o2 * o + d2 * y, V(0.013, 0.012, 0.012), 0.012)
        dor = unit(f2 * 1.0 - toe * (f2 @ toe)); side = np.cross(toe, dor); side *= np.sign(side[0]) * s; F = lambda a, b, e: An + toe * a + side * b + dor * e
        body.egg(F(-0.030, 0, -0.030), V(0.034, 0.027, 0.032), 0.02, [toe, side, dor])
        for i, (b, l) in enumerate([(-0.027, 0.128), (-0.012, 0.130), (0.002, 0.125), (0.015, 0.117), (0.027, 0.106)]):
            body.cone(F(0.005, b * 0.45, -0.004), F(l, b, -0.036), 0.024 if i < 2 else 0.021, 0.0155 if i == 0 else 0.0125, 0.020 if i else 0.040)
            big = i == 0; r = 0.0125 if big else 0.0086 - 0.0005 * i; tl = (0.046, 0.042, 0.037, 0.032, 0.027)[i]; body.chain([F(l, b, -0.036), F(l + tl * 0.55, b * 1.04, -0.033 if big else -0.030), F(l + tl, b * 1.06, -0.038)], [r, r * 0.98, r * 0.92], 0.0055)
            if i < 4: body.cone(F(0.03, b * 0.5, 0.016 - i * 0.002), F(l - 0.01, b, -0.021), 0.0026, 0.0024, 0.007)
        feet.append((F(0.078, 0, -0.004), dor, toe))
    nails += [(feet[1][0], feet[1][1])] if P['dead'] else [(f[0], f[1]) for f in feet]

    tab = body.table(); hips = low.table()
    wound = at(-0.100, 0.60, 0.082)
    def flesh(Q):
        d = fields(tab, Q); u = (Q[:, 1] - hip[1]) / rise; c = mix(hip[None], top[None], u[:, None]); x = Q[:, 0] - c[:, 0] + P['sway'] * np.sin(np.pi * np.clip(u, 0, 1)) * 0.8; ax = np.abs(x)
        near = (np.abs(d) < 0.02) & (u > 0.25) & (u < 0.95) & (ax < 0.17)
        # ribs: they slope down and outward, plainest at the side, and faint where muscle covers them
        slope = (u - 0.05) * rise + ax * 0.42; side = ss(0.045, 0.095, ax) * ss(0.28, 0.40, u) * ss(0.86, 0.70, u); show = (0.0006 + 0.0011 * E) * side
        d = d - np.where(near, show * (np.cos(slope * 2 * np.pi / 0.031) - 0.2), 0)
        # the wound of the lance, in his right side
        q = Q - wound; a = unit(V(1, -0.35, 0)); l = q @ a; h = q[:, 1] - l * a[1]; return d + 0.0045 * np.exp(-(l / 0.013) ** 4) * np.exp(-(h / 0.0032) ** 2) * (np.abs(d) < 0.02)
    lo, hi = V(-0.98, -0.06, -0.06), V(0.98, 1.86, 0.42)
    p, n, t = skin(flesh, lo, hi, cell)
    # ---- blood, sparingly: from the nails, and from the side
    reg = np.zeros(len(p), int)
    def stain(path, r):
        path = np.array(path); a, b = path[:-1], path[1:]
        for i in range(len(a)):
            e = b[i] - a[i]; k = np.clip((p - a[i]) @ e / (e @ e), 0, 1); w = np.linalg.norm(p - a[i] - k[:, None] * e, axis=1); reg[(w < r * (1 - 0.55 * (i + k) / len(a)))] = 11
    def run(start, drop, sway, steps=14, seed=1.0):
        """A trickle follows the skin downward."""
        q = np.array(start, float); out = [q.copy()]
        for i in range(steps):
            q = q + V(np.sin(i * 1.3 + seed) * sway, -drop / steps, 0)
            for _ in range(4): g = grad(flesh, q[None])[0]; q = q - g * flesh(q[None])[0]
            out.append(q.copy())
        return out
    if P['dead']:
        stain(run(wound, 0.16, 0.0012), 0.0058); stain(run(wound + V(0.014, -0.004, 0), 0.10, 0.001, seed=3.0), 0.0042)
        for q in palms: stain(run(q + V(0, 0, 0.004), 0.034, 0.0006, 8), 0.0062); stain([q + V(-np.sign(q[0]) * 0.004 * i, -0.0045 * i ** 1.1, 0) for i in range(3)], 0.006)
        stain(run(feet[1][0], 0.085, 0.0012, 10), 0.0058)
    else:
        for q in palms + [f[0] for f in feet]: stain([q - V(0.003, 0, 0), q + V(0.003, 0, 0)], 0.010)
        stain([wound - V(0.01, 0, 0), wound + V(0.01, 0, 0)], 0.006)
    keep = flesh(p) ; parts.append(('skin', p, n, t, reg, 1.5))

    # ---- the nails
    for q, d in nails:
        d = unit(d); g = flesh((q + d * np.linspace(-0.03, 0.05, 60)[:, None])); i = int(np.argmax(g > 0)); z = q + d * np.linspace(-0.03, 0.05, 60)[i]
        pr = [(0.0042, -0.01), (0.0042, 0.006), (0.0105, 0.007), (0.0100, 0.011), (0.0045, 0.0145)]; parts.append(('leather', *tube([z + d * h for _, h in pr], [r for r, _ in pr], 8), None, 1.4))

    # ---- the cloth about his loins
    kind = P['cloth']; knot = at(*{'long': (-0.150, 0.13, 0.035), 'short': (0.150, 0.10, 0.030), 'knee': (0.0, 0.14, 0.108)}[kind])
    def round_(Q):
        u = Q[:, 1]; c = at(0, 0.03, 0); return np.arctan2(Q[:, 0] - c[0], Q[:, 2] - c[2] + 0.0)
    def belt(th): return hip[1] + {'long': 0.060 + 0.016 * np.sin(th - 0.4), 'short': 0.030 + 0.020 * np.sin(-th - 0.3), 'knee': 0.072 - 0.006 * np.cos(th)}[kind]
    def hem(th):
        if kind == 'long': return hip[1] - 0.235 - 0.075 * np.sin(th + 0.5) - 0.030 * np.cos(2 * th) + 0.010 * np.sin(5 * th + 1)
        if kind == 'short': return hip[1] - 0.125 + 0.035 * np.sin(th) - 0.025 * np.cos(th) + 0.004 * np.sin(8 * th)
        return hip[1] - 0.400 + 0.018 * np.cos(th) ** 2 * (np.cos(th) > 0) + 0.008 * np.sin(11 * th)
    rid = lambda x: np.abs(np.cos(x)) ** 0.75
    def folds(Q, th):
        if kind == 'knee': # stiff pleats that open from the knot, as the goldsmiths of the time drew them
            v = np.clip((belt(th) - Q[:, 1]) / 0.4, 0, 1); fan = th * (7.5 - 1.5 * v); return 0.003 + (0.004 + 0.016 * v) * rid(fan) + 0.0045 * v * rid(fan * 2 + 0.6) + 0.010 * G(np.sin((th) * 1.0), 0.16) * (np.cos(th) > 0) * v
        # the cloth is drawn round to the knot: before, it hangs in deep bows; at the sides and behind it falls straight
        L_ = kind == 'long'; t_ = th - (0.35 if L_ else -0.25); w = np.exp(-(np.abs(t_) / 1.30) ** 5); v = np.clip((belt(th) - Q[:, 1]) / (0.26 if L_ else 0.15), 0, 1)
        c_ = Q[:, 1] - hip[1] - (0.165 if L_ else 0.075) * t_ ** 2 + 0.040 * t_ + 0.010 * np.sin(2.6 * t_ + 1); big = 0.060 if L_ else 0.042
        sw = rid(np.pi * c_ / big + 0.55 * np.sin(1.7 * th + 9 * Q[:, 1]) + 0.4); fine = rid(np.pi * c_ / (big * 0.37) + 1.3 * np.sin(2.1 * th))
        lull = 0.62 + 0.38 * np.sin(3.1 * th + 21 * Q[:, 1] + 1.0); fall = (0.004 + 0.015 * v) * (rid(th * 5.5 + 0.9 * np.sin(2 * th) + 2.5 * Q[:, 1]) + 0.3 * rid(th * 13 + 1.2 * np.sin(3 * th)))
        gather = np.exp(-np.linalg.norm(Q - knot, axis=1) / 0.07); return w * ((0.024 if L_ else 0.015) * sw * lull + 0.004 * fine) * (0.35 + 0.65 * ss(0, 0.3, v)) * (1 - gather) + (1 - w) * fall * (1 - 0.6 * gather)
    soft = hips.copy(); soft[:, 1] = 0.050 if kind != 'knee' else 0.060
    if kind == 'knee': J = Clay(); J.cone(hip + V(0, -0.10, 0.0), hip + V(0, -0.46, 0.022), 0.088, 0.070, 0.05); soft = np.vstack([soft, J.table()])
    def cloth(Q):
        th = round_(Q); b, h = belt(th), hem(th); d = np.minimum(fields(soft, Q), fields(tab, Q) - 0.001); roll = (0.012 if kind != 'knee' else 0.008) * G(Q[:, 1] - b + 0.012, 0.014) * (0.7 + 0.3 * rid((Q[:, 1] - b) * 160 + th * 5))
        flare = (0.016 if kind != 'knee' else 0.008) * np.clip((b - Q[:, 1]) / 0.3, 0, 1) ** 1.3; o = d - 0.006 - flare - folds(Q, th) - roll; inside = -(d - 0.0005 - flare * 0.8)
        up, dn = Q[:, 1] - b, h - Q[:, 1]; e = np.maximum(np.maximum(o, up), dn); hollow = np.maximum(inside, -(Q[:, 1] - h - 0.03)) # hollow only near the hem
        return np.maximum(e, np.where(Q[:, 1] < h + 0.03, inside, -1))
    c = at(0, 0, 0); parts.append(('white', *skin(cloth, V(c[0] - 0.30, hip[1] - 0.52, -0.06), V(c[0] + 0.30, hip[1] + 0.13, 0.42), cell, 0.045), None, 1.2))
    # the end of it, falling from the knot in turned pleats
    def tail(k0, width, length, n_, dirx, seed, out=0.030):
        rows = []
        for j in range(60):
            v = j / 59; row = []
            for i in range(97):
                s_ = i / 96; w = width * (0.35 + 0.65 * v ** 0.6); tri = abs(((n_ * s_ + 0.5) % 1) * 2 - 1); x = dirx * w * (s_ - 0.35); z = out * (0.35 + 0.65 * v ** 0.5) * np.cos(2 * np.pi * n_ * s_ + seed); y = -v * length * (0.84 + 0.16 * tri) * (1 - 0.30 * s_)
                row.append(k0 + V(x + 0.008 * np.sin(v * 5 + seed) * v, y, 0.030 + z + 0.010 * np.sin(4 * v + seed)))
            rows.append(row)
        Q = np.array(rows); f = Q.reshape(-1, 3)
        for _ in range(4): d = np.minimum(fields(tab, f), fields(soft, f)) - 0.014; g = grad(lambda q: np.minimum(fields(tab, q), fields(soft, q)), f); f = f + g * np.maximum(0, -d)[:, None]
        Q = f.reshape(Q.shape); a = grid(Q); th_ = Q - a[1].reshape(Q.shape) * 0.0055; out_ = [a, grid(th_, flip=True)]
        edge = np.stack([np.concatenate([Q[:, 0], Q[-1], Q[::-1, -1]]), np.concatenate([th_[:, 0], th_[-1], th_[::-1, -1]])]); e1 = grid(edge); e2 = grid(edge, flip=True); return out_ + [e1, e2]
    def tie(k0, r):
        K = Clay(); K.egg(k0 + V(0, 0, 0.016), V(0.026, 0.030, 0.024) * r, 0.01); K.cone(k0 + V(-0.030, 0.020, 0.008) * r, k0 + V(0.024, -0.016, 0.026) * r, 0.013 * r, 0.016 * r, 0.006); K.cone(k0 + V(0.030, 0.018, 0.006) * r, k0 + V(-0.016, -0.022, 0.022) * r, 0.014 * r, 0.014 * r, 0.006); kt = K.table()
        return skin(lambda Q: fields(kt, Q) - 0.0022 * r * rid((Q[:, 0] - k0[0]) * 190 + (Q[:, 1] - k0[1]) * 150), k0 - 0.07, k0 + 0.075, 0.002)
    parts.append(('white', *tie(knot, 1.15), None, 1.3))
    for a in {'long': lambda: tail(knot + V(-0.012, -0.010, 0), 0.125, 0.40, 3.5, -1, 0.4, 0.024), 'short': lambda: tail(knot + V(0.008, -0.010, 0), 0.100, 0.17, 3, 1, 0.9, 0.018), 'knee': lambda: tail(knot + V(0.006, -0.012, 0.004), 0.080, 0.345, 3, -1, 0.0, 0.014)}[kind](): parts.append(('white', *a, None, 1.2))

    # ---- the head
    fp = (0.0 if P['dead'] else 0.15, P['gaunt'], P['frown'], 0.5 * P['gaunt'], P['eyes']); world = lambda q: hd + np.asarray(q) @ T.T
    i = np.arange(420) / 420; s = -180 + 360 * i + 24 * np.sin(2 * np.pi * i); f = 178.5 - 177.0 * np.arange(331) / 330; S, F = np.meshgrid(s, f); q = skull(S, F); q[..., 2] += face(np.abs(q[..., 0]), q[..., 1], fp) * ss(80, 55, np.abs(S)); hp, hn, ht = grid(q, True)
    if (hn * hp).sum() < 0: hn, ht = -hn, ht[:, ::-1]
    X, z = np.abs(hp[:, 0]), hp[:, 1]; r = np.zeros(len(hp), int); front = hp[:, 2] > 0.05; mm = 1 - (hp[:, 0] / 0.024) ** 2
    r[front & (mm > 0) & (z < -0.0742 + 0.0070 * mm) & (z > -0.0742 - 0.0095 * mm)] = 15
    if P['eyes'] > 0: e = front & (z < eu(X) * P['eyes']) & (z > el(X)) & (np.abs(X - 0.0315) < 0.0175); r[e] = 13; r[e & (np.hypot(X - 0.0315, z - 0.0014) < 0.0056)] = 14
    B = np.abs(X - 0.034); r[front & (B < 0.022) & (np.abs(z - 0.0245 - 0.004 * (1 - (B / 0.028) ** 2)) < 0.0024 * (1 - (B / 0.024) ** 2) + 0.0004)] = 1
    if P['crown'] == 'thorns': # a few drops under the thorns
        for a, l in ((-22, 0.030), (9, 0.022), (31, 0.034)): x0 = 0.077 * np.sin(R(a)); r[front & (np.abs(hp[:, 0] - x0 - 0.0015 * np.sin(z * 200)) < 0.0017) & (z < 0.066) & (z > 0.060 - l)] = 11
    parts.append(('skin', world(hp), hn @ T.T, ht, r, 3))
    for s_ in (1, -1):
        e = tube([(s_ * 0.075, -0.030, 0.004), (s_ * 0.081, -0.010, 0.006), (s_ * 0.084, 0.008, -0.002), (s_ * 0.085, 0.010, -0.014), (s_ * 0.083, -0.002, -0.021), (s_ * 0.079, -0.018, -0.012), (s_ * 0.076, -0.034, 0.0)], [0.004] + [0.005] * 6, 10); parts.append(('skin', world(e[0]), e[1] @ T.T, e[2], None, 1.5))

    # ---- hair: locks lie on the skull as far as the ear, then hang straight down in the world and come to rest on whatever is beneath
    a, b = np.meshgrid(360 * np.arange(300) / 300, 112 - 111.9 * np.arange(91) / 90); sc = skull(a, b); w = np.abs((a + 180) % 360 - 180) + 60 * ss(62, 30, b); nn = sc / V(0.6, 1.4, 0.9); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); c_ = grid(sc + nn * (0.010 * ss(36, 62, w) - 0.004 + 0.0042 * rid_(sc[..., 2] * 300 + 3.0 * np.sin(np.abs(sc[..., 0]) * 42) + R(b) * 2) * ss(0, 0.008, np.abs(sc[..., 0])) - 0.002)[..., None], True)
    if (c_[1] * c_[0]).sum() < 0: c_ = (c_[0], -c_[1], c_[2][:, ::-1])
    parts.append(('hair', world(c_[0]), c_[1] @ T.T, c_[2], None, 1.15))
    rng = np.random.default_rng(3); ground = lambda q: np.minimum(fields(tab, q), 1)
    def lock(s0, f0, se, length, o, a, ph, rad):
        pts = [world(onskull(mix(s0, se, ss(0, 1, v)), mix(f0, 98, v), mix(0.005, o, ss(0, 0.7, v)))) for v in np.linspace(0, 1, 22)]; last = pts[-1]; away = T @ V(np.sin(R(se)), 0, np.cos(R(se)) * 0.9); away[1] = 0
        side = T @ V(np.cos(R(se)), 0, -np.sin(R(se))); q = last.copy(); step = length / 24; v_ = pts[-1] - pts[-2]; v_ = v_ / np.linalg.norm(v_) * step
        for j in range(1, 25):
            v_ = v_ * 0.72 + V(0, -step, 0) * 0.28; v_ = v_ / np.linalg.norm(v_) * step; q = q + v_; w_ = q + side * a * np.sin(j * 0.62 + ph) * min(1, j / 6) + away * 0.003 * np.sin(j * 0.5 + ph)
            for _ in range(3):
                d = ground(w_[None])[0]
                if d < rad * 0.8 + 0.001: g = grad(ground, w_[None])[0]; push = g * (rad * 0.8 + 0.001 - d); w_ = w_ + push; q = q + push
            pts.append(w_)
        n_ = len(pts); R_ = [rad * (0.55 + 0.45 * np.sin(np.pi * min(1, 0.15 + j / n_)) ** 0.5) * (1 if j < n_ - 9 else 1 - 0.75 * (j - n_ + 9) / 9) for j in range(n_)]; return tube(pts, R_, 9)
    wave = 0.0045 if name != 'reigning' else 0.0030; long_ = {'suffering': 0.185, 'reigning': 0.215, 'atrest': 0.165}[name]
    for k in range(19):
        for s_ in (1, -1): g = 44 - 88 * k / 18; parts.append(('hair', *lock(s_ * (4 if g > 0 else 176), max(3, abs(g)), s_ * (62 + 114 * (k / 18) ** 0.9), long_ + 0.03 * rng.random(), 0.013 + 0.004 * (k % 2), wave, 1.98 * k + s_, 0.0092), None, 1.15))
    for k in range(13):
        for s_ in (1, -1): g = 40 - 80 * k / 12; parts.append(('hair', *lock(s_ * (4 if g > 0 else 176), max(3, abs(g)), s_ * (70 + 102 * k / 12), long_ - 0.01 + 0.03 * rng.random(), 0.007, wave, 1.7 * k, 0.011), None, 1.15))
    # ---- beard: short, parted in two at the chin
    L = {'suffering': 0.036, 'reigning': 0.030, 'atrest': 0.032}[name]; bm = Clay(); bm.egg(V(0, -0.095 - L * 0.30, 0.056), V(0.046, 0.030 + L * 0.5, 0.031), 0.01); q = skin(lambda Q: fields(bm.table(), Q), V(-0.07, -0.2, 0), V(0.07, 0, 0.12), 0.0012)
    # Its sides are combed into waved locks, so that no bare shape shows between the curls.
    e_, n_e = q[0], q[1]; turn_ = np.arctan2(e_[:, 0], e_[:, 2] - 0.026); comb = lambda v, t: rid_(t * 9 + 1.1 * np.sin(v * 130 + 2.2 * t)) + 0.5 * rid_(t * 21 + 0.8 * np.sin(v * 170 + 3 * t)); w_ = e_ + n_e * (0.0042 * comb(e_[:, 1], turn_) - 0.001)[:, None]
    fn = np.cross(w_[q[2][:, 1]] - w_[q[2][:, 0]], w_[q[2][:, 2]] - w_[q[2][:, 0]]); vn = np.zeros_like(w_); [np.add.at(vn, q[2][:, i], fn) for i in range(3)]; vn *= np.sign((vn * n_e).sum()); locks = [(w_, vn / np.maximum(1e-12, np.linalg.norm(vn, axis=1))[:, None], q[2])]
    S, F = np.meshgrid(np.linspace(-92, 92, 560), np.linspace(70, 176, 330)); q = skull(S, F); q[..., 2] += face(np.abs(q[..., 0]), q[..., 1], fp) * ss(80, 55, np.abs(S)); X, z = np.abs(q[..., 0]), q[..., 1]; nn = grid(q)[1].reshape(q.shape); nn *= np.sign((nn * q).sum())
    line = -0.034 - 0.030 * ss(0.066, 0.046, X) - 0.022 * ss(0.040, 0.026, X) # where it begins on the cheek
    full = ss(line + 0.003, line - 0.012, z); lip = ss(0.0295, 0.0250, X) * ss(-0.0600, -0.0640, z) * ss(-0.0935, -0.0885, z); tache = ss(-0.0560, -0.0600, z) * ss(0.046, 0.038, X) * ss(-0.0665 - 0.35 * X - 0.0035, -0.0665 - 0.35 * X + 0.0005, z) * ss(0.0, 0.004, X)
    chin_ = G(X, 0.007) * ss(-0.0855, -0.0895, z); M = np.maximum(np.maximum(full * (1 - lip), tache), chin_); M = M * ss(92, 84, np.abs(S)) * ss(174, 160, F)
    strand = np.where(tache > full * (1 - lip), rid_((z + 0.45 * X) * 900), rid_(R(S) * 24 + 0.9 * np.sin(z * 210 + S * 0.10) + 0.5 * np.sin(z * 90))); thick = 0.0045 + 0.0055 * ss(-0.060, -0.100, z)
    g = grid(q + nn * (M * (thick + 0.0028 * strand) - 0.0030)[..., None]); locks.append(g if (g[1] * g[0]).sum() > 0 else (g[0], -g[1], g[2][:, ::-1]))
    def whisker(k, z0, l, o, ph, rr):
        pts = []
        for u in np.linspace(0, 1, 30): x = 0.070 * k * (1 - 0.55 * u * u) + (0.012 * np.sign(k or 1) * u * u if abs(k) < 0.35 else 0) + 0.0035 * np.sin(5.5 * u * np.pi + ph) * (0.3 + 0.7 * u); pts.append((x, z0 - l * (1 - 0.42 * abs(k)) * u, mix(bottomed(0.070 * k, z0) + o, 0.086 + o + 0.010 * np.sin(np.pi * u) - 0.030 * abs(k), ss(0, 0.55, u))))
        return tube(pts, [rr * (0.5 + 0.5 * min(1, j / 5)) * (1 - 0.7 * ss(16, 29, j)) for j in range(30)])
    for k in range(17): x = (k - 8) / 15; locks.append(whisker(x, -0.086 + 0.074 * ss(0.35, 1, abs(x)), L + 0.030, 0.001, 0.8 * k, 0.0058))
    for k in range(12): x = (k - 5.5) / 13; locks.append(whisker(x, -0.090 + 0.05 * ss(0.3, 0.9, abs(x)), L + 0.016 * rng.random(), 0.006, 1.1 * k + 1, 0.0056))
    for l in locks: parts.append(('hair', world(l[0]), l[1] @ T.T, l[2], None, 1.3))

    # ---- what he is crowned with
    if P['crown'] == 'thorns':
        for k in range(3):
            pts = []
            for a in np.linspace(0, 360, 109): ph = R(a) * 7 + k * 2 * np.pi / 3; pts.append(world(onskull(a, 61 + 10 * ss(20, 170, abs((a + 180) % 360 - 180)) + 4.2 * np.sin(ph), 0.017 + 0.0065 * np.cos(ph))))
            parts.append(('wood', *tube(pts, 0.0042, 7), None, 1.5))
        for k in range(30):
            a = k * 12 + 5 * np.sin(k * 2.1); f_ = 61 + 10 * ss(20, 170, abs((a + 180) % 360 - 180)); q0 = onskull(a, f_ + 4 * np.sin(k * 1.7), 0.020); o = unit(q0 - onskull(a, f_, 0.0)) + 0.9 * V(np.sin(k * 2.4), np.cos(k * 3.1), np.sin(k * 1.3 + 1)) * 0.8; o = unit(o); parts.append(('wood', *tube([world(q0), world(q0 + o * 0.012), world(q0 + o * 0.029)], [0.0030, 0.0020, 0.0003], 6), None, 1.3))
    elif P['crown'] == 'king':
        rows = []; ring = np.arange(145) / 144 * 2 * np.pi; E_ = lambda a, h, o: V((0.0905 + o) * np.sin(a), h, (0.1080 + o) * np.cos(a) - 0.001)
        sect = [(0.040, 0), (0.040, 0.007), (0.045, 0.0085), (0.048, 0.006), (0.066, 0.006), (0.069, 0.0085), (0.074, 0.007), (0.074, 0)]; g = grid(np.array([[E_(a, h, o) for a in ring[:-1]] for h, o in sect + sect[:1]]), True)
        mid = g[1] @ V(0, 0, 0) ; c0 = g[0] - V(0, 0.057, 0); 
        if (g[1] * c0 * V(1, 0, 1)).sum() < 0: g = (g[0], -g[1], g[2][:, ::-1])
        parts.append(('gold', world(g[0]), g[1] @ T.T, g[2], None, 1.7))
        for k in range(8):
            a = k * np.pi / 4; n_ = unit(V(np.sin(a) / 0.09, 0, np.cos(a) / 0.108)); tn = V(n_[2], 0, -n_[0]); fl = Clay(); o = E_(a, 0.072, 0.004); up = V(0, 1, 0)
            fl.cone(o, o + up * 0.020, 0.0055, 0.004, 0.006); fl.egg(o + up * 0.034, V(0.0075, 0.016, 0.004), 0.005, [tn, up, n_])
            for s_ in (1, -1): fl.egg(o + up * 0.022 + tn * s_ * 0.0115, V(0.010, 0.0062, 0.004), 0.005, [unit(tn + up * s_ * 0.5), unit(up - tn * s_ * 0.5), n_])
            ft = fl.table(); q = skin(lambda Q: fields(ft, Q), o - V(0.035, 0.02, 0.035), o + V(0.035, 0.06, 0.035), 0.0016); parts.append(('gold', world(q[0]), q[1] @ T.T, q[2], None, 1.7))
            for kk, col in ((a + np.pi / 8, 'red' if k % 2 else 'blue'),): j = Clay(); j.egg(E_(kk, 0.057, 0.0065), V(0.0065, 0.0065, 0.0055), 0.002); jt = j.table(); c1 = E_(kk, 0.057, 0.0065); q = skin(lambda Q: fields(jt, Q), c1 - 0.011, c1 + 0.011, 0.0014); parts.append((col, world(q[0]), q[1] @ T.T, q[2], None, 1.3))

    # ---- one mesh, standing on y = 0
    pos, nor, reg, care, idx, o = [], [], [], [], [], 0
    for region, p, n, t, r, k in parts: pos.append(p); nor.append(n); reg.append(np.full(len(p), REGIONS.index(region)) if r is None else r); care.append(np.full(len(p), float(k))); idx.append(t + o); o += len(p)
    pos = np.concatenate(pos); near = np.array(palms + [feet[1][0]] )
    care = np.concatenate(care); 
    for q, r_ in [(x, 0.13) for x in palms] + [(f[0], 0.15) for f in feet]: care[(np.linalg.norm(pos - q, axis=1) < r_) & (care == 1.5)] = 2.0
    y0 = pos[:, 1].min(); pos[:, 1] -= y0
    return pos, np.concatenate(nor), np.concatenate(reg), care, np.concatenate(idx), dict(hand=[*(palms[0] - V(0, y0, 0))], handr=[*(palms[1] - V(0, y0, 0))], foot=[*(feet[1][0] - V(0, y0, 0))], head=[*(hd - V(0, y0, 0))], high=float(pos[:, 1].max()), wide=float(np.ptp(pos[:, 0])), deep=float(pos[:, 2].max()), back=float(pos[:, 2].min()))

if __name__ == '__main__':
    import json
    name, out, *rest = sys.argv[1:]; o = dict(a.split('=') for a in rest); pos, nor, reg, care, idx, facts = sculpt(name, float(o.get('cell', 0.0022)))
    with open(out, 'wb') as f:
        np.array([len(pos), len(idx)], np.uint32).tofile(f); pos.astype(np.float32).tofile(f); nor.astype(np.float32).tofile(f); care.astype(np.float32).tofile(f); idx.astype(np.uint32).tofile(f); reg.astype(np.uint8).tofile(f)
    print(json.dumps({'name': name, 'triangles': len(idx), **{k: [round(x, 3) for x in v] if isinstance(v, list) else round(v, 3) for k, v in facts.items()}}))
