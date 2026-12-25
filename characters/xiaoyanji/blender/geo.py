"""几何工具：头部、毛束、SDF 身体、旋转裙面 | Geometry kit: head, locks, SDF body, lofted cloth."""

import numpy as np
from skimage import measure

PI = np.pi
HEAD = np.array([0, 0, 2.61])


def norm(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Part:
    """一个网格部件 | One mesh part. uv is per-vertex unless uvl (per-face-corner) is given."""

    def __init__(s, name, V, F, mat, row=0, t=None, uv=None, uvl=None, sway=None):
        s.name, s.V, s.F, s.mat, s.row = name, np.asarray(V, float), F, mat, row
        s.t = np.full(len(s.V), 0.5) if t is None else np.broadcast_to(np.asarray(t, float), (len(s.V),))
        s.uv, s.uvl = uv, uvl
        s.sway = np.zeros(len(s.V)) if sway is None else np.broadcast_to(np.asarray(sway, float), (len(s.V),))

    def mirror(s, name=None):
        V = s.V * [-1, 1, 1]
        return Part(
            name or s.name + '_R',
            V,
            [tuple(f[::-1]) for f in s.F],
            s.mat,
            s.row,
            s.t,
            s.uv,
            None if s.uvl is None else [u[::-1] for u in s.uvl],
            s.sway,
        )

    def move(s, M=None, o=(0, 0, 0)):
        if M is not None:
            s.V = s.V @ np.asarray(M).T
        s.V = s.V + np.asarray(o)
        return s


def grid_faces(n, m, wrap=False):
    F = []
    for i in range(n - 1):
        for j in range(m if wrap else m - 1):
            k = (j + 1) % m
            F.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    return F


def rot(axis, deg):
    a = norm(axis)
    th = np.radians(deg)
    c, s = np.cos(th), np.sin(th)
    x, y, z = a
    return np.array(
        [
            [c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
            [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
            [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)],
        ]
    )


# ---------- 头 | head ----------
class Head:
    def __init__(s, cheek=0.06, chin=0.03, width=1.0, taper=0.12, height=0.95, jaw=0.0):
        s.cheek, s.chin, s.width, s.taper, s.height, s.jaw = cheek, chin, width, taper, height, jaw

    def r(s, d):
        d = norm(d)
        x, y, z = d[..., 0], d[..., 1], d[..., 2]
        a = s.width * (1 - s.taper * sstep(0.05, -0.95, z))
        b = np.where(y < 0, 0.90, 0.97)
        c = np.where(z > 0, 0.98, s.height)
        r = 1 / np.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2)

        def bump(p, amp, sig):
            ang = np.arccos(np.clip(d @ norm(p), -1, 1))
            return amp * np.exp(-((ang / sig) ** 2))

        for sx in (-1, 1):
            r = r + bump((sx * 0.60, -0.66, -0.40), s.cheek, 0.40)
            r = r + bump((sx * 0.42, -0.90, -0.06), -0.030, 0.24)
            r = r + bump((sx * 0.55, -0.40, -0.78), -s.jaw, 0.35)
        r = r + bump((0, -0.80, -0.62), s.chin, 0.20) + bump((0, -1, -0.235), 0.038, 0.075) + bump((0, -0.98, -0.33), 0.012, 0.16)
        return r

    def surf(s, az, el, off=0.0):
        """方位角 az（0=正面，正=角色左侧 +x）、仰角 el → 表面点 | surface point from azimuth / elevation."""
        az, el = np.radians(az), np.radians(el)
        d = np.stack([np.sin(az) * np.cos(el), -np.cos(az) * np.cos(el), np.sin(el) * np.ones_like(az)], -1)
        return HEAD + d * (s.r(d) + off)[..., None]

    def mesh(s, n=120, m=160):
        th = np.linspace(0, PI, n)[:, None]
        ph = np.linspace(0, 2 * PI, m, endpoint=False)[None]
        d = np.stack([np.sin(th) * np.sin(ph), np.cos(th) * np.ones_like(ph), np.sin(th) * np.cos(ph)], -1)  # 极点在前后 | poles front/back
        d = d.reshape(-1, 3)
        d[:, 1] *= -1
        V = d * s.r(d)[:, None]
        F = grid_faces(n, m, True)
        uvl = []
        for f in F:
            c = V[list(f)]
            if c[:, 1].mean() < 0.02:
                uvl.append([(0.5 + p[0] / 2.4, 0.5 + p[2] / 2.4) for p in c])
            else:
                uvl.append([(0.02, 0.02)] * 4)
        return Part('head', V + HEAD, F, 'face', uvl=uvl)

    def cap(s, line, off=0.06, row=0, t=0.05, n=110, m=160, mat='hair'):
        """头皮发壳；line(az)->发际线仰角 | scalp shell above a hairline."""
        el = np.linspace(-85, 90, n)[:, None]
        az = np.linspace(-180, 180, m, endpoint=False)[None]
        el2 = np.broadcast_to(el, (n, m))
        az2 = np.broadcast_to(az, (n, m))
        h = el2 - line(az2)
        o = -0.03 + (off + 0.03) * sstep(-3, 9, h)
        V = s.surf(az2, el2, o).reshape(-1, 3)
        h = h.reshape(-1)
        F = [f for f in grid_faces(n, m, True) if h[list(f)].max() > -4]
        return compact(Part('cap', V, F, mat, row, t))


def compact(p):
    used = np.zeros(len(p.V), bool)
    for f in p.F:
        used[list(f)] = True
    idx = np.cumsum(used) - 1
    p.V = p.V[used]
    p.t = np.asarray(p.t)[used]
    p.sway = np.asarray(p.sway)[used]
    if p.uv is not None:
        p.uv = np.asarray(p.uv)[used]
    p.F = [tuple(int(idx[i]) for i in f) for f in p.F]
    return p


# ---------- 曲线与毛束 | curves and flame locks ----------
def spline(P, n):
    """向心 Catmull-Rom | centripetal Catmull-Rom through control points."""
    P = np.asarray(P, float)
    if len(P) == 2:
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n)[:, None]
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    k = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(Q, axis=0), axis=1), 1e-6) ** 0.5)])
    u = np.linspace(k[1], k[-2], n)
    out = []
    for x in u:
        i = int(np.clip(np.searchsorted(k, x, 'right') - 1, 1, len(Q) - 3))
        t0, t1, t2, t3 = k[i - 1 : i + 3]
        p0, p1, p2, p3 = Q[i - 1 : i + 3]
        A1 = (t1 - x) / (t1 - t0) * p0 + (x - t0) / (t1 - t0) * p1
        A2 = (t2 - x) / (t2 - t1) * p1 + (x - t1) / (t2 - t1) * p2
        A3 = (t3 - x) / (t3 - t2) * p2 + (x - t2) / (t3 - t2) * p3
        B1 = (t2 - x) / (t2 - t0) * A1 + (x - t0) / (t2 - t0) * A2
        B2 = (t3 - x) / (t3 - t1) * A2 + (x - t1) / (t3 - t1) * A3
        out.append((t2 - x) / (t2 - t1) * B1 + (x - t1) / (t2 - t1) * B2)
    out = np.array(out)
    # 等弧长重采样 | resample evenly by arc length
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))])
    g = np.linspace(0, L[-1], n)
    return np.stack([np.interp(g, L, out[:, i]) for i in range(3)], 1)


FLAME = [(0, 0.62), (0.18, 0.95), (0.34, 1.0), (0.55, 0.80), (0.75, 0.47), (0.9, 0.19), (1, 0.0)]
HAIR = [(0, 0.70), (0.2, 0.95), (0.5, 1.0), (0.75, 0.72), (0.92, 0.30), (1, 0.0)]
TUBE = [(0, 1), (1, 1)]


def prof(tab, t):
    a = np.array(tab)
    from scipy.interpolate import PchipInterpolator

    return np.maximum(PchipInterpolator(a[:, 0], a[:, 1])(t), 0)


def lock(
    P,
    w,
    h=None,
    n=30,
    k=12,
    up=None,
    profile=FLAME,
    ridge=0.35,
    row=0,
    t0=0.0,
    t1=1.0,
    twist=0.0,
    mat='hair',
    sway=(0, 1.0),
    name='lock',
    center=HEAD,
    cup=0.0,
):
    """火焰毛束：沿曲线放样，带脊线的扁截面 | flame lock lofted along a curve with a ridged flat section."""
    C = spline(P, n)
    h = w * 0.5 if h is None else h
    t = np.linspace(0, 1, n)
    T = norm(np.gradient(C, axis=0))
    pr = prof(profile, t)
    V = []
    a = np.linspace(0, 2 * PI, k, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)
    X = np.sign(ca) * np.abs(ca) ** 0.9
    Y = np.sign(sa) * np.abs(sa) ** (1 + ridge)
    prevU = None
    for i in range(n):
        if up is None:
            u = C[i] - center
        else:
            u = np.asarray(up, float) if np.ndim(up) == 1 else np.asarray(up)[i]
        u = u - T[i] * (u @ T[i])
        if np.linalg.norm(u) < 0.05 and prevU is not None:
            u = prevU - T[i] * (prevU @ T[i])
        u = norm(u)
        if prevU is not None:
            u = norm(u * 0.35 + norm(prevU - T[i] * (prevU @ T[i])) * 0.65)
        prevU = u
        q = u
        if twist:
            q = rot(T[i], twist * t[i]) @ u
        s = np.cross(T[i], q)
        V.append(C[i] + pr[i] * (np.outer(X * w, s) + np.outer(Y * h - cup * w * X * X, q)))
    V = np.concatenate(V)
    F = grid_faces(n, k, True)
    F.append(tuple(range(k))[::-1])
    tt = np.repeat(t0 + (t1 - t0) * t, k)
    sw = np.repeat(sway[0] + (sway[1] - sway[0]) * t**1.5, k)
    return Part(name, V, F, mat, row, tt, sway=sw)


def tube(P, r, n=60, k=10, closed=False, **kw):
    C = spline(P, n) if not closed else np.asarray(P, float)
    n = len(C)
    r = np.broadcast_to(r, (n,))
    T = norm(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if closed else norm(np.gradient(C, axis=0))
    u = np.cross(T[0], [0, 0, 1.0])
    u = np.array([1.0, 0, 0]) if np.linalg.norm(u) < 0.1 else u
    V = []
    a = np.linspace(0, 2 * PI, k, endpoint=False)
    for i in range(n):
        u = norm(u - T[i] * (u @ T[i]))
        s = np.cross(T[i], u)
        V.append(C[i] + r[i] * (np.outer(np.cos(a), u) + np.outer(np.sin(a), s)))
    F = grid_faces(n, k, True)
    if closed:
        # 首尾缝合：找最近错位 | stitch the seam with the best index offset
        A, B = V[-1], V[0]
        o = min(range(k), key=lambda o: np.linalg.norm(A - np.roll(B, -o, 0)))
        F += [((n - 1) * k + j, (n - 1) * k + (j + 1) % k, (j + 1 + o) % k, (j + o) % k) for j in range(k)]
    else:
        F += [tuple(range(k))[::-1], tuple((n - 1) * k + j for j in range(k))]
    return Part(
        kw.pop('name', 'tube'), np.concatenate(V), F, kw.pop('mat', 'gold'), kw.pop('row', 0), kw.pop('t', 0.5), sway=kw.pop('sway', None)
    )


def ball(c, r, n=14, m=20, **kw):
    r = np.broadcast_to(r, (3,))
    th = np.linspace(0, PI, n)[:, None]
    ph = np.linspace(0, 2 * PI, m, endpoint=False)[None]
    V = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th) * np.ones_like(ph)], -1).reshape(-1, 3) * r + c
    F = [f[::-1] for f in grid_faces(n, m, True)]
    return Part(kw.pop('name', 'ball'), V, F, kw.pop('mat', 'gold'), kw.pop('row', 0), kw.pop('t', 0.5), sway=kw.pop('sway', None))


# ---------- SDF ----------
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def cone(p, a, b, r1, r2):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ba = b - a
    h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * ba, axis=-1) - (r1 + (r2 - r1) * h)


def ell(p, c, r, M=None):
    q = p - np.asarray(c)
    q = q @ np.asarray(M) if M is not None else q
    r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / r**2, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def sdf_mesh(fn, lo, hi, step, name, mat, row=0, tfn=None, sway=None, smooth=2):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    ax = [np.arange(lo[i], hi[i] + step, step) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    S = fn(P)
    V, F, _, _ = measure.marching_cubes(S, 0, spacing=(step,) * 3)
    V = V + lo
    if smooth:
        import scipy.sparse as sp

        n = len(V)
        I = np.concatenate([F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]])
        J = np.concatenate([F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]])
        A = sp.csr_matrix((np.ones(len(I)), (I, J)), (n, n))
        A.data[:] = 1
        D = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1))
        L = D @ A
        for _ in range(smooth):
            V = V + 0.5 * (L @ V - V)
            V = V - 0.52 * (L @ V - V)
    return Part(
        name, V, [tuple(map(int, f[::-1])) for f in F], mat, row, None if tfn is None else tfn(V), sway=None if sway is None else sway(V)
    )


class Body:
    """幼儿比例身体；关节可摆姿势 | toddler-proportion body with posable joints."""

    def __init__(s, armL=None, armR=None, legL=None, legR=None, belly=1.0, handL=None, handR=None, toes=True):
        s.armL = armL or [(0.27, 0, 1.60), (0.52, -0.02, 1.36), (0.70, -0.12, 1.14)]
        s.armR = armR or [(-0.27, 0, 1.60), (-0.52, -0.02, 1.36), (-0.70, -0.12, 1.14)]
        s.legL = legL or [(0.195, 0, 0.80), (0.235, -0.02, 0.47), (0.235, 0.0, 0.18)]
        s.legR = legR or [(-0.195, 0, 0.80), (-0.235, -0.02, 0.47), (-0.235, 0, 0.18)]
        s.belly = belly
        s.hand = {'L': handL or dict(n=(0, -0.6, -0.4)), 'R': handR or dict(n=(0, -0.6, -0.4))}
        s.toes = toes

    def torso(s, p):
        b = s.belly
        d = cone(p, (0, 0.0, 0.98), (0, 0.02, 1.56), 0.385 * b, 0.275)
        d = smin(d, ell(p, (0, -0.07, 1.03), (0.43 * b, 0.40 * b, 0.34)), 0.12)
        d = smin(d, ell(p, (0, 0.08, 0.92), (0.38, 0.31, 0.27)), 0.1)
        return smin(d, cone(p, (0, 0.02, 1.6), (0, 0.0, 1.95), 0.165, 0.155), 0.12)

    def arm(s, p, side):
        a = s.armL if side == 'L' else s.armR
        return smin(cone(p, a[0], a[1], 0.152, 0.138), cone(p, a[1], a[2], 0.138, 0.100), 0.05)

    def leg(s, p, side):
        a = s.legL if side == 'L' else s.legR
        d = smin(cone(p, a[0], a[1], 0.245, 0.190), cone(p, a[1], a[2], 0.190, 0.138), 0.07)
        x = 1 if side == 'L' else -1
        k = np.asarray(a[2], float)
        f = cone(p, k + (0, 0.05, -0.075), k + (x * 0.035, -0.17, -0.085), 0.115, 0.102)
        d = smin(d, f, 0.06)
        if s.toes:
            for i, (ox, oy, r) in enumerate(
                [(-0.060, -0.275, 0.050), (-0.004, -0.286, 0.038), (0.042, -0.272, 0.035), (0.082, -0.250, 0.033), (0.114, -0.220, 0.031)]
            ):
                q = k + (x * (0.035 + ox * 1.0), oy, -0.105)
                d = smin(d, np.linalg.norm(p - q, axis=-1) - r, 0.018)
        return d

    def hand_sdf(s, p, side):
        a = s.armL if side == 'L' else s.armR
        H = s.hand[side]
        w = np.asarray(a[2], float)
        d = norm(H.get('d', np.subtract(a[2], a[1])))
        n = np.asarray(H['n'], float)
        n = norm(n - d * (n @ d))
        x = np.cross(n, d) * (1 if side == 'L' else -1)
        curl = H.get('curl', 0.35)
        spread = H.get('spread', 0.16)
        M = np.stack([x, d, n], 1)
        r = ell(p, w + d * 0.10, (0.092, 0.115, 0.062), M)
        r = smin(r, cone(p, w - d * 0.02, w + d * 0.05, 0.082, 0.08), 0.04)
        for i, o in enumerate((-1.5, -0.5, 0.5, 1.5)):
            L = (0.085, 0.10, 0.098, 0.078)[i]
            b = w + d * 0.165 + x * o * 0.042
            dd = norm(d + x * o * spread * 0.5)
            m = b + dd * L * 0.55
            e = m + norm(dd + n * curl * 1.6) * L * 0.6
            r = smin(r, np.minimum(cone(p, b, m, 0.031, 0.029), cone(p, m, e, 0.029, 0.026)), 0.014)
        b = w + d * 0.06 - x * 0.07
        m = b + norm(-x * 0.9 + d * 0.8 + n * 0.3) * 0.065
        e = m + norm(-x * 0.35 + d + n * 0.4) * 0.055
        return smin(r, np.minimum(cone(p, b, m, 0.036, 0.033), cone(p, m, e, 0.033, 0.028)), 0.02)

    def limbs(s, p):
        d = np.minimum(smin(s.arm(p, 'L'), s.hand_sdf(p, 'L'), 0.03), smin(s.arm(p, 'R'), s.hand_sdf(p, 'R'), 0.03))
        return d

    def full(s, p):
        d = smin(s.torso(p), s.leg(p, 'L'), 0.06)
        d = smin(d, s.leg(p, 'R'), 0.06)
        d = smin(d, s.limbs(p), 0.07)
        return d

    def mesh(s, row=0, step=0.0165, warm=1.0, mat='skin'):
        def tfn(V):
            t = np.zeros(len(V))
            for a, r in ((s.armL[2], 0.26), (s.armR[2], 0.26)):
                q = np.asarray(a) + norm(np.subtract(a, (s.armL if a is s.armL[2] else s.armR)[1])) * 0.22
                t = np.maximum(t, 1 - np.linalg.norm(V - q, axis=1) / 0.42)
            for a in (s.legL[2], s.legR[2]):
                t = np.maximum(t, 1 - np.linalg.norm(V - (np.asarray(a) + (0, -0.12, -0.1)), axis=1) / 0.42)
            return np.clip(t, 0, 1) * warm

        pts = np.array(s.armL + s.armR + s.legL + s.legR)
        lo = np.minimum(pts.min(0) - 0.34, (-0.5, -0.55, -0.05))
        hi = np.maximum(pts.max(0) + 0.34, (0.5, 0.5, 2.0))
        return sdf_mesh(s.full, lo, hi, step, 'body', mat, row, tfn)

    def shell(s, off, zlo, zhi, name='bodice', row=0, mat='cloth', arms=False, step=0.018, tfn=None, extra=None, thick=None, clip=None):
        """贴身布料：身体外扩后裁切 | fitted cloth: inflate the body SDF and clip it."""

        def f(p):
            d = s.torso(p)
            if arms:
                d = smin(d, np.minimum(s.arm(p, 'L'), s.arm(p, 'R')), 0.08)
            d = d - off
            d = smax(d, zlo - p[..., 2], 0.02) if zlo is not None else d
            d = smax(d, p[..., 2] - zhi, 0.02) if zhi is not None else d
            if clip is not None:
                d = smax(d, clip(p), 0.02)
            if extra is not None:
                d = extra(p, d)
            return d

        a = np.array(s.armL + s.armR)
        lo = (min(-0.6, a[:, 0].min() - 0.2), min(-0.6, a[:, 1].min() - 0.2), (zlo if zlo is not None else 0.5) - 0.06)
        hi = (max(0.6, a[:, 0].max() + 0.2), 0.6, (zhi if zhi is not None else 2.1) + 0.06)
        return sdf_mesh(f, lo, hi, step, name, mat, row, tfn or (lambda V: (V[:, 2] - V[:, 2].min()) / np.ptp(V[:, 2])))


# ---------- 裙面 | skirts ----------
def revolve(
    prof_fn,
    n=36,
    m=144,
    name='skirt',
    row=0,
    mat='cloth',
    thick=0.018,
    t=(0, 1),
    sway=(0, 0.4),
    sq=0.88,
    center=(0, 0.02),
    uvtile=None,
    arc=(0, 2 * PI),
):
    """prof_fn(v, th) -> (半径, 高度)；内外双层加封边 | double-walled surface of revolution."""
    full = abs(arc[1] - arc[0] - 2 * PI) < 1e-6
    v = np.linspace(0, 1, n)[:, None] * np.ones((1, m))
    th = np.ones((n, 1)) * np.linspace(arc[0], arc[1], m, endpoint=not full)[None]
    R, Z = prof_fn(v, th)
    P = np.stack([np.sin(th) * R + center[0], -np.cos(th) * R * sq + center[1], Z], -1)
    dv = np.gradient(P, axis=0)
    dt = (np.roll(P, -1, 1) - np.roll(P, 1, 1)) if full else np.gradient(P, axis=1)
    N = norm(np.cross(dt, dv))
    N = np.where((N * np.stack([np.sin(th), -np.cos(th), 0 * th], -1)).sum(-1).mean() < 0, -N, N)
    tk = thick * (1 - 0.75 * sstep(0.8, 1, v))[..., None]
    A = (P + N * tk).reshape(-1, 3)
    B = (P - N * tk).reshape(-1, 3)
    o = n * m
    g = grid_faces(n, m, full)
    F = [f[::-1] for f in g] + [tuple(o + i for i in f) for f in g]
    for i0 in (0, n - 1):
        for j in range(m if full else m - 1):
            k = (j + 1) % m
            f = (i0 * m + j, i0 * m + k, o + i0 * m + k, o + i0 * m + j)
            F.append(f if i0 == 0 else f[::-1])
    if not full:
        for j0 in (0, m - 1):
            for i in range(n - 1):
                f = (i * m + j0, (i + 1) * m + j0, o + (i + 1) * m + j0, o + i * m + j0)
                F.append(f if j0 else f[::-1])
    tv = (t[0] + (t[1] - t[0]) * v).reshape(-1)
    sw = (sway[0] + (sway[1] - sway[0]) * v**1.5).reshape(-1)
    uv = None
    if uvtile:
        uv = np.tile(np.stack([(th / (2 * PI) * uvtile).reshape(-1), 1 - v.reshape(-1)], 1), (2, 1))
    return Part(name, np.concatenate([A, B]), F, mat, row, np.tile(tv, 2), uv=uv, sway=np.tile(sw, 2))


def petal(
    P,
    w,
    cup=0.25,
    thick=0.012,
    n=22,
    m=13,
    row=0,
    mat='cloth',
    t=(0, 1),
    up=(0, 0, 1),
    tip=1.6,
    base=0.35,
    wave=0.0,
    name='petal',
    sway=(0, 0.4),
    point=0.0,
    uvl=None,
):
    """花瓣/羽片：中脉曲线 + 宽度 + 内卷 | petal or feather blade from a midrib curve."""
    C = spline(P, n)
    T = norm(np.gradient(C, axis=0))
    v = np.linspace(0, 1, n)
    s = np.linspace(-1, 1, m)
    wd = (
        w * (base + (1 - base) * np.sin(np.clip(v / 0.62, 0, 1) * PI / 2)) * np.clip(1 - np.clip((v - 0.5) / 0.5, 0, 1) ** tip, 0, 1) ** 0.6
    )
    u0 = np.asarray(up, float)
    A = []
    B = []
    for i in range(n):
        u = u0 if u0.ndim == 1 else u0[i]
        u = norm(u - T[i] * (u @ T[i]))
        x = np.cross(T[i], u)
        off = np.outer(s * wd[i], x) + np.outer(cup * w * s**2 * (wd[i] / w) + wave * np.sin(v[i] * 9 + s * 2) * wd[i], u)
        e = thick * (1 - 0.85 * s**2)[:, None] * (1 - 0.8 * v[i] ** 3)
        A.append(C[i] + off + u * e)
        B.append(C[i] + off - u * e)
    A, B = np.concatenate(A), np.concatenate(B)
    o = n * m
    g = grid_faces(n, m)
    F = [f[::-1] for f in g] + [tuple(o + i for i in f) for f in g]
    for j in range(m - 1):
        F += [(j, j + 1, o + j + 1, o + j)[::-1], ((n - 1) * m + j, (n - 1) * m + j + 1, o + (n - 1) * m + j + 1, o + (n - 1) * m + j)]
    for i in range(n - 1):
        F += [
            (i * m, (i + 1) * m, o + (i + 1) * m, o + i * m)[::-1],
            (i * m + m - 1, (i + 1) * m + m - 1, o + (i + 1) * m + m - 1, o + i * m + m - 1),
        ]
    tv = np.repeat(t[0] + (t[1] - t[0]) * v, m)
    sw = np.repeat(sway[0] + (sway[1] - sway[0]) * v**1.5, m)
    return Part(name, np.concatenate([A, B]), F, mat, row, np.tile(tv, 2), sway=np.tile(sw, 2))


def ribbon(
    P, w, thick=0.008, n=160, up=(0, 0, 1), row=0, mat='cloth', t=(0, 1), sway=(0.3, 0.6), taper=0.12, ripple=0.0, rf=30, name='ribbon', m=7
):
    """飘带 | flowing ribbon."""
    C = spline(P, n)
    T = norm(np.gradient(C, axis=0))
    v = np.linspace(0, 1, n)
    s = np.linspace(-1, 1, m)
    U = np.asarray(up, float)
    wd = w * np.clip(np.minimum(v, 1 - v) / taper, 0.02, 1) ** 0.7
    A = []
    B = []
    pu = None
    for i in range(n):
        u = U if U.ndim == 1 else np.array([np.interp(v[i], np.linspace(0, 1, len(U)), U[:, k]) for k in range(3)])
        u = u - T[i] * (u @ T[i])
        u = norm(u) if np.linalg.norm(u) > 0.1 else pu
        if pu is not None:
            u = norm(0.25 * u + 0.75 * norm(pu - T[i] * (pu @ T[i])))
        pu = u
        x = np.cross(T[i], u)
        off = np.outer(s * wd[i], x) + np.outer(ripple * np.sin(rf * v[i] + s * 1.3) * np.abs(s) * np.ones(m), u)
        A.append(C[i] + off + u * thick)
        B.append(C[i] + off - u * thick)
    A, B = np.concatenate(A), np.concatenate(B)
    o = n * m
    g = grid_faces(n, m)
    F = [f[::-1] for f in g] + [tuple(o + i for i in f) for f in g]
    for i in range(n - 1):
        F += [
            (i * m, (i + 1) * m, o + (i + 1) * m, o + i * m)[::-1],
            (i * m + m - 1, (i + 1) * m + m - 1, o + (i + 1) * m + m - 1, o + i * m + m - 1),
        ]
    tv = np.repeat(t[0] + (t[1] - t[0]) * v, m)
    sw = np.repeat(sway[0] + (sway[1] - sway[0]) * np.sin(v * PI * 3) ** 2, m)
    return Part(name, np.concatenate([A, B]), F, mat, row, np.tile(tv, 2), sway=np.tile(sw, 2))


def ear(head, az=88, el=-8, size=0.2, point=0.0, row=0, mat='skin'):
    """耳朵；point>0 为精灵尖耳 | ear; point>0 gives an elf ear."""
    c = head.surf(np.array(az), np.array(el), -0.02)
    out = norm(c - HEAD)
    M = np.stack([norm(np.cross([0, 0, 1], out)), out, [0, 0, 1]], 1)
    tip = np.array([0.10, 0.55 + point * 0.6, 0.9 + point * 1.2]) * size

    def f(p):
        q = (p - c) @ M
        d = ell(q, (0, 0.25 * size, 0), (0.62 * size, 0.42 * size, 0.95 * size))
        if point:
            d = smin(d, cone(q, (0.0, 0.3 * size, 0.35 * size), tip * (1, 1.5, 1.2), 0.36 * size, 0.03 * size), 0.06)
        return smax(d, -ell(q, (-0.38 * size, 0.42 * size, 0.08 * size), (0.40 * size, 0.34 * size, 0.62 * size)), 0.05 * size * 2)

    e = size * (1.7 + point * 1.6)
    return sdf_mesh(f, c - e, c + e, size * 0.065, 'ear', mat, row, lambda V: np.clip(np.linalg.norm(V - c, axis=1) / (size * 2.2), 0, 0.7))
