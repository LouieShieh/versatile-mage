"""可复用的角色部件 | Reusable character pieces."""

from geo import *


def hairline(tab):
    a = np.array(tab, float)
    return lambda az: np.interp(np.abs(az), a[:, 0], a[:, 1])


def L(head, pts, w, h=None, **kw):
    """贴头皮的毛束：控制点为 (az, el, off) | scalp lock from (az, el, off) control points."""
    p = np.array(pts, float)
    P = np.array([head.surf(np.array(a), np.array(e), o) for a, e, o in p])
    return lock(P, w, h, **kw)


def LL(
    head,
    pts,
    w,
    h=None,
    kids=((0.45, 9, -4, 0.05, 0.5), (0.60, -8, 2, 0.07, 0.42)),
    t1=1.0,
    t0=0.0,
    row=0,
    sway=(0, 0.5),
    profile=HAIR,
    n=34,
    **kw
):
    """主毛束 + 分叉小火舌：kids=(起点比例, 方位偏移, 仰角偏移, 外翘, 宽度比) | main lock plus branching licks."""
    pts = np.array(pts, float)
    D = spline(pts / [30, 30, 0.3], 41) * [30, 30, 0.3]
    h = w * 0.5 if h is None else h
    out = [L(head, pts, w, h, t0=t0, t1=t1, row=row, sway=sway, profile=profile, n=n, **kw)]
    for f, da, de, dof, kw_ in kids:
        i = int(f * 40)
        q = D[i:]
        g = np.linspace(0, 1, len(q))
        r = q[:: max(1, len(q) // 5)].copy()
        g = np.linspace(0, 1, len(r))
        r[:, 0] += da * g**1.3
        r[:, 1] += de * g
        r[:, 2] += 0.012 + dof * g**2 + 0.02 * np.sin(g * PI)
        a = t0 + (t1 - t0) * f
        out.append(
            L(
                head,
                r,
                w * kw_,
                h * kw_ * 1.1,
                t0=max(a - 0.1, 0),
                t1=min(t1 + 0.08, 1),
                row=row,
                sway=(sway[0] + (sway[1] - sway[0]) * f**1.5, sway[1]),
                profile=FLAME,
                n=24,
                **kw
            )
        )
    return out


def sym(parts):
    out = []
    for p in parts:
        out += [p, p.mirror()]
    return out


def frame(axis, up=(0, 0, 1)):
    z = norm(axis)
    u = np.asarray(up, float)
    u = u if abs(norm(u) @ z) < 0.97 else np.array([0, 1.0, 0])
    x = norm(np.cross(u, z))
    return np.stack([x, np.cross(z, x), z], 1)


def datura_flower(c, axis, R=0.34, depth=0.36, row=0, core=0, n=5, twist=18, curl=0.10, mat='hair', ph=0.0, sway=0.15):
    """火焰曼陀罗：五裂喇叭形花冠 + 花蕊 | flame datura: five-pointed trumpet corolla with stamens."""
    M = frame(axis)

    def prof(v, th):
        lobe = np.abs(np.cos(n * (th + ph) / 2)) ** 3.2
        r = 0.16 * R + 0.30 * R * v**1.1 + R * v**3.0 * (0.40 + 0.38 * lobe)
        z = depth * (v - 0.0) + curl * R * 2 * v**5 * (lobe * 0.9 - 0.75)
        return r, z

    f = revolve(prof, 26, 160, 'datura', row, mat, thick=0.014, sq=1.0, center=(0, 0), sway=(sway * 0.3, sway)).move(M, c)
    s = [f]
    for i in range(5):
        a = i / 5 * 2 * PI + 0.3
        P = (
            np.array(
                [
                    (0, 0, depth * 0.1),
                    (0.05 * R * np.cos(a), 0.05 * R * np.sin(a), depth * 0.6),
                    (0.17 * R * np.cos(a), 0.17 * R * np.sin(a), depth * (1.02 + 0.06 * (i % 2))),
                ]
            )
            @ M.T
            + c
        )
        s.append(tube(P, 0.010, 14, 6, mat='glowsolid', row=core, t=np.repeat(np.linspace(0.2, 1, 14), 6)))
        s.append(ball(P[-1], 0.022, 8, 10, mat='glowsolid', row=core, t=1.0))
    # 花萼 | calyx
    for i in range(5):
        a = (i + 0.5) / 5 * 2 * PI
        d = np.array([np.cos(a), np.sin(a), 0])
        P = np.array([d * 0.02 + (0, 0, -0.02), d * 0.22 * R + (0, 0, 0.04), d * 0.40 * R + (0, 0, depth * 0.42)]) @ M.T + c
        s.append(petal(P, 0.13 * R, 0.25, 0.010, 12, 7, row=core, mat='gold', t=(0.4, 0.6), up=M @ d, tip=1.4))
    return s


def open_tube(
    C, r, thick=0.016, n=30, k=40, row=0, mat='cloth', name='sleeve', t=(0, 1), sway=(0, 0.4), wav=0.0, wn=6, up=None, squash=1.0
):
    """开口布筒（袖子）| open cloth tube such as a sleeve."""
    C = spline(C, n)
    T = norm(np.gradient(C, axis=0))
    v = np.linspace(0, 1, n)
    r = np.interp(v, np.linspace(0, 1, len(r)), r) if len(r) < 4 else prof(list(zip(np.linspace(0, 1, len(r)), r)), v)
    a = np.linspace(0, 2 * PI, k, endpoint=False)
    u = np.array([0, 0, 1.0]) if up is None else np.asarray(up, float)
    A = []
    B = []
    for i in range(n):
        u = norm(u - T[i] * (u @ T[i]))
        s = np.cross(T[i], u)
        d = np.outer(np.cos(a), s) + np.outer(np.sin(a) * squash, u)
        rr = r[i] * (1 + wav * v[i] ** 2 * np.sin(a * wn))
        th = thick * (1 - 0.6 * v[i])
        A.append(C[i] + d * rr[:, None])
        B.append(C[i] + d * (rr - th)[:, None])
    o = n * k
    g = grid_faces(n, k, True)
    F = [f for f in g] + [tuple(o + i for i in f)[::-1] for f in g]
    for i0 in (0, n - 1):
        for j in range(k):
            q = (j + 1) % k
            f = (i0 * k + j, i0 * k + q, o + i0 * k + q, o + i0 * k + j)
            F.append(f[::-1] if i0 == 0 else f)
    tv = np.repeat(t[0] + (t[1] - t[0]) * v, k)
    sw = np.repeat(sway[0] + (sway[1] - sway[0]) * v**1.5, k)
    return Part(name, np.concatenate([A, B]).reshape(-1, 3), F, mat, row, np.tile(tv, 2), sway=np.tile(sw, 2))


def ring(z, r, w=0.02, sq=0.88, center=(0, 0.02), wave=None, **kw):
    a = np.linspace(0, 2 * PI, 120, endpoint=False)
    rr = r if wave is None else r * wave(a)
    zz = z if not callable(z) else z(a)
    return tube(
        np.stack([np.sin(a) * rr + center[0], -np.cos(a) * rr * sq + center[1], np.broadcast_to(zz, a.shape)], 1), w, closed=True, **kw
    )


def bangle(p, d, r, w=0.018, **kw):
    M = frame(d)
    a = np.linspace(0, 2 * PI, 60, endpoint=False)
    return tube(np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a], 1) @ M.T + p, w, closed=True, **kw)


def wisp(p, h, w, lean=(0, 0), row=0, mat='hair', seed=0, up=None, **kw):
    """上升的小火苗 | small rising flame."""
    R = np.random.RandomState(seed)
    s = R.choice([-1, 1])
    lx, ly = lean
    a = 0.16 * h * s
    P = (
        np.array([(0, 0, 0), (a * 0.9 + lx * 0.25, ly * 0.25, h * 0.30), (-a * 0.55 + lx * 0.6, ly * 0.6, h * 0.64), (a * 0.5 + lx, ly, h)])
        + p
    )
    return lock(P, w, w * 0.62, up=(0, -1, 0) if up is None else up, row=row, mat=mat, **kw)


FOOT = [(0, 0.85), (0.15, 1.0), (0.38, 0.86), (0.62, 0.48), (0.82, 0.19), (1, 0.0)]


def fire_ring(n=9, R=0.55, row=0, seed=1, h=(0.12, 0.26), z=-0.09, mat='glow'):
    """脚下的火蕊 | ring of small flames under the feet."""
    Q = np.random.RandomState(seed)
    out = []
    for i in range(n):
        a = i / n * 2 * PI + Q.uniform(-0.15, 0.15)
        r = R * Q.uniform(0.85, 1.1)
        hh = Q.uniform(*h)
        out.append(
            wisp(
                np.array([np.sin(a) * r, -np.cos(a) * r * 0.9, z]),
                hh,
                hh * 0.26,
                (np.sin(a) * 0.05, -np.cos(a) * 0.05),
                row,
                mat,
                seed * 31 + i,
                up=(np.sin(a), -np.cos(a), 0.01),
                profile=FOOT,
            )
        )
    return out


def embers(n, seed, lo, hi, row, s=(0.008, 0.022)):
    Q = np.random.RandomState(seed)
    return [ball(Q.uniform(lo, hi), Q.uniform(*s), 6, 8, mat='glowsolid', row=row, t=Q.uniform(0.3, 1), name='ember') for _ in range(n)]
