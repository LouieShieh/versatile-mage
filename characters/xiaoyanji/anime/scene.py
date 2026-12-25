"""搭出小炎姬：头发、焰花、衣服、姿势 | Assemble Xiao Yanji: hair, datura blossoms, outfit, pose."""

import pickle
import time

import numpy as np

from mesh import PI, Mesh, ball, cone, ell, head_mesh, head_surface, lock, norm, quads, rotm, sdf, smax, smin, tube
from raster import OUT

R = np.random.RandomState(7)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def sc(az, z, off=0.0):
    """头皮上的点，az 为角度，off 为离头皮的距离 | point above the scalp."""
    a = np.radians(az)
    x, y = head_surface(np.array(float(z)), np.array(a))
    c = np.array([0, 0.05, 0.50])
    p = np.array([float(x), float(y), z])
    return p + norm(p - c) * off


CEN = np.array([0, 0.06, 0.45])


def hair(M, chibi=False):
    n, m = 90, 180
    z = 0.055 + 0.945 * np.linspace(0, 1, n) ** 0.8
    a = np.linspace(-PI, PI, m, endpoint=False)
    Z, A = np.meshgrid(z, a, indexing='ij')
    X, Y = head_surface(Z, A)
    V = np.stack([X, Y, Z], -1)
    c = np.array([0, 0.05, 0.5])
    line = np.interp(np.abs(np.degrees(A)), [0, 45, 66, 90, 120, 180], [0.80, 0.78, 0.60, 0.30, 0.14, 0.08])
    off = (0.068 + 0.050 * ss(0.80, 1, Z)) * ss(-0.02, 0.10, Z - line) - 0.02 * (Z < line)
    V = V + norm(V - c) * off[..., None]
    V = V.reshape(-1, 3)
    F = quads(n, m, True)
    keep = (Z - line).reshape(-1)[F].max(1) > -0.03
    M.add(V, F[keep], 'hair', 0.12, 0, name='cap')
    top = np.array([0.02, 0.0, 1.108])
    # 刘海 | fringe: (落点角度, 落点高度, 宽, 侧弯)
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
        P = [
            top - [0, 0, 0.055] + [np.sin(np.radians(az)) * 0.06, -0.05 * np.cos(np.radians(az)), -0.004],
            sc(az * 0.74, 0.975, 0.108 + h),
            sc(az * 0.88, 0.82, 0.108 + h),
            sc(az * 0.98, 0.64, 0.096 + h),
            sc(az + b, ze, 0.064 + h),
        ]
        lock(M, P, w, 0.034, prof='bang', cen=CEN, t=(0.05, 0.52), name='bang', n=54)
    for az, ze, w, b in [
        (-37, 0.555, 0.026, -6),
        (-2, 0.56, 0.024, 6),
        (26, 0.555, 0.026, 7),
        (55, 0.50, 0.026, 6),
        (-54, 0.50, 0.026, -5),
    ]:
        lock(
            M,
            [sc(az * 0.86, 0.90, 0.105), sc(az, 0.74, 0.105), sc(az + b, ze, 0.080)],
            w,
            0.016,
            prof='thin',
            cen=CEN,
            t=(0.1, 0.5),
            name='bang2',
        )
    for s in (-1, 1):
        # 脸侧长发 | face-framing side locks
        for az, w, ze, x1, x2, y, t1 in [
            (70, 0.110, -0.72, 0.415, 0.350, -0.20, 0.92),
            (84, 0.150, -1.18, 0.47, 0.47, -0.13, 1.0),
            (61, 0.046, -0.10, 0.375, 0.335, -0.24, 0.62),
            (99, 0.16, -1.52, 0.52, 0.60, -0.04, 1.0),
        ]:
            p0 = sc(s * az * 0.80, 0.955, 0.050)
            p1 = sc(s * az * 0.97, 0.72, 0.110)
            p2 = sc(s * az, 0.40, 0.095)
            e = np.array([s * (x1 + 0.03), p2[1] + (y - p2[1]) * 0.45, 0.06])
            ze = ze * (0.60 if chibi and ze < -0.5 else 1)
            q = np.array([s * x1, y, ze * 0.45])
            r = np.array([s * x2, y - 0.02, ze + 0.13])
            r2 = np.array([s * (x2 - 0.075), y - 0.055, ze])
            pts = [p0, p1, p2, e, q, r, r2] if ze < -0.3 else [p0, p1, p2, e, [s * x2, y - 0.03, ze]]
            lock(M, pts, w, 0.045, prof='long', cen=np.array([0, 0.12, 0.3]), t=(0.08, t1), name='side', n=80)
    # 后发 | long back hair
    N = 9 if chibi else 17
    for layer, (rad, zend, w, off) in enumerate([(0.60, -2.02, 0.175, 0.115), (0.50, -1.72, 0.16, 0.085)]):
        for i in range(N):
            az = 98 + (i + 0.5 * layer) / (N - 1 + 0.5) * (262 - 98)
            az = az if az < 180 else az - 360
            a = np.radians(az)
            s = np.sign(np.sin(a)) or 1
            side = abs(np.sin(a))
            j = R.uniform(-1, 1)
            p0 = sc(az, 0.985, off - (0.15 if chibi else 0.075))
            p1 = sc(az, 0.72, off + 0.01)
            p2 = sc(az, 0.34, off + 0.02)
            f = np.array([np.sin(a), -np.cos(a) * 0.62, 0])
            o = np.array([0, 0.10, 0])
            kc = 0.55 if chibi else 1.0
            wob = 0.05 * np.sin(i * 2.1 + layer) * kc
            ze = (zend + 0.14 * side + 0.17 * j) * kc
            fl = 0.35 if chibi else 1.0
            q1 = f * (rad * 0.80) + o + [0, 0, -0.12 * kc]
            q2 = f * (rad * 0.98 + wob * 0.4) + o + [0, 0, -0.62 * kc]
            q3 = f * (rad * (1 + 0.16 * fl) - wob) + o + [0, 0.02, -1.15 * kc]
            tw = 0.07 * np.sin(i * 1.7 + layer * 2 + 0.6) * kc
            q4 = f * (rad * (1 + 0.30 * fl + 0.05 * side) + wob) + o + [s * tw, 0.02, ze + 0.30 * kc]
            q5 = f * (rad * (1 + 0.22 * fl + 0.10 * side * fl) + wob) + o + [s * (tw * 0.2 + 0.05), -0.03, ze]
            lock(
                M,
                [p0, p1, p2, q1, q2, q3, q4, q5],
                w * (1 + 0.1 * j) * (1.55 if chibi else 1),
                0.055,
                prof='long',
                cen=np.array([0, 0.1, 0.4]),
                up=f + [0, 0, 0.05],
                t=(0.05, 1),
                name='back',
                n=110,
            )
    # 衬底 | inner sheet so no gap shows between locks
    zz = np.linspace(0.55, -1.0 if chibi else -1.45, 50)[:, None]
    aa = np.radians(np.linspace(100, 260, 70))[None]
    r = (
        np.interp(zz, [-1.0, -0.45, -0.1, 0.2, 0.6], [0.30, 0.36, 0.39, 0.41, 0.41])
        if chibi
        else np.interp(zz, [-1.5, -0.6, -0.1, 0.2, 0.6], [0.52, 0.43, 0.40, 0.41, 0.41])
    )
    V = np.stack([np.sin(aa) * r, -np.cos(aa) * r * 0.48 + 0.09 + 0 * zz, zz + 0 * aa], -1).reshape(-1, 3)
    M.add(V, quads(50, 70, False), 'inner', 0.3, name='inner')
    lock(
        M,
        [top + [0, 0, -0.01], top + [0.03, -0.07, 0.10], top + [0.13, -0.13, 0.13], top + [0.20, -0.13, 0.055]],
        0.030,
        0.014,
        prof='thin',
        up=(0, -1, 0.4),
        t=(0.15, 0.75),
        name='ahoge',
    )
    lock(
        M,
        [top + [0, 0, -0.01], top + [-0.02, -0.05, 0.07], top + [-0.08, -0.09, 0.10]],
        0.018,
        0.010,
        prof='thin',
        up=(0, -1, 0.4),
        t=(0.15, 0.6),
        name='ahoge',
    )


def frame(ax):
    z = norm(np.asarray(ax, float))
    x = norm(np.cross([0, 0, 1.0], z))
    return np.stack([x, np.cross(z, x), z], 1)


def datura(M, c, ax, r=0.20, d=0.20, ph=0.0, kind='flower'):
    """五裂喇叭花 | five-pointed trumpet blossom."""
    B = frame(ax)
    n, m = 34, 150
    v = np.linspace(0, 1, n)[:, None]
    th = np.linspace(0, 2 * PI, m, endpoint=False)[None]
    k = np.abs(np.cos(2.5 * (th + ph)))
    lobe = k**2.2
    rr = 0.10 * r + 0.34 * r * v**1.2 + r * v**2.6 * (0.36 + 0.34 * lobe)
    zz = d * v**0.8 - 0.32 * d * v**5 * (1.1 - lobe * 0.2) + 0.10 * d * v**4 * np.cos(5 * (th + ph))
    P = np.stack([np.cos(th) * rr, np.sin(th) * rr, zz], -1)
    e = 0.006
    Q = P * [0.985, 0.985, 1] + [0, 0, -e]
    V = np.concatenate([P.reshape(-1, 3), Q.reshape(-1, 3)])
    q = quads(n, m, True)
    F = np.concatenate([q, q[:, ::-1] + n * m])
    t = np.repeat(v[:, 0], m)
    s = np.tile(k[0], n)
    a = V[F]
    fn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, F[:, i], fn)
    M.add(
        V @ B.T + c, F, kind, np.tile(t, 2), np.concatenate([s, s + 2]), N=norm(N) @ B.T, name='datura', flipfix=False
    )
    for i in range(5):
        an = i / 5 * 2 * PI
        e = np.array([np.cos(an) * 0.13 * r, np.sin(an) * 0.13 * r, d * (0.92 + 0.05 * (i % 2))])
        tube(M, np.array([[0, 0, 0.1 * d], e * [0.5, 0.5, 0.6], e]) @ B.T + c, 0.0055, 'core', 10, 6)
        ball(M, e @ B.T + c, 0.013, 'core', 10, 12)


def bud(M, c, ax, L=0.16, w=0.035):
    B = frame(ax)
    n, m = 24, 30
    v = np.linspace(0, 1, n)[:, None]
    th = np.linspace(0, 2 * PI, m, endpoint=False)[None]
    r = w * np.interp(v, [0, 0.15, 0.55, 0.8, 1], [0.35, 0.55, 1, 0.6, 0.02]) * (1 + 0.10 * np.cos(5 * (th + 4 * v)))
    M.add(
        np.stack([np.cos(th) * r, np.sin(th) * r, L * v + 0 * th], -1).reshape(-1, 3) @ B.T + c,
        quads(n, m, True),
        'flower',
        np.repeat(v[:, 0], m),
        name='bud',
    )


def leaf(M, c, d, up, L=0.17, w=0.045, kind='flame', t=(0, 1)):
    d = norm(np.asarray(d, float))
    up = np.asarray(up, float)
    lock(
        M,
        [c, c + d * L * 0.5 + up * 0.012, c + d * L - up * 0.01],
        w,
        0.008,
        kind=kind,
        prof='flame',
        up=up,
        t=t,
        name='leaf',
        n=24,
        m=9,
    )


def flowers(M):
    for s in (-1, 1):
        c = sc(s * 60, 0.90, 0.125)
        ax = np.array([s * 0.66, -0.62, 0.42])
        B = frame(ax)
        for k, an in enumerate((150, 205, 262, 320) if s > 0 else (30, -25, -82, -140)):
            leaf(
                M,
                c - norm(ax) * 0.050,
                B @ np.array([np.cos(np.radians(an)), np.sin(np.radians(an)), 0.05]),
                norm(ax),
                0.235 - 0.02 * (k % 2),
                0.050,
                t=(0.2, 1),
            )
        datura(M, c - norm(ax) * 0.03, ax, 0.215, 0.17, ph=0.3 * s)


# ---------- 身体 | body ----------
SH = 0.315


def body(M, chibi=False):
    def f(p):
        return smin(
            cone(p, (0, 0.045, 0.16), (0, 0.05, -0.42), 0.084, 0.092),
            smin(
                cone(p, (-SH + 0.04, 0.05, -0.47), (SH - 0.04, 0.05, -0.47), 0.085, 0.085),
                ell(p, (0, 0.06, -0.62), (0.27, 0.185, 0.26)),
                0.10,
            ),
            0.09,
        )

    sdf(M, f, (-0.5, -0.3, -0.9), (0.5, 0.4, 0.14), 0.012, 'skin', 'neck')
    for s in (-1, 1):
        S, El, W = (
            np.array([s * (SH + 0.02), 0.05, -0.50]),
            (np.array([0.56, 0.34, -1.00]) if s > 0 and not chibi else np.array([s * 0.50, 0.13, -1.00])),
            (np.array([0.24, 0.72, -1.38]) if s > 0 and not chibi else np.array([s * 0.20, 0.24, -1.42])),
        )

        def g(p):
            return smin(cone(p, S, El, 0.078, 0.066), cone(p, El, W, 0.066, 0.050), 0.03)

        lo = np.minimum(np.minimum(S, El), W) - 0.12
        hi = np.maximum(np.maximum(S, El), W) + 0.12
        sdf(M, g, lo, hi, 0.010, 'skin', 'arm')
        # 泡泡袖 | puff sleeve
        d = norm(El - S)
        c = S + d * 0.13

        def puff(p, S=S, d=d):
            q = p - S
            h = q @ d
            rad = np.linalg.norm(q - h[..., None] * d, axis=-1)
            u = np.stack([q @ norm(np.cross(d, [0, 1.0, 0])), q @ norm(np.cross(np.cross(d, [0, 1.0, 0]), d))], -1)
            an = np.arctan2(u[..., 1], u[..., 0])
            r = np.interp(
                h, [-0.14, -0.05, 0.06, 0.20, 0.285, 0.31], [0.06, 0.125, 0.158, 0.152, 0.102, 0.098]
            ) + 0.007 * np.cos(13 * an) * np.clip(1 - np.abs(h - 0.13) / 0.2, 0, 1)
            return smax((rad - r) * 0.8, np.maximum(h - 0.31, -0.14 - h), 0.02)

        sdf(
            M,
            puff,
            np.minimum(S, S + d * 0.3) - 0.22,
            np.maximum(S, S + d * 0.3) + 0.22,
            0.010,
            'white',
            'puff',
            smooth=2,
        )
        tube(M, [S + d * 0.285, S + d * 0.325], 0.110, 'ribbon', 6, 40, name='cuff')

    # 上衣 | blouse
    def bl(p):
        return smax(
            f(p) - 0.026,
            p[..., 2]
            + 0.40
            - 0.9 * np.maximum(np.abs(p[..., 0]) - 0.10, 0)
            + 0.10 * np.clip(-p[..., 1] / 0.12, -0.3, 1) * np.exp(-((p[..., 0] / 0.10) ** 2)),
            0.015,
        )

    sdf(M, bl, (-0.52, -0.32, -0.92), (0.52, 0.42, -0.20), 0.011, 'white', 'blouse')
    # 圆领 | rounded collar
    for s in (-1, 1):
        n, m = 40, 14
        a = np.radians(np.linspace(4, 172, n))[:, None]
        v = np.linspace(0, 1, m)[None]
        w = np.interp(a, np.radians([4, 14, 50, 110, 172]), [0.09, 0.165, 0.175, 0.15, 0.14])
        r = 0.118 + w * v
        x = s * np.sin(a) * r * 1.12
        y = 0.045 - np.cos(a) * (0.105 + w * v * 0.95)
        z = (
            -0.335
            - 0.085 * np.cos(a) * (np.cos(a) > 0)
            - (0.040 * v + 0.150 * v**2) * (1 - 0.15 * np.cos(a))
            + 0.03 * (np.cos(a) < 0)
        )
        P = np.stack([x, y - 0.018 * np.sin(PI * v) * np.cos(a), z + 0.022 + 0.018 * np.sin(PI * v)], -1)
        V = np.concatenate([P.reshape(-1, 3), (P - [0, 0, 0.012]).reshape(-1, 3)])
        q = quads(n, m, False)
        M.add(V, np.concatenate([q, q[:, ::-1] + n * m]), 'white', np.tile(np.tile(v[0], n), 2), 1.0, name='collar')
    # 领结 | neck ribbon
    b = np.array([0, -0.235, -0.475])
    for s in (-1, 1):
        lock(
            M,
            [b, b + [s * 0.09, -0.02, 0.055], b + [s * 0.185, 0.0, 0.02]],
            0.062,
            0.030,
            'ribbon',
            'flame',
            up=(0, -1, 0),
            t=(0, 0.4),
            name='bow',
            n=30,
        )
        lock(
            M,
            [b + [s * 0.185, 0, 0.02], b + [s * 0.10, -0.028, -0.022], b],
            0.045,
            0.026,
            'ribbon',
            'flame',
            up=(0, -1, 0.1),
            t=(0.4, 0),
            name='bow',
            n=30,
        )
        lock(
            M,
            [b, b + [s * 0.045, -0.02, -0.11], b + [s * 0.09, -0.02, -0.25]],
            0.040,
            0.012,
            'ribbon',
            'long',
            up=(0, -1, 0),
            t=(0, 0.6),
            name='tail',
            n=30,
        )
    ball(M, b + [0, -0.030, 0], (0.034, 0.024, 0.036), 'gold', name='knot')

    # 背带裙 | pinafore dress
    def tors(p):
        return smin(
            ell(p, (0, 0.06, -0.64), (0.285, 0.205, 0.29)), ell(p, (0, 0.05, -1.05), (0.235, 0.178, 0.32)), 0.16
        )

    def bod(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        neck = (
            -0.485 - 0.135 * np.exp(-((np.abs(x) / 0.115) ** 3)) * (y < 0.05) - 3.2 * np.maximum(np.abs(x) - 0.235, 0)
        )
        d = smax(tors(p) - 0.040, z - neck, 0.012)
        return smax(d, -1.16 - z, 0.01)

    sdf(M, bod, (-0.5, -0.34, -1.2), (0.5, 0.42, -0.28), 0.010, 'dress', 'bodice', tfn=lambda V: 0 * V[:, 2] + 0.05)
    a = np.linspace(0, 2 * PI, 100, endpoint=False)
    tube(
        M,
        np.stack([np.sin(a) * 0.268, 0.05 - np.cos(a) * 0.212, 0 * a - 1.13], 1),
        0.034,
        'ribbon',
        closed=True,
        name='belt',
        sq=1.0,
    )
    for i, x in enumerate((-0.0,)):
        ball(M, (0, -0.196, -1.13), (0.046, 0.020, 0.046), 'gold', name='buckle')
    for i in range(2):
        ball(M, (0, -0.190 + 0.004 * i, -0.80 - 0.14 * i), (0.020, 0.012, 0.020), 'gold', name='button')
    skirt(M, -1.13, -2.18, 0.262, 0.80, 13, 0.075, 'dress', 'skirt')
    skirt(M, -1.20, -2.29, 0.22, 0.74, 26, 0.03, 'white', 'petti', flame=False)
    # 腿、袜、鞋 | legs, socks, shoes
    for s in (-1, 1):
        k = np.array([s * 0.165, 0.03, -1.7])
        kn = np.array([s * 0.150, 0.0, -2.62])
        an = np.array([s * 0.150, 0.06, -3.52])

        def g(p):
            return smin(
                cone(p, k, kn, 0.142, 0.098),
                smin(
                    cone(p, kn, kn + (an - kn) * 0.35 + [0, 0.02, 0], 0.096, 0.097),
                    cone(p, kn + (an - kn) * 0.35 + [0, 0.02, 0], an, 0.097, 0.060),
                    0.03,
                ),
                0.04,
            )

        sdf(
            M,
            lambda p: np.maximum(g(p), -2.80 - p[..., 2]),
            np.minimum(k, an) - [0.2, 0.2, 0],
            np.maximum(k, an) + 0.2,
            0.013,
            'skin',
            'leg',
        )
        sdf(
            M,
            lambda p: np.maximum(g(p) - 0.012, p[..., 2] + 2.80),
            np.minimum(k, an) - [0.2, 0.2, 0.1],
            [an[0] + 0.2, 0.25, -2.7],
            0.012,
            'sock',
            'sock',
        )
        a = np.linspace(0, 2 * PI, 60, endpoint=False)
        c = kn + (an - kn) * 0.20
        tube(
            M,
            np.stack([c[0] + np.sin(a) * 0.106, c[1] + 0.004 + np.cos(a) * 0.106, 0 * a - 2.80], 1),
            0.015,
            'ribbon',
            closed=True,
            name='sockband',
        )
        t = np.array([s * 0.135, -0.20, -3.665])
        h = np.array([s * 0.150, 0.085, -3.64])

        def foot(p):
            return smax(smin(cone(p, h, t, 0.088, 0.098), cone(p, an, h, 0.068, 0.080), 0.05), -3.735 - p[..., 2], 0.02)

        sdf(
            M,
            lambda p: np.maximum(foot(p), p[..., 2] + 3.52),
            (min(t[0], h[0]) - 0.15, -0.36, -3.8),
            (max(t[0], h[0]) + 0.15, 0.25, -3.45),
            0.010,
            'sock',
            'foot',
        )

        def op(p):
            return np.maximum(foot(p) - 0.016, np.minimum(p[..., 2] + 3.60 + 0.045 * 0, 9))

        def shoe(p):
            return np.maximum(
                np.maximum(op(p), -ell(p, (s * 0.160, -0.045, -3.55), (0.078, 0.125, 0.10))), -3.76 - p[..., 2]
            )

        sdf(M, shoe, (min(t[0], h[0]) - 0.17, -0.40, -3.8), (max(t[0], h[0]) + 0.17, 0.27, -3.5), 0.009, 'shoe', 'shoe')
        tube(
            M,
            [
                (s * 0.165 - 0.092, -0.03, -3.625),
                (s * 0.165 - 0.05, -0.055, -3.565),
                (s * 0.165 + 0.05, -0.055, -3.565),
                (s * 0.165 + 0.092, -0.03, -3.625),
            ],
            0.015,
            'shoe',
            24,
            10,
            name='strap',
        )


def skirt(M, z0, z1, r0, r1, pl, amp, kind, name, flame=True):
    n, m = 70, 520
    v = np.linspace(0, 1, n)[:, None]
    th = np.linspace(0, 2 * PI, m, endpoint=False)[None]
    r = r0 + (r1 - r0) * (v**0.80)
    tri = np.cos(pl * th + 0.5 * np.sin(th * 2))
    fold = amp * v**1.1 * (tri * 0.55 + 0.12 * np.cos(2 * pl * th))
    sw = 1 + 0.05 * np.sin(th * 3 + 1) * v**2
    R_ = (r + fold) * sw
    zz = z0 + (z1 - z0) * v + 0.03 * v**3 * np.cos(pl * th)
    if flame:
        k = np.abs(((th * pl / PI) % 2) - 1)
        zz = zz - 0.10 * ss(0.86, 1, v) * (k**1.5 - 0.5)
    P = np.stack([np.sin(th) * R_, 0.05 - np.cos(th) * R_ * 0.80, zz], -1)
    V = np.concatenate([P.reshape(-1, 3), (P * [0.982, 0.982, 1] + [0, 0.001, 0]).reshape(-1, 3)])
    q = quads(n, m, True)
    e = np.arange(m) + (n - 1) * m
    e2 = np.roll(e, -1)
    hem = np.concatenate([np.stack([e, e2, e2 + n * m], 1), np.stack([e, e2 + n * m, e + n * m], 1)])
    M.add(
        V,
        np.concatenate([q, q[:, ::-1] + n * m, hem]),
        kind,
        np.tile(np.repeat(v[:, 0], m), 2),
        np.tile(np.tile(tri[0], n), 2),
        name=name,
    )


def ear(M, s):
    c = np.array([s * 0.392, 0.06, 0.35])

    def g(p):
        return smax(
            ell(p, c + [s * 0.012, 0, 0], (0.034, 0.062, 0.095)),
            -ell(p, c + [s * 0.05, -0.02, 0.008], (0.028, 0.035, 0.055)),
            0.015,
        )

    sdf(M, g, c - 0.13, c + 0.13, 0.006, 'skin', 'ear')


def build(yaw=-13, pitch=4, roll=5, byaw=9, chibi=False):
    global R
    R = np.random.RandomState(7)  # 每次重置，结果才可重复 | reset so results repeat
    M = Mesh()
    V, F, uv = head_mesh(M)
    M.add(V, F, 'face', 0.5, 0, uv, name='face')
    hair(M, chibi)
    flowers(M)
    nh = len(M.V)
    L = [v.copy() for v in M.V]
    Q = rotm((0, 1, 0), roll) @ rotm((1, 0, 0), pitch) @ rotm((0, 0, 1), yaw)
    piv = np.array([0, 0.04, -0.10])
    for i in range(nh):
        v = M.V[i]
        w = ss(-1.3, 0.15, v[:, 2])[:, None]
        q = (v - piv) @ Q.T + piv
        M.V[i] = v * (1 - w) + q * w
        M.N[i] = norm(M.N[i] * (1 - w) + (M.N[i] @ Q.T) * w)
    body(M, chibi)
    B = rotm((0, 0, 1), byaw)
    bs, bz = (0.62, 0.225) if chibi else (0.95, 0.285)
    for i in range(nh, len(M.V)):
        if chibi:
            z = M.V[i][:, 2]
            M.V[i] = np.stack(
                [
                    M.V[i][:, 0] * (1 + 0.12 * ss(-2.2, -3.0, z)),
                    M.V[i][:, 1],
                    np.where(z < -2.2, -2.2 + (z + 2.2) * 0.55, z),
                ],
                1,
            )
        M.V[i] = (M.V[i] * bs) @ B.T + [0, 0, bz]
        M.N[i] = M.N[i] @ B.T
    L += M.V[nh:]
    D = M.done()
    zz = D['V'][:, 2]
    D['V'][:, 0] += 0 if chibi else 0.075 * np.sin(np.pi * np.clip((zz + 2.6) / 2.7, 0, 1)) - 0.02 * ss(-0.3, 0.6, zz)
    D['L'] = np.concatenate(L)
    D['Q'] = Q
    D['piv'] = piv
    return D


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    t = time.time()
    D = build()
    pickle.dump(D, open(OUT / 'scene.pkl', 'wb'))
    pickle.dump(build(yaw=-9, roll=6, byaw=4, chibi=True), open(OUT / 'chibi.pkl', 'wb'))
    print(len(D['V']), len(D['F']), time.time() - t)
