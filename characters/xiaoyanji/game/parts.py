"""把第五种画风的小炎姬拆成游戏用的低面数部件 | Xiao Yanji, style 5, as low-poly parts ready for a game.

坐标和 anime/ 里一样：x 是她的左手边，y 朝后，z 朝上，头高为 1。身体部件先按 body 坐标写，再缩放到头的坐标。
Same axes as anime/: x is her left, y is back, z is up, the head is 1 unit tall. Body parts are written in body
coordinates and then scaled into head coordinates.
"""

import pathlib
import sys

import fast_simplification
import numpy as np
from skimage import measure

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'anime'))

from mesh import PI, PRF, PchipInterpolator, cone, ell, head_surface, norm, quads, rotm, smax, smin, spline  # noqa: E402
from scene import CEN, SH, frame, sc, ss  # noqa: E402

BS, BZ = 0.95, 0.285  # 身体缩放和抬高 | body scale and lift
R = np.random.RandomState(7)


def B(p):
    """body 坐标 -> 头坐标 | body coordinates to head coordinates."""
    return np.asarray(p, float) * BS + [0, 0, BZ]


class Part:
    """一个部件：顶点、面、法线、贴图坐标、骨骼权重 | one part: vertices, faces, normals, uv and skin weights."""

    def __init__(s, name, mat, V, F, N=None, uv=None, s_=0.0, w=None, elev=None):
        s.name, s.mat = name, mat
        s.V, s.F = np.asarray(V, float), np.asarray(F, int)
        s.N = normals(s.V, s.F) if N is None else N
        n = len(s.V)
        s.uv = np.zeros((n, 2)) if uv is None else np.asarray(uv, float)
        s.s = np.broadcast_to(np.asarray(s_, float), (n,)).copy()
        s.w = w  # [(骨骼名, 权重数组)] | list of (bone, weight array)
        s.elev = elev


def normals(V, F):
    a = V[F]
    fn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, F[:, i], fn)
    return norm(N)


def outward(V, F):
    c = V.mean(0)
    a = V[F] - c
    return F if np.einsum('ij,ij->i', a[:, 0], np.cross(a[:, 1], a[:, 2])).sum() > 0 else F[:, ::-1]


def loft(C, X, Y, rx, ry, m, cap=(False, False), pw=1.0):
    """沿中心线放样的管子 | tube lofted along a centre line."""
    a = np.linspace(0, 2 * PI, m, endpoint=False)
    n = len(C)
    rx, ry = np.broadcast_to(rx, (n,)), np.broadcast_to(ry, (n,))
    c, s = np.cos(a), np.sin(a)
    V = C[:, None] + (rx[:, None] * c)[..., None] * X[:, None] + (ry[:, None] * s)[..., None] * Y[:, None]
    V = V.reshape(-1, 3)
    F = quads(n, m, True)
    if cap[0]:
        F = np.concatenate([F, [[len(V), (j + 1) % m, j] for j in range(m)]])
        V = np.concatenate([V, C[:1]])
    if cap[1]:
        b = (n - 1) * m
        F = np.concatenate([F, [[len(V), b + j, b + (j + 1) % m] for j in range(m)]])
        V = np.concatenate([V, C[-1:]])
    return V, outward(V, F)


def ring_frames(C, up):
    T = norm(np.gradient(C, axis=0))
    X = norm(np.cross(T, np.broadcast_to(np.asarray(up, float), T.shape)))
    return T, X, np.cross(X, T)


def iso(f, lo, hi, step, tris, smooth=2):
    """距离场 -> 高模 -> 减面，法线从距离场里求 | distance field, marched, decimated, normals taken from the field."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    ax = [np.arange(lo[i], hi[i] + step, step, dtype='f4') for i in range(3)]
    p = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    V, F, _, _ = measure.marching_cubes(f(p), 0, spacing=(step,) * 3)
    V = V + lo
    F = outward(V, F)
    if tris < len(F):
        V, F = fast_simplification.simplify(V.astype('f4'), F.astype('i4'), target_count=tris, agg=4)
        V = V.astype(float)

    def grad(P, e=step * 0.8):
        return norm(np.stack([f(P + d) - f(P - d) for d in np.eye(3) * e], -1))

    for _ in range(smooth):  # 把减面后的点推回曲面上 | push decimated points back on the surface
        V = V - grad(V) * np.clip(f(V), -step, step)[:, None] * 0.8
    N = grad(V)
    g = normals(V, F)
    bad = (N * g).sum(1) < 0.2
    N[bad] = g[bad]
    return V, F, N


# ---------- 头 | head ----------
def head():
    n, m = 68, 80
    u = np.linspace(0, 1, n)
    z = 0.046 + 0.954 * (u - np.sin(2 * PI * u) / (2 * PI) * 0.55)
    a = np.linspace(-PI, PI, m, endpoint=False)
    a = a - 0.55 * np.sin(a) * 0.9  # 正面的点更密 | denser in front
    Z, A = np.meshgrid(z, a, indexing='ij')
    X, Y = head_surface(Z, A)

    def g(x0, z0, sx, sz):
        return np.exp(-(((X - x0) / sx) ** 2) - ((Z - z0) / sz) ** 2)

    front = np.cos(A) > 0.1
    d = 0.030 * g(0, 0.228, 0.030, 0.026) + 0.012 * g(0, 0.27, 0.034, 0.06)
    d = d + 0.008 * g(0, 0.135, 0.07, 0.02) - 0.006 * g(0, 0.10, 0.06, 0.016)
    for sx in (-1, 1):
        d = d - 0.020 * g(sx * 0.185, 0.40, 0.085, 0.07) + 0.012 * g(sx * 0.215, 0.215, 0.10, 0.08)
    V = np.stack([X, Y - d * front, Z], -1).reshape(-1, 3)
    F = outward(V, quads(n, m, True))
    P = Part('face', 'face', V, F, uv=np.stack([0.5 + X, Z], -1).reshape(-1, 2), w=[('head', 1.0)])
    # 表情用的形变：鼓腮帮、张嘴时下巴下移 | blend shapes: puffed cheeks, and the chin dropping when the mouth opens
    puff = np.zeros_like(V)
    x, y, zz = V.T
    for s in (-1, 1):
        k = np.exp(-(((x - s * 0.250) / 0.105) ** 2) - ((zz - 0.205) / 0.085) ** 2) * (y < 0.05)
        puff += k[:, None] * np.array([s * 0.050, -0.032, -0.006])
    jaw = np.zeros_like(V)
    jaw[:, 2] = -0.026 * ss(0.20, 0.08, zz) * np.exp(-((x / 0.20) ** 2)) * (y < 0.05)
    P.morph = dict(cheekPuff=puff, jawOpen=jaw)
    return [P] + [ear(s) for s in (-1, 1)]


def ear(s):
    c = np.array([s * 0.392, 0.06, 0.35])

    def g(p):
        return smax(
            ell(p, c + [s * 0.012, 0, 0], (0.034, 0.062, 0.095)),
            -ell(p, c + [s * 0.05, -0.02, 0.008], (0.028, 0.035, 0.055)),
            0.015,
        )

    V, F, N = iso(g, c - 0.13, c + 0.13, 0.007, 260)
    return Part('ear', 'skin', V, F, N, w=[('head', 1.0)])


# ---------- 头发 | hair ----------
def lock(P, w, h, mat='hair', prof='bang', n=22, m=7, up=None, cen=None, t=(0, 1), name='lock', weight=None, seed=0.0):
    """扁平发束：外侧七个点，内侧三个点 | flat clump, seven points across outside, three inside."""
    C = spline(P, n)
    v = np.linspace(0, 1, n)
    T = norm(np.gradient(spline(P, n * 6), axis=0))[:: 6][:n]
    pr = np.maximum(PchipInterpolator(*np.array(PRF[prof]).T)(v), 0)
    pu, U = None, []
    for i in range(n):
        u = (C[i] - cen) if up is None else np.asarray(up, float)
        u = u - T[i] * (u @ T[i])
        if np.linalg.norm(u) < 0.04:
            u = pu
        u = norm(u)
        u = u if pu is None else norm(0.45 * u + 0.55 * norm(pu - T[i] * (pu @ T[i])))
        pu = u
        U.append(u)
    U = np.array(U)
    X = np.cross(T, U)
    hh = h * pr**0.7

    def side(s, k):
        return (
            C[:, None]
            + X[:, None] * s[None, :, None] * (w * pr)[:, None, None]
            + U[:, None] * ((1 - s**2)[None] * hh[:, None] * k)[..., None]
        )

    s1, s2 = np.linspace(-1, 1, m), np.linspace(1, -1, 3)
    V = np.concatenate([side(s1, 1).reshape(-1, 3), side(s2, -0.35).reshape(-1, 3)])
    F = np.concatenate([quads(n, m, False), quads(n, 3, False) + n * m])
    F = outward(V, F)
    # 去掉发梢退化的面 | drop degenerate triangles at the tip
    a = V[F]
    F = F[np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-9]
    tt = np.concatenate([np.repeat(v, m), np.repeat(v, 3)])
    uv = np.stack([t[0] + (t[1] - t[0]) * tt, 0 * tt], 1)
    p = Part(name, mat, V, F, uv=uv, s_=np.concatenate([np.tile(s1, n), np.tile(s2, n)]))
    p.t, p.rows = tt, n
    p.seed = seed
    p.w = [('head', 1.0)] if weight is None else weight(tt)
    return p


def chain_w(names, at, half=0.45, root='head'):
    """沿一条骨链分配权重，相邻两根骨头平滑过渡 | weights along a bone chain, blending between neighbours."""
    at = np.asarray(at, float)

    def fn(t, k=1.0):
        prev = np.ones_like(t)
        out = []
        for i, a in enumerate(at):
            L = (at[i + 1] - a) if i + 1 < len(at) else (at[i] - at[i - 1] if i else 0.2)
            g = ss(a - half * L, a + half * L, t)
            out.append((names[i - 1] if i else root, k * prev * (1 - g)))
            prev = prev * g
        out.append((names[-1], k * prev))
        return out

    return fn


SIDE = [  # 每侧的长发：角度, 宽, 末端高度, x1, x2, y, 末端颜色 | long locks on each side
    ('a', 70, 0.110, -0.72, 0.415, 0.350, -0.20, 0.92),
    ('b', 84, 0.150, -1.18, 0.48, 0.53, -0.13, 1.0),
    ('d', 99, 0.16, -1.52, 0.55, 0.71, -0.04, 1.0),
]
BACK_AZ = np.linspace(98, 262, 9)  # 后发骨链的角度 | angles of the back-hair chains
BACK_AT = [0.30, 0.42, 0.54, 0.66, 0.78, 0.90]
SIDE_AT = [0.36, 0.50, 0.64, 0.78, 0.90]


def side_pts(s, az, ze, x1, x2, y):
    p0 = sc(s * az * 0.80, 0.955, 0.050)
    p1 = sc(s * az * 0.97, 0.72, 0.110)
    p2 = sc(s * az, 0.40, 0.095)
    e = np.array([s * (x1 + 0.03), p2[1] + (y - p2[1]) * 0.45, 0.06])
    q = np.array([s * x1, y, ze * 0.45])
    r = np.array([s * x2, y - 0.02, ze + 0.13])
    r2 = np.array([s * (x2 - (0.075 if ze > -1.4 else 0.03)), y - 0.055, ze])
    return [p0, p1, p2, e, q, r, r2] if ze < -0.3 else [p0, p1, p2, e, [s * x2, y - 0.03, ze]]


def back_pts(az, layer=0, i=0, j=0.0):
    rad, zend, off = ((0.60, -2.02, 0.115), (0.50, -1.72, 0.085))[layer]
    az = az if az < 180 else az - 360
    a = np.radians(az)
    s = np.sign(np.sin(a)) or 1
    side = abs(np.sin(a))
    f = np.array([np.sin(a), -np.cos(a) * 0.62, 0])
    o = np.array([0, 0.10, 0])
    wob = 0.05 * np.sin(i * 2.1 + layer) if j is not None else 0
    tw = 0.07 * np.sin(i * 1.7 + layer * 2 + 0.6) if j is not None else 0
    ze = zend + 0.14 * side + 0.17 * (j or 0)
    q1 = f * (rad * 0.80) + o + [0, 0, -0.12]
    q2 = f * (rad * 0.98 + wob * 0.4) + o + [0, 0, -0.62]
    out = 0.13 * max(0, -np.cos(a))  # 后面往外放一点，发梢搭在裙子外面 | flare at the back so the tips rest over the skirt
    q3 = f * (rad * 1.16 - wob) + o + [0, 0.02 + out * 0.4, -1.15]
    rad = (0.60, 0.565)[layer]
    q4 = f * (rad * (1.30 + 0.05 * side) + wob) + o + [s * tw * 0.3, 0.02 + out, ze + 0.30]
    q5 = f * (rad * (1.26 + 0.08 * side) + wob) + o + [s * (tw * 0.8 + 0.03), out, ze]
    return [sc(az, 0.985, off - 0.075), sc(az, 0.72, off + 0.01), sc(az, 0.34, off + 0.02), q1, q2, q3, q4, q5], f


def back_w(az):
    """后发按角度分给相邻两条骨链 | back hair shares the two nearest chains by angle."""
    k = np.clip(np.interp(az, BACK_AZ, np.arange(9)), 0, 7.999)
    i, f = int(k), k - int(k)

    def fn(t):
        o = []
        for c, q in ((i, 1 - f), (i + 1, f)):
            if q > 1e-3:
                o += chain_w([f'hair_back_{c}_{x}' for x in range(6)], BACK_AT)(t, q)
        return o

    return fn


def hair():
    out = []
    n, m = 40, 72
    z = 0.055 + 0.945 * np.linspace(0, 1, n) ** 0.8
    a = np.linspace(-PI, PI, m, endpoint=False)
    Z, A = np.meshgrid(z, a, indexing='ij')
    X, Y = head_surface(Z, A)
    V = np.stack([X, Y, Z], -1)
    line = np.interp(np.abs(np.degrees(A)), [0, 45, 66, 90, 120, 180], [0.80, 0.78, 0.60, 0.30, 0.14, 0.08])
    off = (0.068 + 0.050 * ss(0.80, 1, Z)) * ss(-0.02, 0.10, Z - line) - 0.02 * (Z < line)
    V = (V + norm(V - [0, 0.05, 0.5]) * off[..., None]).reshape(-1, 3)
    F = outward(V, quads(n, m, True))
    F = F[(Z - line).reshape(-1)[F].max(1) > -0.03]
    out.append(Part('cap', 'hair', V, F, uv=np.tile([0.12, 0], (len(V), 1)), w=[('head', 1.0)]))
    top = np.array([0.02, 0.0, 1.108])
    # 刘海：每束发梢跟着就近的一根小骨头轻轻晃 | fringe tips sway on small bones
    fr = [-50, -21, 5, 30, 55]
    k = 0

    def fw(az):
        c = int(np.argmin(np.abs(np.array(fr) - az)))
        return lambda t: [('head', 1 - 0.85 * ss(0.45, 1.0, t)), (f'hair_fringe_{c}_0', 0.85 * ss(0.45, 1.0, t))]

    for az, ze, w, b, h in [
        (-62, 0.34, 0.080, -3, 0),
        (-45, 0.47, 0.070, -7, 0.004),
        (-30, 0.405, 0.098, -7, 0.012),
        (-12, 0.485, 0.080, -4, 0.004),
        (3, 0.425, 0.088, 5, 0.014),
        (19, 0.50, 0.074, 8, 0.004),
        (33, 0.42, 0.098, 7, 0.012),
        (49, 0.475, 0.070, 6, 0.004),
        (64, 0.33, 0.082, 4, 0),
    ]:
        a_ = np.radians(az)
        P = [
            top - [0, 0, 0.055] + [np.sin(a_) * 0.06, -0.05 * np.cos(a_), -0.004],
            sc(az * 0.74, 0.975, 0.108 + h),
            sc(az * 0.88, 0.82, 0.108 + h),
            sc(az * 0.98, 0.64, 0.096 + h),
            sc(az + b, ze, 0.064 + h),
        ]
        k += 1
        out.append(lock(P, w, 0.034, cen=CEN, t=(0.05, 0.52), name='bang', weight=fw(az), seed=k, n=26, m=9))
    for az, ze, w, b in [
        (-37, 0.555, 0.026, -6),
        (-2, 0.56, 0.024, 6),
        (26, 0.555, 0.026, 7),
        (55, 0.50, 0.026, 6),
        (-54, 0.50, 0.026, -5),
    ]:
        P = [sc(az * 0.86, 0.90, 0.105), sc(az, 0.74, 0.105), sc(az + b, ze, 0.080)]
        k += 1
        out.append(lock(P, w, 0.016, prof='thin', cen=CEN, t=(0.1, 0.5), name='bang2', weight=fw(az), seed=k, n=14, m=5))
    c2 = np.array([0, 0.12, 0.3])
    for s in (-1, 1):
        d = 'L' if s > 0 else 'R'
        for key, az, w, ze, x1, x2, y, t1 in SIDE:
            wt = chain_w([f'hair_side_{key}_{d}_{x}' for x in range(5)], SIDE_AT)
            k += 1
            out.append(
                lock(
                    side_pts(s, az, ze, x1, x2, y), w, 0.045, prof='long', cen=c2, t=(0.08, t1), name='side', weight=wt, seed=k, n=34, m=9
                )
            )
        wt = chain_w([f'hair_side_a_{d}_{x}' for x in range(2)], [0.62, 0.84])
        k += 1
        out.append(
            lock(
                side_pts(s, 61, -0.10, 0.375, 0.335, -0.24), 0.046, 0.045, prof='long', cen=c2, t=(0.08, 0.62), name='side', weight=wt, seed=k, n=20
            )
        )
    N = 17
    for layer, w in enumerate((0.175, 0.16)):
        for i in range(N):
            az = 98 + (i + 0.5 * layer) / (N - 0.5) * (262 - 98)
            j = R.uniform(-1, 1)
            P, f = back_pts(az, layer, i, j)
            k += 1
            out.append(
                lock(P, w * (1 + 0.1 * j), 0.055, prof='long', cen=np.array([0, 0.1, 0.4]), up=f + [0, 0, 0.05], t=(0.05, 1), name='back', weight=back_w(az), seed=k, n=34)
            )
    # 衬底：头发缝里不露背景 | inner sheet so the background never shows between locks
    nz, na = 26, 31
    ad = np.linspace(100, 260, na)
    aa = np.radians(ad)[None]
    # 下沿剪成一尖一尖的发梢，不像披风 | the lower edge ends in tips, not in a cape-like hem
    low = -1.42 + 0.42 * np.abs((np.arange(na) / 3.0) % 2 - 1)[None] + 0.25 * np.abs(np.linspace(-1, 1, na))[None] ** 4
    zz = 0.55 + (low - 0.55) * np.linspace(0, 1, nz)[:, None]
    r = np.interp(zz, [-1.5, -0.6, -0.1, 0.2, 0.6], [0.52, 0.43, 0.40, 0.41, 0.41])
    V = np.stack([np.sin(aa) * r, -np.cos(aa) * r * 0.48 + 0.09, zz], -1).reshape(-1, 3)
    F = quads(nz, na, False)
    ref = np.array([spline(back_pts(180, 0, 0, None)[0], 200)[:, 2], np.linspace(0, 1, 200)])
    t = np.interp(-zz.reshape(-1), -ref[0], ref[1])
    W = {}
    for i, az in enumerate(ad):
        idx = np.arange(nz) * na + i
        for b, q in back_w(az)(t[idx]):
            W.setdefault(b, np.zeros(len(V)))[idx] += q
    V2 = np.concatenate([V, V * [0.985, 0.985, 1]])
    F2 = np.concatenate([F, F[:, ::-1] + len(V)])
    N2 = normals(V, F)
    out.append(
        Part('inner', 'inner', V2, F2, np.concatenate([N2, -N2]), np.tile([0.3, 0], (len(V2), 1)), w=[(b, np.tile(q, 2)) for b, q in W.items()])
    )
    # 呆毛 | ahoge
    aw = chain_w(['hair_ahoge_0', 'hair_ahoge_1'], [0.10, 0.5])
    P = [top + [0, 0, -0.03], top + [0.03, -0.07, 0.10], top + [0.13, -0.13, 0.13], top + [0.20, -0.13, 0.055]]
    out.append(lock(P, 0.030, 0.014, prof='thin', up=(0, -1, 0.4), t=(0.15, 0.75), name='ahoge', weight=aw, seed=90))
    P = [top + [0, 0, -0.03], top + [-0.02, -0.05, 0.07], top + [-0.08, -0.09, 0.10]]
    out.append(lock(P, 0.018, 0.010, prof='thin', up=(0, -1, 0.4), t=(0.15, 0.6), name='ahoge', weight=aw, seed=91, n=12, m=5))
    return out


# ---------- 焰花 | flame blossoms ----------
def flowers():
    out = []
    for s in (-1, 1):
        c = sc(s * 60, 0.90, 0.125)
        ax = np.array([s * 0.66, -0.62, 0.42])
        Bf = frame(ax)
        w = [('flower_L' if s > 0 else 'flower_R', 1.0)]
        for k, an in enumerate((150, 205, 262, 320) if s > 0 else (30, -25, -82, -140)):
            a = np.radians(an)
            d = norm(Bf @ np.array([np.cos(a), np.sin(a), 0.05]))
            c0, up, L = c - norm(ax) * 0.050, norm(ax), 0.235 - 0.02 * (k % 2)
            P = [c0, c0 + d * L * 0.5 + up * 0.012, c0 + d * L - up * 0.01]
            q = lock(P, 0.050, 0.008, 'flower', 'flame', up=up, t=(0.2, 1), name='leaf', n=14, m=5)
            q.w = w
            out.append(q)
        out += datura(c - norm(ax) * 0.03, ax, 0.215, 0.17, 0.3 * s, w)
    return out


def datura(c, ax, r, d, ph, w):
    Bf = frame(ax)
    n, m = 14, 60
    v = np.linspace(0, 1, n)[:, None]
    th = np.linspace(0, 2 * PI, m, endpoint=False)[None]
    k = np.abs(np.cos(2.5 * (th + ph)))
    lobe = k**2.2
    rr = 0.10 * r + 0.34 * r * v**1.2 + r * v**2.6 * (0.36 + 0.34 * lobe)
    zz = d * v**0.8 - 0.32 * d * v**5 * (1.1 - lobe * 0.2) + 0.10 * d * v**4 * np.cos(5 * (th + ph))
    P = np.stack([np.cos(th) * rr, np.sin(th) * rr, zz], -1).reshape(-1, 3)
    V = np.concatenate([P, P * [0.985, 0.985, 1] + [0, 0, -0.006]])
    q = quads(n, m, True)
    F = np.concatenate([q, q[:, ::-1] + n * m])
    N1 = normals(P, q)
    uv = np.stack([np.tile(np.repeat(v[:, 0], m), 2), np.zeros(2 * n * m)], 1)
    out = [Part('datura', 'flower', V @ Bf.T + c, F, np.concatenate([N1, -N1]) @ Bf.T, uv, np.tile(np.tile(k[0], n), 2), w)]
    for i in range(5):
        an = i / 5 * 2 * PI
        e = np.array([np.cos(an) * 0.13 * r, np.sin(an) * 0.13 * r, d * (0.92 + 0.05 * (i % 2))])
        out.append(tube(np.array([[0, 0, 0.1 * d], e * [0.5, 0.5, 0.6], e]) @ Bf.T + c, 0.0055, 'core', 4, 5, w))
        out.append(ball(e @ Bf.T + c, 0.013, 'core', w, 7, 9))
    return out


def tube(P, r, mat, n, m, w, closed=False, name='tube', ry=None):
    if closed:
        C = np.asarray(P, float)
        T = norm(np.roll(C, -1, 0) - np.roll(C, 1, 0))
    else:
        C = spline(P, n)
        T = norm(np.gradient(C, axis=0))
    u = np.array([0, 0, 1.0]) if abs(T[0][2]) < 0.9 else np.array([0, 1.0, 0])
    X, Y = [], []
    for t in T:
        u = norm(u - t * (u @ t))
        X.append(np.cross(t, u))
        Y.append(u)
    X, Y = np.array(X), np.array(Y)
    if closed:
        C, X, Y = (np.concatenate([q, q[:1]]) for q in (C, X, Y))
    V, F = loft(C, X, Y, r, r if ry is None else ry, m, (not closed, not closed))
    if closed:  # 首尾同位，焊在一起 | weld the seam
        k = (len(C) - 1) * m
        F = np.where(F >= k, F - k, F)
        V = V[:k]
        a = V[F]
        c = V.mean(0)
        out = np.einsum('ij,ij->i', normals(V, F), V - C[np.arange(k) // m]).sum()
        F = F if out > 0 else F[:, ::-1]
    return Part(name, mat, V, F, w=w)


def ball(c, r, mat, w, n=10, m=14, name='ball'):
    th = np.linspace(0, PI, n)[:, None]
    ph = np.linspace(0, 2 * PI, m, endpoint=False)[None]
    U = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th) * np.ones_like(ph)], -1).reshape(-1, 3)
    r = np.broadcast_to(r, (3,))
    V = U * r + c
    F = outward(V, quads(n, m, True))
    a = V[F]
    F = F[np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-10]
    return Part(name, mat, V, F, norm(U / r), w=w)
