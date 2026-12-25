"""身体和衣服的低模部件 | Low-poly body and outfit."""

import numpy as np

from parts import PI, B, Part, PchipInterpolator, ball, chain_w, cone, ell, iso, lock, loft, norm, normals, outward, quads, smax, smin, ss, tube
from rig import ANK, ELB, FING, HA, HIP, HN, HT, KNE, SHO, SK_AT, SOLE, WRI, finger, mir

SH = 0.315


def fin(p):
    """body 坐标 -> 头坐标 | to head coordinates."""
    p.V = B(p.V)
    return p


def flip(p, s):
    """左边镜像出右边 | mirror the left part to make the right one."""
    if s > 0:
        return p
    q = Part(p.name, p.mat, p.V * [-1, 1, 1], p.F[:, ::-1], p.N * [-1, 1, 1], p.uv, p.s)
    q.w = [(b[:-2] + '_R' if b.endswith('_L') else b, k) for b, k in p.w]
    return q


def torso_w(V):
    """躯干权重：胯、腰、胸、锁骨 | torso weights: hips, spine, chest, clavicles."""
    x, z = V[:, 0], V[:, 2]
    a = ss(-1.20, -1.00, z)
    b = ss(-0.98, -0.76, z)
    c = ss(-0.44, -0.30, z) * ss(0.16, 0.08, np.abs(x))
    k = ss(0.14, 0.30, np.abs(x)) * ss(-0.80, -0.58, z) * 0.75
    ch = a * b * (1 - c)
    return [
        ('hips', 1 - a),
        ('spine', a * (1 - b)),
        ('chest', ch * (1 - k)),
        ('clavicle_L', ch * k * (x > 0)),
        ('clavicle_R', ch * k * (x <= 0)),
        ('neck', a * b * c),
    ]


def trunk(p):
    return smin(
        cone(p, (0, 0.045, 0.16), (0, 0.05, -0.42), 0.084, 0.092),
        smin(
            cone(p, (-SH + 0.04, 0.05, -0.47), (SH - 0.04, 0.05, -0.47), 0.085, 0.085),
            ell(p, (0, 0.06, -0.62), (0.27, 0.185, 0.26)),
            0.10,
        ),
        0.09,
    )


def torso():
    out = []
    # 脖子 | neck
    n = 14
    z = np.linspace(0.20, -0.50, n)
    C = np.stack([0 * z, np.interp(z, [-0.42, 0.16], [0.055, 0.045]), z], 1)
    r = np.interp(z, [-0.50, -0.42, -0.36, -0.2, 0.2], [0.20, 0.135, 0.106, 0.089, 0.086])
    X = np.tile([1.0, 0, 0], (n, 1))
    Y = np.tile([0, 1.0, 0], (n, 1))
    V, F = loft(C, X, Y, r, r * 0.97, 24)
    w = ss(-0.12, 0.10, V[:, 2])
    c = ss(-0.46, -0.28, V[:, 2])
    out.append(Part('neck', 'skin', V, F, w=[('head', w), ('neck', (1 - w) * c), ('chest', (1 - w) * (1 - c))]))

    # 小立领，把脖子下面都包住 | a small stand collar that covers everything below the neck
    n = 9
    z = np.linspace(-0.285, -0.52, n)
    C = np.stack([0 * z, np.interp(z, [-0.42, 0.16], [0.055, 0.045]), z], 1)
    r = np.interp(z, [-0.52, -0.42, -0.36, -0.285], [0.225, 0.156, 0.122, 0.104])
    X, Y = np.tile([1.0, 0, 0], (n, 1)), np.tile([0, 1.0, 0], (n, 1))
    V, F = loft(C, X, Y, r, r * 0.97, 24)
    c = ss(-0.46, -0.28, V[:, 2])
    out.append(Part('stand', 'white', V, F, w=[('neck', c), ('chest', 1 - c)]))

    # 上衣 | blouse
    def bl(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        cut = z + 0.375 - 0.9 * np.maximum(np.abs(x) - 0.10, 0)
        return smax(smax(trunk(p) - 0.026, cut, 0.015), -0.90 - z, 0.01)

    V, F, N = iso(bl, (-0.52, -0.32, -0.96), (0.52, 0.42, -0.20), 0.012, 3000)
    out.append(Part('blouse', 'white', V, F, N, w=torso_w(V)))
    # 圆领 | rounded collar
    for s in (-1, 1):
        n, m = 26, 7
        a = np.radians(np.linspace(4, 172, n))[:, None]
        v = np.linspace(0, 1, m)[None]
        w = np.interp(a, np.radians([4, 14, 50, 110, 172]), [0.09, 0.165, 0.175, 0.15, 0.14])
        x = s * np.sin(a) * (0.118 + w * v) * 1.12
        y = 0.045 - np.cos(a) * (0.105 + w * v * 0.95)
        zz = -0.335 - 0.085 * np.cos(a) * (np.cos(a) > 0) - (0.040 * v + 0.150 * v**2) * (1 - 0.15 * np.cos(a)) + 0.03 * (np.cos(a) < 0)
        P = np.stack([x, y - 0.018 * np.sin(PI * v) * np.cos(a), zz + 0.022 + 0.018 * np.sin(PI * v)], -1).reshape(-1, 3)
        q = quads(n, m, False)
        up = normals(P, q)
        q = q if up[:, 2].sum() > 0 else q[:, ::-1]
        up = normals(P, q)
        e = np.concatenate([np.arange(n) * m + m - 1])
        k = n * m
        rim = np.concatenate([np.stack([e[:-1], e[1:], e[1:] + k], 1), np.stack([e[:-1], e[1:] + k, e[:-1] + k], 1)])
        rn = np.cross(P[rim[0, 1]] - P[rim[0, 0]], [0, 0, -1.0])
        rim = rim if rn @ (P[rim[0, 0]] - [0, 0.045, -0.4]) > 0 else rim[:, ::-1]
        V = np.concatenate([P, P - [0, 0, 0.012]])
        F = np.concatenate([q, q[:, ::-1] + k, rim])
        uv = np.stack([np.tile(np.tile(v[0], n), 2), np.zeros(2 * k)], 1)
        out.append(Part('collar', 'collar', V, F, np.concatenate([up, -up]), uv, w=[('chest', 1.0)]))
    # 领结 | neck ribbon
    b = np.array([0, -0.214, -0.475])
    for s, d in ((-1, 'R'), (1, 'L')):
        c1 = [('chest', 1.0)]
        for P, w, h in (
            ([b, b + [s * 0.09, -0.02, 0.055], b + [s * 0.185, 0.0, 0.02]], 0.062, 0.030),
            ([b + [s * 0.185, 0, 0.02], b + [s * 0.10, -0.028, -0.022], b], 0.045, 0.026),
        ):
            p = lock(P, w, h, 'ribbon', 'flame', up=(0, -1, 0), name='bow', n=16, m=7)
            p.w, p.uv = c1, p.uv * 0
            out.append(p)
        wt = chain_w([f'bow_{d}_0', f'bow_{d}_1'], [0.05, 0.5], root='chest')
        P = [b, b + [s * 0.045, -0.02, -0.11], b + [s * 0.09, -0.02, -0.25]]
        p = lock(P, 0.040, 0.012, 'ribbon', 'long', up=(0, -1, 0), name='tail', weight=wt, n=16, m=5)
        p.uv = p.uv * 0
        out.append(p)
    out.append(ball(b + [0, -0.030, 0], (0.034, 0.024, 0.036), 'gold', [('chest', 1.0)], 12, 16, 'knot'))

    # 背带裙上身 | pinafore bodice
    def bod(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        t = smin(ell(p, (0, 0.06, -0.64), (0.285, 0.205, 0.29)), ell(p, (0, 0.05, -1.05), (0.235, 0.178, 0.32)), 0.16)
        neck = -0.485 - 0.135 * np.exp(-((np.abs(x) / 0.115) ** 3)) * (y < 0.05) - 3.2 * np.maximum(np.abs(x) - 0.235, 0)
        return smax(smax(t - 0.040, z - neck, 0.012), -1.18 - z, 0.01)

    V, F, N = iso(bod, (-0.5, -0.34, -1.22), (0.5, 0.42, -0.28), 0.011, 4200)
    out.append(Part('bodice', 'dress', V, F, N, w=torso_w(V)))
    a = np.linspace(0, 2 * PI, 48, endpoint=False)
    belt = np.stack([np.sin(a) * 0.268, 0.05 - np.cos(a) * 0.212, 0 * a - 1.13], 1)
    p = tube(belt, 0.034, 'ribbon', 0, 9, None, True, 'belt')
    p.w = torso_w(p.V)
    out.append(p)
    for c, r, nm in (((0, -0.196, -1.13), (0.046, 0.020, 0.046), 'buckle'), ((0, -0.190, -0.80), (0.020, 0.012, 0.020), 'button'), ((0, -0.186, -0.94), (0.020, 0.012, 0.020), 'button')):
        out.append(ball(c, r, 'gold', torso_w(np.array([c]))[:3], 10, 14, nm))
    return [fin(p) for p in out]


def arm():
    """左臂：泡泡袖、手臂、手 | left arm: puff sleeve, arm, hand."""
    out = []
    d = norm(ELB - SHO)
    x1 = norm(np.cross(d, [0, 1.0, 0]))
    y1 = np.cross(d, x1)
    # 泡泡袖 | puff sleeve
    h = np.array([-0.125, -0.10, -0.06, -0.01, 0.04, 0.09, 0.14, 0.19, 0.23, 0.265, 0.29, 0.31])
    r = PchipInterpolator([-0.14, -0.05, 0.06, 0.20, 0.285, 0.32], [0.045, 0.125, 0.160, 0.153, 0.102, 0.098])(h)
    m = 52
    a = np.linspace(0, 2 * PI, m, endpoint=False)
    f = np.clip(1 - np.abs(h - 0.14) / 0.2, 0, 1)
    rr = r[:, None] + 0.0075 * np.cos(13 * a)[None] * f[:, None]
    V = (SHO + h[:, None] * d)[:, None] + rr[..., None] * (np.cos(a)[None, :, None] * x1 + np.sin(a)[None, :, None] * y1)
    V = V.reshape(-1, 3)
    F = outward(V, quads(len(h), m, True))
    F = np.concatenate([F, [[len(V), (j + 1) % m, j] for j in range(m)]])
    V = np.concatenate([V, [SHO - 0.13 * d]])
    F = outward(V, F)
    hh = np.append(np.repeat(h, m), -0.13)
    w = ss(-0.13, 0.09, hh)
    out.append(Part('puff', 'white', V, F, w=[('upperarm_L', w), ('clavicle_L', (1 - w) * 0.8), ('chest', (1 - w) * 0.2)]))
    a = np.linspace(0, 2 * PI, 36, endpoint=False)
    s_ = np.array([0.284, 0.284, 0.305, 0.326, 0.326])
    r_ = np.array([0.095, 0.109, 0.112, 0.109, 0.080])
    V = (SHO + s_[:, None] * d)[:, None] + r_[:, None, None] * (np.cos(a)[None, :, None] * x1 + np.sin(a)[None, :, None] * y1)
    V = V.reshape(-1, 3)
    out.append(Part('cuff', 'ribbon', V, outward(V, quads(5, 36, True)), w=[('upperarm_L', 1.0)]))
    # 手臂 | arm
    t = np.concatenate([np.linspace(0.40, 0.82, 5), np.linspace(0.88, 1.12, 7), np.linspace(1.18, 1.94, 9), [2.0]])
    C = np.where(t[:, None] < 1, SHO + (ELB - SHO) * t[:, None], ELB + (WRI - ELB) * (t[:, None] - 1))
    C = C + 0.006 * np.exp(-(((t - 1) / 0.10) ** 2))[:, None] * np.array([0, 1.0, 0])
    r = PchipInterpolator([0.3, 0.7, 0.93, 1.0, 1.08, 1.30, 1.7, 2.0], [0.076, 0.071, 0.066, 0.0655, 0.0655, 0.0655, 0.055, 0.0485])(t)
    T = norm(np.gradient(C, axis=0))
    X = norm(np.cross(T, [0, 1.0, 0]))
    V, F = loft(C, X, np.cross(X, T), r, r, 18)
    k = np.repeat(t, 18)
    w = ss(0.88, 1.12, k)
    q = ss(1.90, 2.04, k)
    out.append(Part('arm', 'skin', V, F, w=[('upperarm_L', 1 - w), ('forearm_L', w * (1 - q)), ('hand_L', w * q)]))
    out.append(hand())
    return [fin(p) for p in out]


def hand():
    G = {f[0]: finger(f[0]) for f in FING}
    G['thumb'] = finger('thumb')
    rad = {f[0]: f[5] for f in FING} | {'thumb': 0.0205}

    def loc(p):
        q = p - WRI
        return np.stack([q @ HA, q @ HT, q @ HN], -1)

    def palm(p):
        q = loc(p)
        c = np.array([0.080, -0.002, 0.0])
        tap = 1 + 0.9 * np.clip(q[..., 0] - 0.05, -0.05, 0.09)
        e = np.abs(np.stack([q[..., 0] - c[0], (q[..., 1] - c[1]) / tap, q[..., 2]], -1)) - np.array([0.046, 0.030, 0.002])
        box = np.linalg.norm(np.maximum(e, 0), axis=-1) + np.minimum(e.max(-1), 0) - 0.030
        th = cone(p, WRI + HA * 0.028 + HT * 0.022 + HN * 0.012, G['thumb'][0] + HA * 0.02, 0.030, 0.0245)
        return smin(smin(box, cone(p, WRI - HA * 0.05, WRI + HA * 0.05, 0.0475, 0.034), 0.035), th, 0.022)

    def fd(p, k):
        g, r = G[k], rad[k]
        return smin(cone(p, g[0], g[1], r, r * 0.95), cone(p, g[1], g[2], r * 0.95, r * 0.78), 0.004)

    def f(p):
        four = np.minimum.reduce([fd(p, k) for k in ('index', 'middle', 'ring', 'little')])
        return smin(smin(palm(p), four, 0.016), fd(p, 'thumb'), 0.014)

    P = np.concatenate([[WRI], *G.values()])
    V, F, N = iso(f, P.min(0) - 0.07, P.max(0) + 0.07, 0.0042, 2600, 1)
    # 去掉缩进前臂里的一截 | trim what sits inside the forearm
    keep = (loc(V)[:, 0] > -0.02)[F].any(1)
    F = F[keep]
    ks = list(G)
    D = np.stack([fd(V, k) for k in ks], 1)
    best = D.argmin(1)
    left = np.ones(len(V))
    W = []
    for i, k in enumerate(ks):
        g = G[k]
        u = g[1] - g[0]
        u2 = g[2] - g[1]
        s1 = (V - g[0]) @ norm(u)
        s2 = (V - g[1]) @ norm(u2)
        near = ss(0.026, 0.006, D[:, i]) * (best == i)
        w1 = near * ss(-0.016, 0.022, s1)
        w2 = w1 * ss(-0.015, 0.015, s2)
        W += [(f'{k}_1_L', w1 - w2), (f'{k}_2_L', w2)]
        left = left - w1
    q = ss(-0.03, 0.02, loc(V)[:, 0])
    W += [('hand_L', left * q), ('forearm_L', left * (1 - q))]
    return Part('hand', 'skin', V, F, N, w=W)


def leg():
    """左腿：腿、袜子、鞋 | left leg: leg, sock, shoe."""
    out = []
    t = np.concatenate([[0, 0.2, 0.4, 0.58, 0.72, 0.82], np.linspace(0.88, 1.12, 8), np.linspace(1.18, 1.92, 10), [1.97, 2.02]])
    C = np.where(t[:, None] < 1, HIP + (KNE - HIP) * t[:, None], KNE + (ANK - KNE) * (t[:, None] - 1))
    C[:, 1] += 0.020 * np.exp(-(((t - 1.34) / 0.24) ** 2)) + 0.008 * np.exp(-(((t - 0.45) / 0.3) ** 2))
    r = PchipInterpolator([0, 0.35, 0.7, 0.9, 1.0, 1.1, 1.32, 1.6, 1.85, 2.1], [0.152, 0.140, 0.114, 0.101, 0.0975, 0.0945, 0.099, 0.082, 0.062, 0.058])(t)
    X = np.tile([1.0, 0, 0], (len(t), 1))
    T = norm(np.gradient(C, axis=0))
    Y = norm(np.cross(T, X))

    def wt(k):
        w = ss(0.86, 1.14, k)
        q = ss(1.90, 2.03, k)
        return [('thigh_L', 1 - w), ('shin_L', w * (1 - q)), ('foot_L', w * q)]

    m = 24
    top = t <= 1.26
    V, F = loft(C[top], X[top], Y[top], r[top], r[top], m)
    out.append(Part('leg', 'skin', V, F, w=wt(np.repeat(t[top], m))))
    TS = 1.20  # 袜口 | sock top
    t2 = np.concatenate([[TS, TS], t[t > TS + 0.03]])
    r2 = np.interp(t2, t, r) + 0.012
    r2[0] -= 0.016
    C2 = np.stack([np.interp(t2, t, C[:, i]) for i in range(3)], 1)
    T2 = norm(ANK - KNE)
    Y2 = np.tile(norm(np.cross(T2, [1.0, 0, 0])), (len(t2), 1))
    X2 = np.tile([1.0, 0, 0], (len(t2), 1))
    V, F = loft(C2, X2, Y2, r2, r2, m)
    out.append(Part('sock', 'white', V, F, w=wt(np.repeat(t2, m))))
    a = np.linspace(0, 2 * PI, 32, endpoint=False)
    c, rb = C2[0] + [0, 0, -0.002], r2[1] + 0.004
    band = np.stack([c[0] + np.sin(a) * rb, c[1] + np.cos(a) * rb, 0 * a + c[2]], 1)
    out.append(tube(band, 0.015, 'ribbon', 0, 7, [('shin_L', 1.0)], True, 'sockband'))
    toe = np.array([0.135, -0.20, -3.665])
    heel = np.array([0.150, 0.085, -3.64])

    def foot(p):
        return smax(smin(cone(p, heel, toe, 0.088, 0.098), cone(p, ANK, heel, 0.068, 0.080), 0.05), -3.735 - p[..., 2], 0.02)

    def ft(V):
        k = ss(-0.07, -0.17, V[:, 1])
        q = ss(-3.50, -3.60, V[:, 2])
        return [('toe_L', q * k), ('foot_L', q * (1 - k)), ('shin_L', 1 - q)]

    V, F, N = iso(lambda p: smax(smax(foot(p), p[..., 2] + 3.47, 0.01), -3.70 - p[..., 2], 0.01), (0, -0.36, -3.8), (0.3, 0.25, -3.40), 0.010, 700)
    out.append(Part('foot', 'white', V, F, N, w=ft(V)))

    def shoe(p):
        o = smax(foot(p) - 0.016, p[..., 2] + 3.60, 0.008)
        o = smax(o, -ell(p, (0.150, -0.045, -3.55), (0.078, 0.125, 0.10)), 0.012)
        return smax(o, SOLE - p[..., 2], 0.012)

    V, F, N = iso(shoe, (-0.03, -0.40, -3.82), (0.32, 0.27, -3.5), 0.009, 2200)
    out.append(Part('shoe', 'shoe', V, F, N, w=ft(V)))
    P = [(0.052, -0.03, -3.632), (0.092, -0.055, -3.572), (0.205, -0.055, -3.572), (0.248, -0.03, -3.632)]
    out.append(tube(np.array(P), 0.015, 'shoe', 14, 7, [('foot_L', 1.0)], name='strap'))
    out.append(ball((0.236, -0.052, -3.602), 0.018, 'gold', [('foot_L', 1.0)], 8, 10, 'stud'))
    return [fin(p) for p in out]


def shorts():
    """衬裤：裙子里面穿的白色南瓜裤 | white bloomers worn under the skirt."""

    def f(p):
        pel = ell(p, (0, 0.05, -1.42), (0.265, 0.205, 0.30))
        o = pel
        for s in (-1, 1):
            a, b = mir(HIP + [0.005, 0, 0.02], s), mir(HIP + (KNE - HIP) * 0.36, s)
            o = smin(o, cone(p, a, b, 0.180, 0.186), 0.05)
        o = smax(o, -(p[..., 2] + 1.98), 0.03)
        return smax(o, p[..., 2] + 1.17, 0.01)

    V, F, N = iso(f, (-0.46, -0.30, -2.04), (0.46, 0.38, -1.10), 0.014, 2600)
    x, z = V[:, 0], V[:, 2]
    k = ss(-1.46, -1.80, z) * ss(0.0, 0.10, np.abs(x)) + ss(-1.46, -1.80, z) * ss(0.10, 0.0, np.abs(x)) * 0.35
    w = [('hips', 1 - k), ('thigh_L', k * (x > 0)), ('thigh_R', k * (x <= 0))]
    out = [Part('shorts', 'white', V, F, N, w=w)]
    for s, d in ((1, 'L'), (-1, 'R')):
        a = np.linspace(0, 2 * PI, 36, endpoint=False)
        c = mir(HIP + (KNE - HIP) * 0.385, s)
        band = np.stack([c[0] + np.sin(a) * 0.170, c[1] + np.cos(a) * 0.170, 0 * a + c[2]], 1)
        out.append(tube(band, 0.017, 'ribbon', 0, 7, [(f'thigh_{d}', 1.0)], True, 'garter'))
    return [fin(p) for p in out]


def skirt_w(th, v):
    """裙子权重：左右相邻两条骨链，上下相邻两根骨头 | two neighbouring chains, two neighbouring bones each."""
    k = (np.degrees(th) % 360) / 30
    i, f = np.floor(k).astype(int) % 12, k - np.floor(k)
    f = f * f * (3 - 2 * f) * 0.4 + f * 0.6
    W = {}
    for c in range(12):
        q = np.where(i == c, 1 - f, 0) + np.where((i + 1) % 12 == c, f, 0)
        if q.max() <= 0:
            continue
        for b, x in chain_w([f'skirt_{c}_{j}' for j in range(4)], SK_AT, 0.5, 'hips')(v):
            W[b] = W.get(b, 0) + x * q
    return list(W.items())


def skirt():
    out = []
    for z0, z1, r0, r1, pl, amp, n, per, mat, name in (
        (-1.13, -2.18, 0.262, 0.80, 13, 0.075, 22, 12, 'skirt', 'skirt'),
        (-1.20, -2.29, 0.22, 0.74, 26, 0.030, 9, 8, 'white', 'petti'),
    ):
        m = pl * per
        v = np.linspace(0, 1, n)[:, None]
        th = np.linspace(0, 2 * PI, m + 1)[None]
        r = r0 + (r1 - r0) * v**0.80
        ph = pl * th + 0.5 * np.sin(th * 2)
        tri = np.cos(ph)
        R_ = (r + amp * v**1.1 * (tri * 0.55 + 0.12 * np.cos(2 * pl * th))) * (1 + 0.05 * np.sin(th * 3 + 1) * v**2)
        zz = z0 + (z1 - z0) * v + 0.03 * v**3 * np.cos(pl * th)
        if name == 'skirt':
            k = np.abs(((th * pl / PI) % 2) - 1)
            zz = zz - 0.10 * ss(0.86, 1, v) * (k**1.5 - 0.5)
        P = np.stack([np.sin(th) * R_, 0.05 - np.cos(th) * R_ * 0.80, zz], -1).reshape(-1, 3)
        M = m + 1
        q = quads(n, M, False)
        N = normals(P, q)
        g = N.reshape(n, M, 3)
        g[:, 0] = g[:, -1] = norm(g[:, 0] + g[:, -1])  # 接缝处法线对齐 | match normals across the seam
        if (N * (P - [0, 0.05, 0]))[:, :2].sum() < 0:
            q, N = q[:, ::-1], -N
        V = np.concatenate([P, P * [0.982, 0.982, 1] + [0, 0.001, 0]])
        k = n * M
        e = np.arange(M - 1) + (n - 1) * M
        hem = np.concatenate([np.stack([e, e + 1, e + 1 + k], 1), np.stack([e, e + 1 + k, e + k], 1)])
        hn = np.cross(V[hem[0, 1]] - V[hem[0, 0]], V[hem[0, 2]] - V[hem[0, 0]])
        hem = hem if hn[2] < 0 else hem[:, ::-1]
        uv = np.stack([np.repeat(ph / (2 * PI), n, 0).ravel(), np.repeat(v[:, 0], M)], 1)
        W = [(b, np.tile(x, 2)) for b, x in skirt_w(np.repeat(th, n, 0).ravel(), np.repeat(v[:, 0], M))]
        p = Part(name, mat, V, np.concatenate([q, q[:, ::-1] + k, hem]), np.concatenate([N, -N]), np.tile(uv, (2, 1)), np.tile(np.repeat(tri, n, 0).ravel(), 2), W)
        if name == 'petti':
            p.uv = p.uv * 0
        p.inner = np.arange(2 * k) >= k
        out.append(fin(p))
    return out


def body():
    L = arm() + leg()
    return torso() + shorts() + skirt() + L + [flip(p, -1) for p in L]
