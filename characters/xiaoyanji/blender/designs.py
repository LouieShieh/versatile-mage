"""六款小炎姬 | Six designs for Xiao Yanji."""

from parts import *
from face import Eye, flame_shape, datura, star, C0

TONGUE = [(0, 0.92), (0.15, 1.0), (0.38, 0.84), (0.62, 0.48), (0.82, 0.19), (1, 0.0)]
GOLD = dict(base=[(0, '#c98a2e'), (1, '#ffd98a')], glow=[(0, '#3a1602'), (1, '#4a2204')], rough=0.24, metal=1)


def fire(*c, g=0.55, **k):
    """渐变火焰色带：c 为根→尖的颜色 | flame ramp from root to tip."""
    n = len(c)
    pos = k.pop('pos', None) or [i / (n - 1) for i in range(n)]
    st = list(zip(pos, c))

    def dim(h, s):
        h = h.lstrip('#')
        return '#' + ''.join(f'{int(int(h[i:i+2], 16) * s):02x}' for i in (0, 2, 4))

    return dict(base=st, glow=[(t, dim(x, g * (t**1.6))) for t, x in st], **k)


FLAMEROW = dict(
    base=[(0, '#000000'), (1, '#000000')],
    glow=[(0, '#ffb436'), (0.3, '#ff9420'), (0.65, '#f4480e'), (1, '#b81a06')],
    alpha=[(0, 0.0), (0.10, 0.95), (0.6, 0.85), (1, 0.15)],
    rough=0.9,
)


def d02():
    """曼陀罗：双焰花髻，最贴近原著第 983 章 | Datura twin blossoms, closest to ch. 983."""
    H = Head(cheek=0.085, chin=0.03, width=1.05, taper=0.12, height=0.93)
    rows = [
        dict(
            base=[(0, '#ffdcc6'), (0.45, '#ffb48a'), (1, '#ff6a35')], glow=[(0, '#3a1c10'), (0.5, '#4a180a'), (1, '#c03c0c')], rough=0.40
        ),  # 0 skin
        fire('#4a050c', '#8f0c14', '#d42016', '#ff6a18', '#ffc23e', g=0.62, pos=[0, 0.25, 0.55, 0.80, 1], rough=0.30),  # 1 hair
        fire('#ffb23a', '#ff4420', '#d8141f', '#ff4a26', '#ffc05a', g=0.60, rough=0.32),  # 2 datura
        dict(base=[(0, '#ff9b30'), (1, '#fff0b0')], glow=[(0, '#c05010'), (1, '#ffcf55')], rough=0.3),  # 3 core
        GOLD,  # 4
        dict(base=[(0, '#8a0d1a'), (1, '#b8161f')], glow=[(0, '#050000'), (1, '#0a0101')], rough=0.55),  # 5 bodice
        fire('#8f0d18', '#bd161d', '#ee3a1e', '#ff9030', '#ffdc7a', g=0.6, rough=0.42),  # 6 petals
        dict(base=[(0, '#fff0de'), (1, '#ffcfa6')], glow=[(0, '#080402'), (1, '#3a1406')], rough=0.6),  # 7 white
        FLAMEROW,
    ]  # 8 flame
    B = Body(
        armL=[(0.27, 0, 1.58), (0.55, -0.04, 1.38), (0.74, -0.22, 1.27)],
        armR=[(-0.27, 0, 1.58), (-0.54, -0.03, 1.31), (-0.72, -0.18, 1.10)],
        handL=dict(n=(0, -0.35, -0.9), curl=0.2),
        handR=dict(n=(0, -0.5, -0.6), curl=0.3),
    )
    P = [H.mesh(), B.mesh(0)] + sym([ear(H, 88, -10, 0.19)])
    P.append(H.cap(hairline([(0, 50), (35, 42), (62, 18), (85, 0), (105, -22), (140, -42), (180, -48)]), 0.07, 1, 0.04))
    # 刘海：中分大束加分叉火舌 | centre-parted bangs with branching licks
    for a0, a1, a2, e, w in [(4, 15, 8, 18, 0.17), (13, 32, 25, 11, 0.20), (23, 48, 45, 3, 0.19), (35, 62, 66, -8, 0.17)]:
        P += sym(
            LL(
                H,
                [(a0 * 0.5, 84, 0.05), (a0 + 3, 62, 0.13), (a1, 36, 0.15), (a2 - 3, e + 8, 0.09), (a2 + 5, e - 1, 0.10)],
                w,
                0.085,
                row=1,
                t1=0.92,
                sway=(0, 0.25),
                kids=((0.42, 11, 6, 0.06, 0.5), (0.55, -9, 8, 0.05, 0.4)),
            )
        )
    P += LL(
        H,
        [(-6, 80, 0.08), (-10, 58, 0.18), (-3, 38, 0.19), (5, 24, 0.12), (1, 17, 0.13)],
        0.11,
        0.06,
        row=1,
        t0=0.1,
        sway=(0, 0.3),
        kids=((0.4, 10, 9, 0.05, 0.55),),
    )
    # 侧鬓长束 | long side locks
    P += sym(
        LL(
            H,
            [(56, 62, 0.06), (72, 32, 0.14), (79, -4, 0.15), (70, -34, 0.17), (60, -52, 0.24), (72, -62, 0.42), (66, -70, 0.56)],
            0.17,
            0.10,
            row=1,
            n=44,
            sway=(0, 0.7),
            kids=((0.5, 14, 10, 0.10, 0.5), (0.62, -14, 6, 0.05, 0.42), (0.3, 9, 12, 0.10, 0.4)),
        )
        + LL(
            H,
            [(70, 56, 0.06), (86, 24, 0.14), (94, -14, 0.17), (88, -42, 0.24), (96, -50, 0.42)],
            0.17,
            0.09,
            row=1,
            n=38,
            sway=(0, 0.6),
            kids=((0.4, 12, 14, 0.12, 0.5), (0.6, -12, 4, 0.06, 0.45)),
        )
    )
    # 后发三层火舌 | three tiers of flame at the back
    for ti, (e0, e1, of, w, A) in enumerate(
        [
            (70, -50, 0.30, 0.25, np.linspace(104, 180, 5)),
            (74, -24, 0.30, 0.22, np.linspace(112, 172, 4)),
            (80, 6, 0.28, 0.19, np.linspace(104, 180, 5)),
        ]
    ):
        for i, a in enumerate(A):
            s = 1 if (i + ti) % 2 else -1
            m = (e0 + e1) / 2
            q = LL(
                H,
                [
                    (a - 4 * s, e0, 0.06 + 0.03 * ti),
                    (a + 5 * s, m + 12, 0.13 + 0.04 * ti),
                    (a - 3 * s, e1 + 22, 0.16 + 0.04 * ti),
                    (a + 4 * s, e1 + 6, 0.20 + 0.04 * ti),
                    (a - 5 * s, e1 + 3, of + 0.06 * ti),
                ],
                w,
                0.10,
                row=1,
                t0=0.0 + 0.06 * ti,
                n=36,
                sway=(0, 0.5),
                kids=((0.45, 10 * s, 10, 0.08, 0.5), (0.6, -10 * s, 8, 0.10, 0.42)),
            )
            P += sym(q) if a < 179 else q
    # 双花髻 | twin blossoms
    c = H.surf(np.array(46), np.array(56), 0.06)
    ax = norm(norm(c - HEAD) + np.array([0.12, -0.55, 0.10]))
    fl = []
    M = frame(ax)
    for i in range(7):
        an = i / 7 * 2 * PI
        q = lambda r, z, o: c + M @ np.array([r * np.cos(an + o), r * np.sin(an + o), z])
        fl.append(
            lock(
                [q(0.10, -0.10, 0), q(0.23, 0.0, 0.25), q(0.20, 0.14, 0.6), q(0.06, 0.24, 1.0)],
                0.11,
                0.06,
                row=1,
                t0=0.0,
                t1=0.45,
                center=c,
                sway=(0, 0.05),
            )
        )
    fl += datura_flower(c + ax * 0.10, ax, 0.48, 0.34, 2, 3, ph=0.3)
    out = norm(np.array([0.62, 0.30, 0.8]))
    for i, (o, h, w) in enumerate(
        [
            ((0.16, 0.12, 0.02), 0.74, 0.15),
            ((0.00, 0.18, 0.08), 0.56, 0.12),
            ((0.27, 0.12, -0.12), 0.48, 0.11),
            ((0.10, 0.22, -0.06), 0.36, 0.09),
        ]
    ):
        p = c + np.array(o)
        s = -1 if i % 2 else 1
        fl.append(
            lock(
                [
                    p,
                    p + out * h * 0.35 + np.array([0.10 * s, 0, 0]),
                    p + out * h * 0.7 + np.array([-0.06 * s, 0, 0.05]),
                    p + out * h + np.array([0.10 * s, 0, 0.14]),
                ],
                w,
                w * 0.6,
                up=(-0.3, -1, 0.1),
                row=1,
                t0=0.25,
                sway=(0.1, 1),
            )
        )
    P += sym(fl)
    # 头顶小火苗 | flame tuft on the crown
    for i, (x, h, w, ln) in enumerate([(0.0, 0.52, 0.13, 0.10), (-0.12, 0.36, 0.10, -0.14), (0.13, 0.30, 0.09, 0.16)]):
        P.append(wisp(np.array([x, 0.04, HEAD[2] + 0.96]), h, w, (ln, 0.05), 1, seed=i + 3, t0=0.2, sway=(0, 1)))
    # 衣：立领小旗袍 + 花瓣裙 | stand-collar bodice with a petal skirt
    P.append(B.shell(0.030, 0.98, 1.72, 'bodice', 5))
    P.append(
        revolve(
            lambda v, th: (0.238 - 0.030 * v, 1.67 + 0.11 * v), 10, 96, 'collar', 7, 'cloth', 0.02, center=(0, 0.01), sq=0.95, sway=(0, 0)
        )
    )
    P += [
        ring(1.67, 0.244, 0.017, 0.95, (0, 0.01), row=4),
        ring(1.782, 0.212, 0.013, 0.95, (0, 0.01), row=4),
        ring(1.035, 0.478, 0.032, 0.96, (0, -0.02), row=4),
    ]
    P.append(
        revolve(
            lambda v, th: (0.46 + 0.27 * v**0.9 + 0.018 * v * np.sin(th * 14), 1.04 - 0.40 * v),
            24,
            180,
            'under',
            7,
            'cloth',
            0.014,
            sq=0.95,
            center=(0, -0.01),
        )
    )
    for lay, (n, r1, z1, w, o) in enumerate([(9, 0.86, 0.54, 0.225, 0.5), (9, 0.77, 0.68, 0.21, 0)]):
        for i in range(n):
            a = (i + o) / n * 2 * PI
            d = np.array([np.sin(a), -np.cos(a) * 0.95, 0])
            q = lambda r, z: d * r + (0, -0.01, z)
            P.append(
                petal(
                    [q(0.43, 1.06), q(0.59, 0.94), q(r1 * 0.93, (z1 + 0.93) / 2 - 0.04), q(r1 + 0.07, z1 + 0.02)],
                    w,
                    -0.22,
                    0.012,
                    row=6,
                    up=d * 0.6 + (0, 0, 1),
                    tip=1.7,
                    base=0.55,
                    t=(0.0, 1),
                    sway=(0, 0.5),
                )
            )
    # 斜襟与盘扣 | diagonal placket and frog button
    P.append(tube([B_front(B, 0.0, 1.68), B_front(B, 0.10, 1.60), B_front(B, 0.21, 1.48), B_front(B, 0.29, 1.32)], 0.013, 40, 8, row=4))
    b = B_front(B, 0.10, 1.60) + np.array([0, -0.012, 0])
    P += datura_flower(b, (0, -1, 0.15), 0.085, 0.045, 3, 3, mat='gold', sway=0)
    for x0, z0, s_, r_ in ((-0.17, 1.24, 1, 0.085), (0.13, 1.20, -1, 0.065), (-0.02, 1.40, -1, 0.055)):
        u = np.linspace(0, 1, 30)
        an = s_ * u * 2.6 * PI + 0.4
        q = [B_front(B, x0 + np.cos(a_) * r_ * (1 - 0.8 * k), z0 + np.sin(a_) * r_ * (1 - 0.8 * k), 0.036) for a_, k in zip(an, u)]
        P.append(tube(q, np.linspace(0.010, 0.005, 60), 60, 6, row=4))
        P += [ball(q[-1], 0.014, 8, 10, row=4)]
    # 灯笼短袖 | short bell sleeves
    for s, arm in ((1, B.armL), (-1, B.armR)):
        a = np.array(arm)
        m = a[0] * 0.30 + a[1] * 0.70
        e = a[1] * 0.55 + a[2] * 0.45
        P.append(
            open_tube([a[0] + (-0.05 * s, 0, 0.02), m, e], [0.175, 0.20, 0.22, 0.26], row=6, t=(0, 0.95), wav=0.07, wn=5, sway=(0, 0.15))
        )
        d = norm(a[2] - a[1])
        P.append(bangle(a[2] - d * 0.02, d, 0.110, 0.017, row=4))
    for leg in (B.legL, B.legR):
        P.append(bangle(np.array(leg[2]) + (0, 0.0, 0.07), (0, -0.1, 1), 0.165, 0.018, row=4))
    P += fire_ring(11, 0.56, 8, 2, (0.16, 0.36))
    P += embers(16, 5, (-1.5, -0.8, 0.3), (1.5, 0.8, 4.2), 3)
    e = Eye(
        a=192,
        hu=218,
        hl=142,
        yi=28,
        yo=-14,
        x=405,
        y=118,
        iris=('#0a0304', '#241010', '#a83214', '#ffb84e'),
        ring='#070203',
        pupil='datura',
        pupc='#050102',
        lashw=36,
        tilt=-2,
    )
    F = dict(
        eye=e,
        skin=('#ffdcc6', '#ffb088'),
        blush='#ff5038',
        blushpos=(585, 320),
        brow=dict(y=-190, len=170, arch=24, w=20, color='#7d1414', ang=-2, x=400),
        mouth=dict(kind='open', y=408, w=70, h=64),
        marks=f'<path d="{datura(56, C0, C0-300)}" fill="#e8301f"/><circle cx="{C0}" cy="{C0-300}" r="12" fill="#ffd070"/>',
    )
    return dict(key='02_mantuoluo', zh='曼陀罗', en='Datura', parts=P, rows=rows, face=F)


def B_front(B, x, z, off=0.034):
    """身体正面在 (x,z) 处的点 | front surface point of the torso."""
    y = np.linspace(-0.7, 0.1, 400)
    p = np.stack([np.full(400, x), y, np.full(400, z)], 1)
    s = B.torso(p) - off
    i = np.argmax(s < 0)
    return np.array([x, y[i], z])


def beads(P, n, r, **kw):
    return [ball(p, r, 8, 12, **kw) for p in spline(P, n)]


def limb_cracks(fn, p0, d0, L, r=0.008, seed=0, row=0, branch=2, wob=0.55):
    """沿表面游走的发光裂纹 | glowing cracks that walk along an SDF surface."""
    R = np.random.RandomState(seed)
    out = []

    def grad(p):
        e = 4e-3
        Q = np.array([p + e * v for v in np.vstack([np.eye(3), -np.eye(3)])])
        f = fn(Q)
        return norm(f[:3] - f[3:])

    def walk(p, d, L, r, depth):
        pts = []
        st = 0.026
        m = max(4, int(L / st))
        for i in range(m):
            for _ in range(3):
                p = p - grad(p) * fn(p[None])[0]
            g = grad(p)
            pts.append(p + g * 0.002)
            d = norm(d - g * (d @ g))
            d = norm(d + np.cross(g, d) * R.uniform(-1, 1) * wob * (1.6 if i % 3 == 0 else 0.4))
            p = p + d * st
            if depth and i in (m // 3, 2 * m // 3):
                walk(p.copy(), norm(d + np.cross(g, d) * R.choice([-1, 1]) * 1.1), L * 0.42, r * 0.7, depth - 1)
        k = len(pts) * 2
        out.append(
            tube(
                pts,
                np.interp(np.linspace(0, 1, k), [0, 0.15, 0.7, 1], [r * 0.6, r, r * 0.7, r * 0.15]),
                k,
                6,
                mat='glowsolid',
                row=row,
                t=np.repeat(np.linspace(1, 0.2, k), 6),
                name='crack',
            )
        )

    walk(np.asarray(p0, float), norm(d0), L, r, branch and 1)
    return out


def feather(P, w, row, up, eye=None, t=(0, 1), cup=0.12, sway=(0, 0.5), rach=None, tip=2.0, base=0.3, n=20, thick=0.010):
    """羽毛：羽片 + 羽轴，可选“火孔雀”眼斑 | feather blade with rachis and an optional eye spot."""
    out = [petal(P, w, cup, thick, n, 9, row=row, up=up, tip=tip, base=base, t=t, sway=sway, name='feather')]
    if rach is not None:
        C = spline(P, 16)[:14]
        u = norm(np.asarray(up, float))
        out.append(
            tube(
                C + u * thick * 0.9,
                np.linspace(0.010, 0.003, 14),
                14,
                6,
                mat='gold',
                row=rach,
                t=0.6,
                sway=np.repeat(np.linspace(*sway, 14), 6),
            )
        )
    if eye is not None:
        C = spline(P, 40)
        T = norm(C[31] - C[28])
        u = np.asarray(up, float)
        u = norm(u - T * (u @ T))
        x = np.cross(T, u)
        M = np.stack([x, T, u], 1)
        for sc, r, dz in ((0.62, eye[0], 0.010), (0.36, eye[1], 0.016)):
            out.append(
                ball((0, 0, 0), (w * sc * 0.75, w * sc, 0.008), 8, 20, mat='cloth', row=r, t=0.6, sway=sway[1] * 0.7).move(
                    M, C[30] + u * dz + u * cup * w * 0.1
                )
            )
    return out


SKIN = lambda a, b, c, e='#c03c0c', r=0.40: dict(base=[(0, a), (0.45, b), (1, c)], glow=[(0, '#3a1c10'), (0.5, '#4a180a'), (1, e)], rough=r)


def d01():
    """烛芯：刚破壳的一点烛火（508–511 章）| Candlewick, the newborn candle flame."""
    H = Head(cheek=0.115, chin=0.02, width=1.08, taper=0.08, height=0.92)
    rows = [
        SKIN('#ffe6d2', '#ffc79c', '#ff8f45', '#b0480e'),
        fire('#ffc868', '#ffb84c', '#ff9c2e', '#ff7c18', '#ff5c0e', g=0.38, pos=[0, 0.3, 0.6, 0.85, 1], rough=0.20),  # 1 wax
        fire('#ff8a1e', '#ff7212', '#ff9a26', '#ffc648', '#ffe88c', g=0.85, pos=[0, 0.2, 0.5, 0.8, 1], rough=0.35),  # 2 outer flame
        dict(base=[(0, '#fff0b0'), (1, '#fff6d0')], glow=[(0, '#ffb840'), (1, '#ffe890')], rough=0.5),  # 3 core
        GOLD,
        dict(
            base=[(0, '#3a0f0c'), (0.5, '#5e1c12'), (1, '#8a3218')], glow=[(0, '#0c0201'), (0.7, '#200602'), (1, '#8a2a08')], rough=0.36
        ),  # 5 shell
        dict(base=[(0, '#ffc27a'), (1, '#ffe0a8')], glow=[(0, '#c04a10'), (1, '#6a2a08')], rough=0.5),  # 6 shell inside
        fire('#e8772a', '#f08a34', '#ffb45a', g=0.14, rough=0.42),
        FLAMEROW,
        dict(base=[(0, '#ff9a30'), (1, '#ffe080')], glow=[(0, '#ff7a18'), (1, '#ffd060')], rough=0.4),
    ]
    hl, hr = (0.150, -0.60, 1.545), (-0.150, -0.60, 1.545)
    B = Body(
        armL=[(0.27, -0.03, 1.56), (0.50, -0.30, 1.34), (0.235, -0.56, 1.46)],
        armR=[(-0.27, -0.03, 1.56), (-0.50, -0.30, 1.34), (-0.235, -0.56, 1.46)],
        handL=dict(n=(-0.6, 0.1, 0.8), d=(-0.75, -0.25, 0.55), curl=0.55),
        handR=dict(n=(0.6, 0.1, 0.8), d=(0.75, -0.25, 0.55), curl=0.55),
        belly=1.06,
    )
    P = [H.mesh(), B.mesh(0)] + sym([ear(H, 90, -12, 0.20)])
    # 蜡泪发帽：发际线由一滴滴蜡泪组成 | wax cap whose hairline is made of drips
    R = np.random.RandomState(4)
    dr = [
        (0, 17, 11, 0.9),
        (-19, 27, 9, 1),
        (20, 24, 10, 1),
        (-38, 11, 10, 1),
        (40, 14, 9.5, 1),
        (-60, 20, 9, 1),
        (59, 5, 11, 1.1),
        (-80, -8, 10.5, 1.1),
        (80, 14, 8, 1),
        (100, -22, 11, 1),
        (-100, 2, 9, 1),
        (120, -6, 10, 1),
        (-120, -28, 12, 1),
        (142, -34, 11, 1),
        (-143, -12, 9, 1),
        (163, -16, 9, 1),
        (-165, -36, 12, 1),
        (183, -30, 10, 1),
    ]

    def line(az):
        base = np.interp(np.abs(az), [0, 50, 90, 130, 180], [50, 40, 22, 8, 2])
        y = base.astype(float).copy()
        for a, e, w, _ in dr:
            d = np.abs((az - a + 180) % 360 - 180) / w
            lobe = np.where(d < 1, e + (1 - np.sqrt(np.clip(1 - d**2, 0, 1))) * w * 1.2, 90)
            neck = base - (base - e) * np.exp(-((d / 0.9) ** 4))
            y = np.minimum(y, np.where(d < 1, np.maximum(lobe, neck - 40), y))
            y = np.minimum(y, base - (base - e) * 0.55 * np.exp(-((d / 0.95) ** 2)))
        return y

    cap = H.cap(line, 0.085, 1, 0.1, 260, 520)
    q = cap.V - HEAD
    cap.t = np.clip(0.05 + 0.95 * sstep(0.35, 1.04, q[:, 2]), 0, 1)
    P.append(cap)
    # 头顶大烛火 | the single candle flame
    top = HEAD + np.array([0, 0.02, 0.98])
    CANDLE = [(0, 0.42), (0.14, 0.86), (0.30, 1.0), (0.5, 0.80), (0.72, 0.43), (0.9, 0.14), (1, 0)]
    P.append(
        lock(
            [top + (0, 0, -0.10), top + (-0.05, 0, 0.28), top + (0.07, 0, 0.72), top + (-0.03, 0.0, 1.08), top + (0.10, 0, 1.36)],
            0.36,
            0.33,
            n=44,
            k=20,
            up=(0, -1, 0),
            row=2,
            ridge=0.0,
            profile=CANDLE,
            sway=(0, 1),
        )
    )
    for i, (a, r, h, w) in enumerate([(48, 0.20, 0.62, 0.155), (132, 0.21, 0.54, 0.15), (222, 0.20, 0.66, 0.155), (312, 0.21, 0.56, 0.15)]):
        an = np.radians(a)
        d = np.array([np.sin(an), -np.cos(an), 0])
        s = np.array([np.cos(an), np.sin(an), 0])
        p = top + d * r
        P.append(
            lock(
                [
                    p + (0, 0, -0.16),
                    p + d * 0.15 + s * 0.05 + (0, 0, h * 0.26),
                    p + d * 0.13 - s * 0.05 + (0, 0, h * 0.60),
                    p + d * 0.27 + s * 0.07 + (0, 0, h),
                ],
                w,
                w * 0.55,
                n=32,
                up=d,
                row=2,
                ridge=0.35,
                profile=CANDLE,
                sway=(0, 1),
            )
        )
    P.append(
        lock(
            [top + (0, -0.30, -0.04), top + (0.02, -0.37, 0.20), top + (-0.02, -0.36, 0.42), top + (0.02, -0.33, 0.62)],
            0.13,
            0.07,
            up=(0, -1, 0),
            row=3,
            ridge=0,
            profile=CANDLE,
            mat='glowsolid',
            sway=(0, 0.8),
        )
    )
    for a, h in ((-26, 0.22), (32, 0.18), (-58, 0.16), (70, 0.20)):
        p = H.surf(np.array(a), np.array(68 - abs(a) * 0.1), 0.05)
        P.append(wisp(p, h, h * 0.34, (a * 0.0012, 0), 2, seed=int(a) % 9, sway=(0, 1)))
    # 火劫果实碎壳当裤裙 | broken fruit shell worn as bloomers
    jag = lambda th: 0.10 * np.abs(((th * 11 / (2 * PI)) % 1) - 0.5) * 2 + 0.05 * np.sin(th * 4 + 1) + 0.03 * np.sin(th * 7)

    def sh(v, th):
        top_ = 1.17 + jag(th)
        z = 0.56 + (top_ - 0.56) * v
        u = np.clip((z - 0.56) / 0.74, 0, 1)
        return 0.30 + 0.305 * np.sin(np.clip(u * 1.25 + 0.02, 0, 1) * PI / 2) - 0.05 * sstep(0.75, 1.1, u), z

    P.append(revolve(sh, 40, 264, 'shell', 5, 'cloth', 0.030, t=(0, 1), sq=0.94, center=(0, -0.02), sway=(0, 0)))
    P.append(
        revolve(
            lambda v, th: (np.where(v < 0.5, 0.30 + 0.0 * v, 0.30), 0.56 - 0.02 * v),
            4,
            60,
            'rim',
            6,
            'cloth',
            0.02,
            sq=0.94,
            center=(0, -0.02),
            sway=(0, 0),
        )
    )

    def shs(p):
        a = np.arctan2(p[..., 0], -(p[..., 1] + 0.02) / 0.94)
        r = np.hypot(p[..., 0], (p[..., 1] + 0.02) / 0.94)
        u = np.clip((p[..., 2] - 0.56) / 0.74, 0, 1)
        return r - (0.30 + 0.305 * np.sin(np.clip(u * 1.25 + 0.02, 0, 1) * PI / 2) - 0.05 * sstep(0.75, 1.1, u)) - 0.030

    for i, (a, z, up_) in enumerate(
        [
            (-25, 1.14, -1),
            (35, 1.16, -1),
            (85, 1.12, -1),
            (140, 1.15, -1),
            (200, 1.12, -1),
            (255, 1.16, -1),
            (300, 1.12, -1),
            (5, 0.66, 1),
            (60, 0.64, 1),
            (180, 0.66, 1),
            (235, 0.64, 1),
            (310, 0.66, 1),
        ]
    ):
        an = np.radians(a)
        P += limb_cracks(shs, (np.sin(an) * 0.6, -np.cos(an) * 0.57, z), (np.cos(an) * 0.3, np.sin(an) * 0.3, up_), 0.34, 0.009, i, 9)
    # 蜡质连体衣与围兜 | wax romper and scalloped bib
    P.append(B.shell(0.026, 0.60, 1.70, 'romper', 7, tfn=lambda V: np.full(len(V), 0.15)))
    for s, arm in ((1, B.armL), (-1, B.armR)):
        a = np.array(arm)
        P.append(
            open_tube(
                [a[0] + (-0.06 * s, 0, 0.02), a[0] * 0.45 + a[1] * 0.55, a[1] * 0.82 + a[2] * 0.18],
                [0.185, 0.20, 0.205, 0.195],
                row=7,
                thick=0.02,
                t=(0.15, 0.3),
                sway=(0, 0),
            )
        )
        d = norm(a[2] - a[1])
        q = a[1] * 0.82 + a[2] * 0.18
        P.append(bangle(q, norm(a[1] - a[0]) * 0.5 + d * 0.5, 0.188, 0.026, mat='cloth', row=1, t=0.3))

    def bib(v, th):
        return 0.20 + (0.27 + 0.035 * np.cos(th * 9)) * v**0.8, 1.69 - (0.17 + 0.075 * np.cos(th * 9) + 0.03 * np.cos(th * 4 + 1)) * v**1.6

    P.append(revolve(bib, 26, 270, 'bib', 1, 'cloth', 0.036, sq=0.92, center=(0, 0.0), t=(0.45, 0.02), sway=(0, 0)))
    P.append(ring(1.685, 0.222, 0.034, 0.94, (0, 0.01), mat='cloth', row=1, t=0.4))
    # 手里啃着的果壳碎片 | shard she nibbles
    s = Part(
        'shard',
        *(lambda q: (q.V, q.F))(petal([(0, 0, -0.13), (0.01, -0.05, 0.0), (0, -0.02, 0.15)], 0.15, 0.5, 0.022, 10, 7, tip=2.5, base=0.7)),
        'cloth',
        5,
        0.75,
    )
    s.move(rot((0, 1, 0), 14), (0, -0.70, 1.60))
    P.append(s)
    P += fire_ring(8, 0.50, 8, 7, (0.16, 0.30))
    P += embers(12, 8, (-1.2, -0.8, 0.4), (1.2, 0.7, 4.6), 9)
    e = Eye(
        a=182,
        hu=196,
        hl=150,
        yi=4,
        yo=30,
        x=412,
        y=150,
        tilt=5,
        lid=0.12,
        iris=('#3a1206', '#8a3a10', '#f08a24', '#ffe08a'),
        ring='#2e0e06',
        pupil='drop',
        pupc='#2a0a04',
        lash='#4a1c10',
        lash2='#b8551f',
        lashw=28,
        flicks=1,
        white='#fffaf0',
        shade='#e6b795',
        crease='#c9753c',
    )
    F = dict(
        eye=e,
        skin=('#ffe6d2', '#ffc49c'),
        blush='#ff7a4a',
        blushpos=(600, 350),
        blusha=0.62,
        brow=dict(y=-135, len=78, arch=10, w=34, color='#c0662c', shape='oval', x=385, ang=12),
        mouth=dict(kind='o', y=425, w=66),
        closed='sleepy',
    )
    return dict(key='01_zhuxin', zh='烛芯', en='Candlewick', parts=P, rows=rows, face=F)


def d03():
    """飞天：敦煌灼原的小天女（456–510、692、941 章）| Apsara, the Dunhuang sky-dancer."""
    H = Head(cheek=0.06, chin=0.045, width=1.0, taper=0.16, height=0.95)
    rows = [
        SKIN('#ffe2cc', '#ffbc90', '#ff7238'),
        fire('#24060a', '#4a0a10', '#96161a', '#e8461e', '#ffab3a', g=0.60, pos=[0, 0.3, 0.62, 0.84, 1], rough=0.24),  # 1 hair
        fire('#1c7f86', '#23a39b', '#66cdb0', '#ffd27a', '#ff7a2a', g=0.40, pos=[0, 0.35, 0.62, 0.82, 1], rough=0.40),  # 2 披帛 | scarf
        dict(base=[(0, '#e8301c'), (1, '#ff7a3a')], glow=[(0, '#a01808'), (1, '#ff5a1a')], rough=0.12),  # 3 jewel
        GOLD,
        fire('#b51d18', '#c92a1c', '#e8481f', '#ff8a30', '#ffcf6a', g=0.5, pos=[0, 0.35, 0.65, 0.86, 1], rough=0.48),  # 5 skirt
        dict(base=[(0, '#fff3df'), (1, '#ffe2bd')], glow=[(0, '#080402'), (1, '#1c0c04')], rough=0.55),  # 6 cream
        dict(base=[(0, '#157078'), (1, '#1f9a96')], glow=[(0, '#010606'), (1, '#021010')], rough=0.5),
        FLAMEROW,
    ]
    B = Body(
        armL=[(0.27, 0, 1.58), (0.55, -0.12, 1.36), (0.80, -0.34, 1.42)],
        armR=[(-0.27, 0, 1.58), (-0.58, -0.14, 1.42), (-0.64, -0.42, 1.70)],
        handL=dict(n=(0.1, -0.2, 1), d=(0.8, -0.5, 0.15), curl=0.15),
        handR=dict(n=(0.15, -1, 0.1), d=(-0.10, -0.12, 1), curl=0.32, spread=0.2),
        belly=0.96,
    )
    P = [H.mesh(), B.mesh(0)] + sym([ear(H, 86, -10, 0.19)])
    P.append(H.cap(hairline([(0, 58), (30, 50), (55, 30), (80, 6), (105, -18), (140, -36), (180, -40)]), 0.07, 1, 0.10))
    # 中分贴面 | centre-parted face-framing hair
    for a1, a2, e, w in [(20, 34, 30, 0.20), (36, 56, 12, 0.20), (52, 72, -8, 0.17)]:
        P += sym(
            LL(
                H,
                [(2, 82, 0.05), (a1 * 0.5, 66, 0.12), (a1, 48, 0.13), (a2, e, 0.09), (a2 + 7, e - 10, 0.13)],
                w,
                0.08,
                row=1,
                t0=0.05,
                t1=0.95,
                sway=(0, 0.2),
                kids=((0.55, 9, 7, 0.06, 0.42),),
            )
        )
    P += sym(
        LL(
            H,
            [(62, 52, 0.06), (78, 22, 0.13), (80, -12, 0.13), (71, -40, 0.16), (64, -56, 0.28), (76, -66, 0.44)],
            0.13,
            0.08,
            row=1,
            n=42,
            sway=(0, 0.7),
            kids=((0.55, 14, 8, 0.10, 0.5),),
        )
    )
    for i, a in enumerate(np.linspace(100, 180, 6)):
        q = LL(
            H,
            [(a, 72, 0.06), (a, 32, 0.13), (a, -8, 0.13), (a, -36, 0.15), (a - 6, -48, 0.24)],
            0.24,
            0.09,
            row=1,
            t0=0.02,
            t1=0.9,
            n=34,
            sway=(0, 0.4),
            kids=((0.55, 9, 5, 0.08, 0.4),),
        )
        P += sym(q) if a < 179 else q
    # 飞仙双环髻 | paired flying-immortal loops
    top = HEAD + np.array([0, 0.10, 0.92])
    loop = [
        top + p
        for p in [
            (0.08, 0.06, -0.02),
            (0.20, 0.05, 0.30),
            (0.46, 0.06, 0.62),
            (0.80, 0.08, 0.72),
            (0.96, 0.12, 0.48),
            (0.80, 0.12, 0.22),
            (0.50, 0.10, 0.06),
            (0.24, 0.10, -0.04),
        ]
    ]
    LP = [(0, 0.8), (0.15, 1), (0.5, 0.92), (0.85, 0.9), (1, 0.6)]
    P += sym([lock(loop, 0.115, 0.085, n=60, k=16, up=(0, -1, 0), row=1, t0=0.18, t1=0.62, profile=LP, ridge=0.15, sway=(0, 0.15))])
    lc = spline(loop, 60)
    lt = norm(np.gradient(lc, axis=0))
    for i in (9, 24, 41):
        P += sym([bangle(lc[i], lt[i], 0.112, 0.020, row=4)])
    P += sym([ball(lc[24] + (0, -0.115, 0), 0.038, row=3, mat='cloth')])
    for i in range(6):
        an = i / 6 * 2 * PI
        P.append(
            lock(
                [
                    top + (np.cos(an) * 0.17, np.sin(an) * 0.15, -0.08),
                    top + (np.cos(an + 0.6) * 0.20, np.sin(an + 0.6) * 0.18, 0.08),
                    top + (np.cos(an + 1.4) * 0.10, np.sin(an + 1.4) * 0.09, 0.22),
                ],
                0.12,
                0.07,
                row=1,
                t0=0.1,
                t1=0.5,
                center=top,
                sway=(0, 0),
            )
        )
    P.append(wisp(top + (0, 0, 0.16), 0.40, 0.11, (0.06, 0), 1, seed=5, t0=0.35, sway=(0, 1)))
    # 莲花宝冠 | lotus crown
    cz = HEAD + H.surf(np.array(0), np.array(64), 0.13) - HEAD
    cu = norm(cz - HEAD)
    for i, a in enumerate([-60, -31, 0, 31, 60]):
        q = H.surf(np.array(a * 0.62), np.array(64 - abs(a) * 0.06), 0.135)
        d = norm(q - HEAD)
        h = (0.36, 0.28, 0.22)[abs(a) // 30 if a else 0]
        o = norm(d * 0.45 + (0, -0.15, 1))
        w = h * 0.36
        P.append(
            petal(
                [q - o * 0.02, q + o * h * 0.45 + d * 0.05, q + o * h],
                w,
                0.30,
                0.014,
                row=4,
                mat='gold',
                up=d,
                tip=1.5,
                base=0.6,
                sway=(0, 0),
            )
        )
        P.append(ball(q + o * h * 0.34 + d * 0.055, (0.030, 0.030, 0.042) if a else (0.046, 0.046, 0.066), row=3, mat='cloth'))
    a = np.linspace(-62, 62, 60)
    P.append(tube(np.array([H.surf(np.array(x), np.array(62 - abs(x) * 0.16), 0.135) for x in a]), 0.020, 60, 8, row=4))
    P += sym(
        beads([H.surf(np.array(x), np.array(y), 0.15) for x, y in ((40, 54), (58, 40), (70, 22), (74, 4))], 9, 0.018, row=4)
        + [ball(H.surf(np.array(74), np.array(-1), 0.16), (0.028, 0.028, 0.045), row=3, mat='cloth')]
    )
    # 火焰头光 | flaming halo
    hc = HEAD + np.array([0, 0.56, 0.16])
    a = np.linspace(0, 2 * PI, 140, endpoint=False)
    for r, w in ((1.26, 0.024), (1.13, 0.011)):
        P.append(tube(np.stack([np.sin(a) * r, 0 * a, np.cos(a) * r], 1) + hc, w, closed=True, row=4))
    for i in range(24):
        an = i / 24 * 2 * PI
        d = np.array([np.sin(an), 0, np.cos(an)])
        s = np.array([np.cos(an), 0, -np.sin(an)])
        if d[2] < -0.72:
            continue
        h = (0.34 if i % 2 == 0 else 0.22) * (1 + 0.22 * max(d[2], 0))
        p = hc + d * 1.27
        P += [
            lock(
                [
                    p + s * so * h,
                    p + d * h * k * 0.32 + s * h * (0.07 + so * 1.5),
                    p + d * h * k * 0.66 + s * h * (so * 1.2 - 0.05),
                    p + d * h * k * 1.08 + s * h * (so * 1.9 + 0.10),
                ],
                h * w_,
                h * 0.08,
                up=(0, -1, 0),
                row=5,
                t0=0.22,
                mat='hair',
                profile=TONGUE,
                sway=(0, 0.8),
            )
            for so, k, w_ in ((0, 1, 0.19), (0.20, 0.62, 0.12), (-0.20, 0.66, 0.12))
        ]
    for i in range(12):
        an = (i + 0.5) / 12 * 2 * PI
        P.append(ball(hc + np.array([np.sin(an), 0, np.cos(an)]) * 1.195, 0.024, row=3, mat='cloth'))
    # 上衣与高腰长裙 | top and high-waisted pleated skirt
    P.append(B.shell(0.028, 1.22, 1.70, 'top', 5, tfn=lambda V: np.full(len(V), 0.10)))
    wz = 1.30
    P += [
        tube(
            [B_front(B, x * f, z, 0.036) for x, z in ((0.19, 1.69), (0.10, 1.56), (-0.04, 1.43), (-0.20, 1.32))],
            0.026,
            30,
            8,
            mat='cloth',
            row=6,
            t=0.2,
        )
        for f in (1, -1)
    ]
    P.append(
        revolve(
            lambda v, th: (
                0.405 + 0.33 * v**0.85 + (0.012 + 0.030 * v) * np.cos(th * 20),
                wz - (0.98 + 0.05 * np.cos(th * 5 + 0.6) + 0.03 * np.cos(th * 20)) * v,
            ),
            44,
            400,
            'skirt',
            5,
            'cloth',
            0.013,
            sq=0.95,
            center=(0, -0.02),
            sway=(0, 0.55),
        )
    )
    P.append(
        revolve(
            lambda v, th: (0.425 + 0.17 * v**0.8 + 0.012 * np.cos(th * 16), wz - 0.01 - (0.40 + 0.10 * np.cos(th * 8)) * v),
            26,
            256,
            'over',
            7,
            'cloth',
            0.012,
            sq=0.95,
            center=(0, -0.02),
            sway=(0, 0.4),
        )
    )
    a = np.linspace(0, 2 * PI, 256, endpoint=False)
    rr = 0.425 + 0.17 + 0.012 * np.cos(a * 16) + 0.004
    P.append(
        tube(
            np.stack([np.sin(a) * rr, -np.cos(a) * rr * 0.95 - 0.02, wz - 0.01 - (0.40 + 0.10 * np.cos(a * 8))], 1),
            0.012,
            closed=True,
            row=4,
            sway=0.4,
        )
    )
    P += [ring(wz, 0.425, 0.034, 0.95, (0, -0.02), row=4), ring(wz - 0.065, 0.432, 0.014, 0.95, (0, -0.02), row=4)]
    for x in np.linspace(-0.30, 0.30, 7):
        P.append(
            tube(
                [
                    B_front(B, x, wz - 0.01, 0.055),
                    B_front(B, x * 1.06, wz - 0.16, 0.09),
                    B_front(B, x * 1.10, wz - 0.24 - 0.10 * (1 - abs(x) / 0.3), 0.115),
                ],
                0.007,
                12,
                6,
                row=4,
            )
        )
        P.append(ball(B_front(B, x * 1.10, wz - 0.27 - 0.10 * (1 - abs(x) / 0.3), 0.120), (0.018, 0.018, 0.030), row=3, mat='cloth'))
    # 璎珞 | jewelled collar
    P += [ring(1.665, 0.238, 0.018, 0.95, (0, 0.01), row=4)]
    for d, n, r in ((0.10, 15, 0.017), (0.19, 13, 0.021)):
        q = [B_front(B, x, 1.63 - d * (1 - (x / 0.24) ** 2), 0.045) for x in np.linspace(-0.215, 0.215, 9)]
        P += beads(q, n, r, row=4)
    P.append(ball(B_front(B, 0, 1.40, 0.06), (0.040, 0.032, 0.058), row=3, mat='cloth'))
    P.append(bangle(B_front(B, 0, 1.40, 0.05), (0, -1, 0.1), 0.056, 0.013, row=4))
    for arm in (B.armL, B.armR):
        a = np.array(arm)
        d = norm(a[1] - a[0])
        P += [bangle(a[0] * 0.42 + a[1] * 0.58, d, 0.152, 0.022, row=4)]
        d = norm(a[2] - a[1])
        P += [bangle(a[2] - d * 0.05, d, 0.112, 0.016, row=4), bangle(a[2] - d * 0.10, d, 0.116, 0.010, row=4)]
        P.append(
            open_tube(
                [a[0] * 1.0, a[0] * 0.7 + a[1] * 0.3, a[0] * 0.45 + a[1] * 0.55],
                [0.185, 0.195, 0.19],
                row=5,
                t=(0.1, 0.25),
                thick=0.014,
                sway=(0, 0),
            )
        )
    # 飘举的披帛 | airborne scarf
    A = B.armL[2]
    C_ = B.armR[2]
    rib = [
        (1.02, -0.10, 0.22),
        (1.52, -0.28, 0.62),
        (1.20, -0.40, 1.05),
        (0.82, -0.32, 1.27),
        (0.72, 0.04, 1.50),
        (0.98, 0.50, 2.05),
        (0.62, 0.80, 2.55 - 0.35),
        (0, 0.80, 1.92),
        (-0.62, 0.78, 2.18),
        (-1.02, 0.44, 1.90),
        (-0.80, 0.0, 1.52),
        (-0.74, -0.34, 1.50),
        (-1.10, -0.46, 1.22),
        (-1.50, -0.30, 0.92),
        (-1.18, -0.14, 0.52),
        (-1.46, -0.02, 0.20),
    ]
    up = [
        (0, -1, 0.3),
        (0.6, -0.8, 0.3),
        (0.2, -0.8, 0.6),
        (0.3, -0.3, 1),
        (0.8, -0.1, 0.5),
        (0.5, 0.8, 0.2),
        (0.1, 1, 0.2),
        (0, 1, 0.1),
        (-0.1, 1, 0.2),
        (-0.5, 0.8, 0.2),
        (-0.8, -0.1, 0.5),
        (-0.2, -0.4, 1),
        (-0.2, -0.8, 0.6),
        (-0.6, -0.8, 0.3),
        (0, -1, 0.3),
        (0, -1, 0.2),
    ]
    r = ribbon(rib, 0.125, 0.007, 260, up, row=2, sway=(0.15, 0.55), ripple=0.012, rf=60)
    v = np.tile(np.repeat(np.linspace(0, 1, 260), 7), 2)
    r.t = np.abs(v - 0.5) * 2
    P.append(r)
    P += fire_ring(10, 0.50, 8, 4, (0.14, 0.28), -0.05)
    P += embers(18, 9, (-1.6, -0.9, 0.3), (1.6, 0.8, 4.4), 3)
    e = Eye(
        a=196,
        hu=172,
        hl=112,
        yi=34,
        yo=-30,
        x=398,
        y=92,
        tilt=-7,
        lid=0.10,
        iris=('#1c0708', '#6e200e', '#f09a28', '#c8f5d0'),
        ring='#160506',
        pupil='flame',
        pupc='#140304',
        lash='#24070a',
        lash2='#8a1a18',
        lashw=36,
        flicks=2,
        crease='#c2402c',
    )
    ink = (
        lambda s: f'<path d="M{C0+s*560},{C0+58} C{C0+s*620},{C0+40} {C0+s*660},{C0} {C0+s*690},{C0-46} C{C0+s*650},{C0+50} {C0+s*600},{C0+100} {C0+s*545},{C0+120}Z" fill="#e8301c" opacity=".85" filter="url(#b8)"/>'
    )
    dian = f'<g transform="translate({C0},{C0-330})"><path d="{flame_shape(62, 26, 0, 0)}" fill="#d8241a"/><path d="{flame_shape(44, 15, -44, 10)}" fill="#d8241a" transform="rotate(-26 -44 10)"/><path d="{flame_shape(44, 15, 44, 10)}" fill="#d8241a" transform="rotate(26 44 10)"/><circle cx="0" cy="8" r="11" fill="#ffd070"/><circle cx="0" cy="66" r="9" fill="#d8241a"/></g>'
    F = dict(
        eye=e,
        skin=('#ffe2cc', '#ffb890'),
        blush='#ff5f45',
        hatch=False,
        blusha=0.48,
        brow=dict(y=-150, len=200, arch=30, w=17, color='#4a1010', ang=-6, x=392),
        mouth=dict(kind='gentle', y=405, w=54),
        marks=ink(1) + ink(-1) + dian,
        glowmarks=dian,
        closed='sleepy',
    )
    return dict(key='03_feitian', zh='飞天', en='Apsara', parts=P, rows=rows, face=F)


def d04():
    """火羽：火羽翅膀与火孔雀羽（676、2177 章）| Firebird chick with flame-feather wings."""
    H = Head(cheek=0.08, chin=0.05, width=1.03, taper=0.15, height=0.94)
    rows = [
        SKIN('#ffd9bf', '#ffab7e', '#ff6428'),
        fire('#7a0a0c', '#c81a14', '#f4401a', '#ff8a1e', '#ffe06a', g=0.66, pos=[0, 0.28, 0.56, 0.80, 1], rough=0.36),  # 1 feathers
        dict(base=[(0, '#ffcf4a'), (1, '#ffe68a')], glow=[(0, '#b05a10'), (1, '#e09a20')], rough=0.3),  # 2 eye-spot outer
        dict(base=[(0, '#8a0e2c'), (1, '#b8143a')], glow=[(0, '#200208'), (1, '#300410')], rough=0.25),  # 3 eye-spot inner
        GOLD,
        fire('#ff7a1a', '#ff9a26', '#ffc23e', '#ffe27a', '#fff2b8', g=0.6, rough=0.36),  # 5 yellow down
        dict(base=[(0, '#7c0c14'), (1, '#a81418')], glow=[(0, '#050000'), (1, '#0a0101')], rough=0.6),  # 6 romper
        dict(base=[(0, '#ffe9c4'), (1, '#ffd58e')], glow=[(0, '#140a02'), (1, '#3a1c06')], rough=0.6),
        FLAMEROW,
    ]
    B = Body(
        armL=[(0.27, 0, 1.58), (0.60, -0.06, 1.50), (0.88, -0.16, 1.62)],
        armR=[(-0.27, 0, 1.58), (-0.60, -0.06, 1.50), (-0.88, -0.16, 1.62)],
        handL=dict(n=(0, -0.9, 0.3), d=(0.8, -0.15, 0.55), curl=0.12, spread=0.34),
        handR=dict(n=(0, -0.9, 0.3), d=(-0.8, -0.15, 0.55), curl=0.12, spread=0.34),
    )
    P = [H.mesh(), B.mesh(0)]
    P.append(H.cap(hairline([(0, 52), (35, 44), (62, 22), (85, 0), (105, -24), (140, -44), (180, -50)]), 0.06, 1, 0.04))

    def F_(pts, w, t=(0, 1), row=1, **k):
        C = np.array([H.surf(np.array(a), np.array(e), o) for a, e, o in pts])
        C2 = spline(C, 20)
        return feather(C, w, row, C2 - HEAD, t=t, sway=(0, 0.5), **k)

    # 羽毛发：由下往上叠五层 | five overlapping rows of feather hair
    for ti, (e0, e1, n, w, of, lo) in enumerate(
        [
            (-12, -58, 15, 0.20, 0.26, 74),
            (14, -34, 15, 0.20, 0.28, 70),
            (34, -10, 13, 0.20, 0.27, 66),
            (54, 16, 11, 0.19, 0.24, 60),
            (74, 42, 9, 0.18, 0.19, 64),
        ]
    ):
        for i in range(n):
            a = lo + (360 - 2 * lo) * (i + (0.5 if ti % 2 else 0.0)) / (n - (0 if ti % 2 else 1))
            a = (a + 180) % 360 - 180
            if ti % 2 and i == n - 1:
                continue
            sd = np.sign(a) if abs(abs(a) - 180) > 4 else 0
            P += F_(
                [
                    (a, e0, 0.05 + ti * 0.02),
                    (a + sd * 1, (e0 * 0.6 + e1 * 0.4), 0.11 + ti * 0.02),
                    (a + sd * 2, e0 * 0.25 + e1 * 0.75, 0.13 + ti * 0.02),
                    (a - sd * 3, e1, of),
                ],
                w,
                t=(0.10 + 0.04 * (4 - ti), 1 - 0.05 * (ti % 2)),
                cup=0.30,
                tip=1.8,
                base=0.45,
            )
    # 额前短羽 | feathered fringe
    for a0, a1, a2, e, w in [
        (3, 10, 4, 19, 0.115),
        (12, 22, 20, 14, 0.13),
        (22, 37, 38, 7, 0.14),
        (34, 53, 57, -4, 0.145),
        (46, 68, 73, -20, 0.15),
    ]:
        P += sym(
            F_(
                [(a0, 80, 0.06), (a1 * 0.8, 58, 0.13), (a1, 36, 0.15), (a2, e + 6, 0.10), (a2 + 4, e - 2, 0.13)],
                w,
                cup=0.28,
                tip=1.7,
                base=0.4,
            )
        )
    for a0, a1, e in [(-7, -13, 27), (6, 14, 30)]:
        P += F_([(a0, 78, 0.10), (a1 * 0.7, 58, 0.19), (a1, 42, 0.19), (a1 * 0.6, e, 0.15)], 0.10, t=(0.15, 1), cup=0.3)
    # 冠羽 | crest plumes
    top = HEAD + np.array([0, 0.02, 0.94])
    for i, (x, h, bk, w) in enumerate(
        [(0, 1.02, 0.52, 0.125), (0.15, 0.84, 0.50, 0.11), (-0.15, 0.84, 0.50, 0.11), (0.27, 0.62, 0.44, 0.10), (-0.27, 0.62, 0.44, 0.10)]
    ):
        p = top + (x * 0.5, 0.0, -0.04)
        P += (
            feather(
                [
                    p,
                    p + (x * 0.5, -0.10, h * 0.38),
                    p + (x * 1.1, 0.02, h * 0.78),
                    p + (x * 1.9, bk * 0.55, h),
                    p + (x * 2.5, bk, h * 0.84),
                ],
                w,
                1,
                np.array([(x * 0.3, -1, 0.3)] * 5 + [(0, -0.6, 0.9)] * 5 + [(0, 0.0, 1)] * 10),
                eye=(2, 3),
                t=(0.05, 1),
                rach=4,
                tip=2.6,
                base=0.22,
                n=24,
                sway=(0, 0.9),
            )
            if False
            else feather(
                [
                    p,
                    p + (x * 0.5, -0.10, h * 0.38),
                    p + (x * 1.1, 0.02, h * 0.78),
                    p + (x * 1.9, bk * 0.55, h),
                    p + (x * 2.5, bk, h * 0.84),
                ],
                w,
                1,
                (x * 0.4, -1, 0.55),
                eye=(2, 3),
                t=(0.05, 1),
                rach=4,
                tip=3.0,
                base=0.22,
                n=24,
                sway=(0, 0.9),
            )
        )
    # 耳羽 | ear tufts
    for k, (de, l) in enumerate([(8, 0.44), (-8, 0.36), (24, 0.34)]):
        c = H.surf(np.array(80), np.array(de), 0.08)
        o = norm(c - HEAD)
        P += sym(
            feather(
                [c, c + o * l * 0.4 + (0, 0.06, l * 0.22), c + o * l * 0.8 + (0, 0.16, l * 0.55), c + o * l + (0, 0.24, l * 0.95)],
                0.10,
                5,
                (0, -1, 0.2),
                t=(0, 0.8),
                cup=0.2,
                sway=(0, 0.7),
            )
        )
    # 背后火翼 | flame wings
    arm = np.array([(0.16, 0.34, 1.50), (0.46, 0.52, 1.74), (0.86, 0.60, 2.02), (1.16, 0.56, 2.10)])
    C = spline(arm, 41)
    W = []

    def blade(f, ang, l, w, y, row, t, cv=0.18, eye=None, rach=4):
        p = C[int(f * 40)] + (0, y, 0)
        a = np.radians(ang)
        d = np.array([np.cos(a), 0.10, np.sin(a)])
        q = np.array([np.sin(a), 0, -np.cos(a)])
        return feather(
            [p, p + d * l * 0.35 + q * cv * l * 0.22, p + d * l * 0.72 + q * cv * l * 0.30, p + d * l - q * cv * l * 0.15],
            w,
            row,
            (0, -1, 0),
            t=t,
            cup=0.10,
            eye=eye,
            rach=rach,
            sway=(0.1, 0.9),
            tip=2.4,
            base=0.34,
        )

    for i, (f, ang, l) in enumerate(
        [
            (1, 62, 0.78),
            (0.98, 46, 0.92),
            (0.95, 30, 1.0),
            (0.90, 14, 1.0),
            (0.83, -1, 0.95),
            (0.75, -15, 0.87),
            (0.66, -28, 0.78),
            (0.56, -40, 0.68),
            (0.46, -51, 0.58),
            (0.35, -61, 0.50),
        ]
    ):
        W += blade(f, ang, l, 0.125, 0.02 + i * 0.010, 1, (0.18, 1), eye=(2, 3) if i in (1, 3, 5) else None)
    for i, (f, ang, l) in enumerate(
        [(0.97, 50, 0.56), (0.90, 32, 0.60), (0.80, 14, 0.58), (0.68, -4, 0.54), (0.56, -20, 0.48), (0.44, -34, 0.42), (0.32, -46, 0.36)]
    ):
        W += blade(f, ang, l, 0.11, -0.03 + i * 0.004, 1, (0.0, 0.72), rach=None)
    for i, (f, ang, l) in enumerate(
        [(0.98, 58, 0.30), (0.88, 38, 0.33), (0.76, 20, 0.33), (0.62, 2, 0.31), (0.48, -14, 0.29), (0.34, -30, 0.26), (0.20, -44, 0.24)]
    ):
        W += blade(f, ang, l, 0.095, -0.06 + i * 0.003, 5, (0.0, 0.6), rach=None)
    W.append(tube(C, np.interp(np.linspace(0, 1, 41), [0, 0.5, 1], [0.085, 0.070, 0.04]), 41, 12, mat='hair', row=1, t=0.2))
    P += sym(W)
    # 尾羽 | tail plumes
    for i, (x, l) in enumerate([(0, 1.0), (0.34, 0.86), (-0.34, 0.86)]):
        p = np.array([x * 0.3, 0.40, 0.98])
        P += feather(
            [
                p,
                p + (x * 0.5, 0.34, 0.06),
                p + (x * 1.2, 0.72, -0.16),
                p + (x * 1.9, 0.98, -0.52 + abs(x) * 0.2),
                p + (x * 2.3, 1.06, -0.50 + 0.26),
            ],
            0.15,
            1,
            (0, 0.55, 1),
            eye=(2, 3),
            t=(0.05, 1),
            rach=4,
            tip=3.0,
            base=0.25,
            n=26,
            sway=(0, 0.7),
        )
    # 衣服：绒羽领 + 羽裙 | down ruff and feather skirt
    P.append(B.shell(0.030, 0.62, 1.70, 'romper', 6))
    P += [
        ring(1.06, 0.476, 0.030, 0.96, (0, -0.02), row=4),
        ball(B_front(B, 0, 1.06, 0.06), (0.062, 0.03, 0.062), row=2, mat='cloth', t=0.5),
        ball(B_front(B, 0, 1.06, 0.085), (0.036, 0.02, 0.036), row=3, mat='cloth'),
    ]
    for lay, (n, l, r0, z0, dz) in enumerate([(16, 0.32, 0.20, 1.66, -0.20), (14, 0.25, 0.19, 1.70, -0.10)]):
        for i in range(n):
            a = (i + lay * 0.5) / n * 2 * PI
            d = np.array([np.sin(a), -np.cos(a) * 0.95, 0])
            p = d * r0 + (0, 0, z0)
            P += feather(
                [p, p + d * l * 0.5 + (0, 0, dz * 0.2), p + d * l + (0, 0, dz)],
                0.088,
                5 if lay else 1,
                d * 0.3 + (0, 0, 1),
                t=(0.1, 0.95) if lay else (0.2, 0.9),
                cup=-0.25,
                sway=(0, 0.2),
                tip=1.8,
                base=0.5,
            )
    for lay, (n, r1, z1, w, t) in enumerate(
        [(12, 0.80, 0.50, 0.17, (0.25, 1)), (12, 0.76, 0.66, 0.16, (0.10, 0.85)), (12, 0.66, 0.84, 0.145, (0.0, 0.65))]
    ):
        for i in range(n):
            a = (i + (lay % 2) * 0.5) / n * 2 * PI
            d = np.array([np.sin(a), -np.cos(a) * 0.95, 0])
            q = lambda r, z: d * r + (0, -0.01, z)
            P += feather(
                [q(0.44, 1.07), q(0.58, 0.97), q(r1 * 0.95, z1 + 0.12), q(r1 + 0.03, z1)],
                w,
                1,
                d * 0.7 + (0, 0, 1),
                t=t,
                cup=-0.24,
                sway=(0, 0.5),
                tip=1.9,
                base=0.5,
            )
    for arm_ in (B.armL, B.armR):
        a = np.array(arm_)
        d = norm(a[2] - a[1])
        P.append(bangle(a[2] - d * 0.03, d, 0.112, 0.018, row=4))
        u, v_ = frame(d)[:, 0], frame(d)[:, 1]
        P.append(open_tube([a[0] * 1.0, a[0] * 0.5 + a[1] * 0.5, a[1]], [0.185, 0.19, 0.185], row=6, t=(0.3, 0.6), sway=(0, 0)))
        for i in range(9):
            an = i / 9 * 2 * PI
            o = u * np.cos(an) + v_ * np.sin(an)
            p = a[2] - d * 0.06 + o * 0.10
            P += feather(
                [p, p - d * 0.12 + o * 0.09, p - d * 0.25 + o * 0.13], 0.062, 5, o, t=(0.1, 0.8), cup=-0.2, sway=(0, 0.2), tip=1.8, base=0.5
            )
    for leg in (B.legL, B.legR):
        k = np.array(leg[2])
        P.append(bangle(k + (0, 0, 0.05), (0, -0.1, 1), 0.165, 0.018, row=4))
        for i in range(9):
            an = i / 9 * 2 * PI
            o = np.array([np.sin(an), -np.cos(an), 0])
            p = k + (0, 0, 0.07) + o * 0.15
            P += feather(
                [p, p + o * 0.06 + (0, 0, 0.10), p + o * 0.12 + (0, 0, 0.19)],
                0.058,
                5,
                o,
                t=(0.1, 0.8),
                cup=-0.2,
                sway=(0, 0.2),
                tip=1.8,
                base=0.5,
            )
    P += fire_ring(10, 0.54, 8, 11, (0.14, 0.30))
    P += embers(20, 3, (-1.7, -0.9, 0.3), (1.7, 0.8, 4.3), 2)
    e = Eye(
        a=190,
        hu=206,
        hl=120,
        yi=44,
        yo=-44,
        x=402,
        y=112,
        tilt=-9,
        iris=('#2a0606', '#a81a10', '#ff7a1a', '#ffe66a'),
        ring='#200404',
        pupil='slit',
        pupc='#1a0303',
        lash='#3a0a08',
        lash2='#c0301a',
        lashw=36,
        flicks=2,
        crease='#c8482a',
    )
    m = lambda s: ''.join(
        f'<path d="M{C0+s*(610+i*8)},{C0+214+i*44} q{s*46},-16 {s*92},-6 q{-s*46},22 {-s*92},6Z" fill="#e8401c" opacity=".9"/>'
        for i in range(3)
    )
    F = dict(
        eye=e,
        skin=('#ffd9bf', '#ffa878'),
        blush='#ff4c2c',
        hatch=False,
        brow=dict(y=-182, len=190, arch=22, w=30, color='#a81c12', ang=-13, x=392, shape='flame'),
        mouth=dict(kind='open', y=402, w=88, h=70, fang=True),
        marks=m(1) + m(-1),
    )
    return dict(key='04_huoyu', zh='火羽', en='Firebird', parts=P, rows=rows, face=F)


def d05():
    """劫炎：黑曜裂釉的小魔女（676、1223、2176 章）| Obsidian ember, the little fire witch."""
    H = Head(cheek=0.06, chin=0.065, width=1.02, taper=0.18, height=0.96)
    rows = [
        dict(
            base=[(0, '#f3c4a0'), (0.38, '#c9825a'), (0.62, '#4a1f16'), (1, '#1a0b0a')],
            glow=[(0, '#30150b'), (0.4, '#2a0c04'), (0.62, '#1c0602'), (1, '#0a0201')],
            rough=0.28,
        ),  # 0 skin → obsidian
        fire('#0f0605', '#210c08', '#4a1a0c', '#b0420e', '#ffae32', g=0.85, pos=[0, 0.34, 0.60, 0.82, 1], rough=0.24),  # 1 hair
        fire('#1a0a08', '#3a140a', '#c84a10', '#ffb038', '#ffeaa0', g=0.95, pos=[0, 0.25, 0.55, 0.8, 1], rough=0.3),  # 2 horns
        dict(base=[(0, '#2a0a02'), (1, '#4a1c04')], glow=[(0, '#ff4a08'), (0.5, '#ff7a14'), (1, '#ffb82e')], rough=0.6),  # 3 lava
        dict(base=[(0, '#a8662a'), (1, '#e0a052')], glow=[(0, '#1a0a02'), (1, '#2a1204')], rough=0.30, metal=1),  # 4 bronze
        dict(
            base=[(0, '#120a0b'), (0.6, '#251214'), (1, '#4a1c14')], glow=[(0, '#000000'), (0.7, '#120402'), (1, '#6a1c06')], rough=0.20
        ),  # 5 obsidian plates
        dict(base=[(0, '#2c1210'), (1, '#4a1a14')], glow=[(0, '#030000'), (1, '#0c0201')], rough=0.7),  # 6 cloth
        fire('#2a0c0a', '#5a140c', '#c03210', '#ff7a1c', '#ffd060', g=0.8, pos=[0, 0.3, 0.6, 0.84, 1], rough=0.5),
        FLAMEROW,
    ]
    B = Body(
        armL=[(0.27, 0, 1.58), (0.68, 0.06, 1.34), (0.47, -0.20, 1.12)],
        armR=[(-0.27, 0, 1.58), (-0.68, 0.06, 1.34), (-0.47, -0.20, 1.12)],
        handL=dict(n=(0.1, 0.9, -0.1), d=(-0.75, -0.55, -0.12), curl=0.75),
        handR=dict(n=(-0.1, 0.9, -0.1), d=(0.75, -0.55, -0.12), curl=0.75),
        belly=0.98,
    )
    P = [H.mesh(), B.mesh(0, warm=1.25)]
    P += sym([ear(H, 88, -6, 0.20, 0.55)])
    P.append(H.cap(hairline([(0, 50), (35, 42), (62, 20), (85, 2), (105, -20), (140, -40), (180, -46)]), 0.07, 1, 0.0))
    # 上扬的火焰鬃发 | upswept bonfire mane
    R = np.random.RandomState(12)
    up3 = np.array([0, 0, 1.0])
    for ti, (el, n, L_, w, lo, cl) in enumerate(
        [
            (-44, 11, 0.46, 0.15, 104, 30),
            (-26, 13, 0.56, 0.16, 95, 34),
            (-4, 13, 0.66, 0.17, 84, 36),
            (18, 13, 0.78, 0.17, 66, 36),
            (42, 11, 0.90, 0.17, 46, 30),
            (64, 7, 0.98, 0.16, 24, 18),
        ]
    ):
        for i in range(n):
            a = lo + (360 - 2 * lo) * (i + R.uniform(-0.18, 0.18)) / (n - 1)
            a = (a + 180) % 360 - 180
            l = L_ * R.uniform(0.80, 1.18)
            s = R.choice([-1, 1])
            S_ = lambda da, de, o: H.surf(np.array(a + da), np.array(min(el + de, 88)), o)
            p2 = S_(3 * s, cl, 0.20 + 0.02 * ti)
            o = norm(p2 - HEAD)
            hz = norm(o * (1, 1, 0) + (0, 0.12, 0))
            sd = np.cross(up3, hz) * s
            q = [
                S_(0, 0, -0.08),  # 发根埋进头皮，不露平口 | bury the root so its flat end stays hidden
                S_(-3 * s, cl * 0.5, 0.13 + 0.015 * ti),
                p2,
                p2 + hz * l * 0.16 + up3 * l * 0.34 - sd * l * 0.10,
                p2 + hz * l * 0.18 + up3 * l * 0.70 + sd * l * 0.09,
                p2 + hz * l * 0.10 + up3 * l * 1.05 + sd * l * 0.04,
            ]
            P.append(
                lock(q, w * R.uniform(0.85, 1.1), 0.085, n=40, row=1, t0=0.05, up=hz + (0, 0, 0.1), profile=HAIR, ridge=0.7, sway=(0, 0.9))
            )
            for f, k, ss in ((0.40, 0.62, 1), (0.56, 0.50, -1), (0.68, 0.40, 1)):
                C = spline(q, 41)
                i0 = int(f * 40)
                c = C[i0]
                t_ = norm(C[min(i0 + 3, 40)] - C[i0 - 3])
                ll = l * R.uniform(0.45, 0.62)
                e_ = sd * ss
                P.append(
                    lock(
                        [
                            c - t_ * 0.06,
                            c + t_ * ll * 0.30 + e_ * 0.05 + hz * 0.03,
                            c + t_ * ll * 0.62 + e_ * 0.13 + hz * 0.06,
                            c + t_ * ll * 0.82 + e_ * 0.12 + hz * 0.05 + up3 * 0.04,
                            c + t_ * ll + e_ * 0.06 + up3 * 0.10,
                        ],
                        w * k,
                        0.05,
                        row=1,
                        t0=f * 0.85,
                        up=hz,
                        ridge=0.5,
                        sway=(f * 0.5, 1),
                        n=22,
                        k=10,
                    )
                )
    for i, a in enumerate(np.linspace(112, 180, 7)):
        sg = 1 if i % 2 else -1
        q = LL(
            H,
            [(a, 0, 0.04), (a + 3 * sg, -28, 0.13), (a - 3 * sg, -50, 0.15), (a + 4 * sg, -62, 0.24), (a, -66, 0.36)],
            0.19,
            0.09,
            row=1,
            t0=0.1,
            n=34,
            ridge=0.6,
            sway=(0, 0.5),
            kids=((0.45, 9 * sg, 7, 0.08, 0.5), (0.62, -9 * sg, 5, 0.08, 0.42)),
        )
        P += sym(q) if a < 179 else q
    # 不对称刘海 | asymmetrical fringe
    for a0, a1, a2, e, w in [
        (16, 40, 50, 6, 0.19),
        (6, 20, 28, 10, 0.20),
        (-4, 0, 6, 11, 0.20),
        (-14, -20, -14, 8, 0.20),
        (-24, -40, -36, -2, 0.20),
        (-38, -58, -58, -14, 0.19),
        (34, 60, 68, -8, 0.18),
    ]:
        P += LL(
            H,
            [(a0, 82, 0.05), (a0 * 0.6 + a1 * 0.4, 62, 0.16), (a1, 38, 0.19), (a2 - 2, e + 9, 0.11), (a2 + 6, e - 2, 0.10)],
            w,
            0.10,
            row=1,
            sway=(0, 0.3),
            kids=((0.42, 12, 6, 0.07, 0.5), (0.58, -9, 7, 0.06, 0.4)),
            ridge=0.6,
        )
    P += sym(
        LL(
            H,
            [(66, 56, 0.06), (82, 24, 0.15), (84, -10, 0.15), (72, -36, 0.17), (66, -48, 0.30)],
            0.16,
            0.10,
            row=1,
            n=36,
            sway=(0, 0.6),
            kids=((0.45, 13, 10, 0.10, 0.5), (0.62, -12, 4, 0.06, 0.42)),
            ridge=0.6,
        )
    )
    # 火角 | flame horns
    c = H.surf(np.array(34), np.array(56), 0.06)
    P += sym(
        [
            lock(
                [c, c + (0.13, -0.09, 0.18), c + (0.27, -0.12, 0.42), c + (0.26, -0.04, 0.70), c + (0.13, 0.05, 0.92)],
                0.135,
                0.125,
                n=44,
                k=18,
                row=2,
                up=(0, -1, 0),
                profile=[(0, 1), (0.3, 0.82), (0.6, 0.52), (0.85, 0.22), (1, 0)],
                ridge=0,
                sway=(0, 0.2),
            )
        ]
        + [
            bangle(c + np.array(o), d, r, 0.016, mat='glowsolid', row=3, t=0.4)
            for o, d, r in (
                ((0.075, -0.055, 0.10), (0.13, -0.08, 0.19), 0.130),
                ((0.165, -0.10, 0.235), (0.15, -0.05, 0.24), 0.112),
                ((0.24, -0.115, 0.375), (0.07, -0.0, 0.28), 0.090),
            )
        ]
    )
    # 甲胄 | molten-gap armour
    P.append(B.shell(0.026, 0.60, 1.70, 'suit', 6))
    P.append(
        revolve(
            lambda v, th: (0.235 + 0.02 * v + 0.05 * v**2, 1.66 + (0.15 + 0.05 * np.cos(th * 5)) * v),
            14,
            200,
            'collar',
            5,
            'cloth',
            0.026,
            center=(0, 0.01),
            sq=0.95,
            sway=(0, 0),
        )
    )
    P.append(B.shell(0.036, 1.10, 1.62, 'lava', 3, 'glowsolid', tfn=lambda V: np.full(len(V), 0.25)))

    def seg(p, d):
        a = np.arctan2(p[..., 0], -p[..., 1])
        z = p[..., 2]
        g = np.full(z.shape, 9.0)
        for z0, amp, k in ((1.24, 0.05, 2), (1.42, 0.07, 2)):
            g = np.minimum(g, np.abs(z - z0 - amp * np.abs(np.sin(a * k / 2 + 0)) * 1.0) - 0.010)
        g = np.minimum(g, np.where((z > 1.40) & (p[..., 1] < 0), np.abs(p[..., 0]) - 0.010, 9.0))
        return smax(d, -g, 0.012)

    P.append(B.shell(0.064, 1.08, 1.63, 'plates', 5, extra=seg, step=0.0135, tfn=lambda V: np.clip((V[:, 2] - 1.08) / 0.55, 0, 1) * 0.55))
    b = B_front(B, 0, 1.455, 0.085)
    P += [ball(b, (0.066, 0.036, 0.066), 14, 20, mat='glowsolid', row=3, t=0.7), bangle(b, (0, -1, 0.15), 0.076, 0.016, row=4)]
    P += [ring(1.075, 0.490, 0.036, 0.96, (0, -0.02), row=4)]
    b = B_front(B, 0, 1.075, 0.085)
    P += [ball(b, (0.085, 0.03, 0.075), 12, 6, row=4), ball(b + (0, -0.02, 0), (0.045, 0.025, 0.042), 10, 6, mat='glowsolid', row=3, t=0.8)]
    for lay, (n, r1, z1, w, o) in enumerate([(9, 0.80, 0.60, 0.205, 0.5), (9, 0.72, 0.74, 0.19, 0)]):
        for i in range(n):
            a = (i + o) / n * 2 * PI
            d = np.array([np.sin(a), -np.cos(a) * 0.95, 0])
            q = lambda r, z: d * r + (0, -0.01, z)
            q4 = [q(0.45, 1.08), q(0.58, 0.96), q(r1 * 0.95, (z1 + 0.95) / 2 - 0.02), q(r1, z1)]
            P.append(petal(q4, w, -0.24, 0.020, row=5, up=d * 0.8 + (0, 0, 1), tip=1.4, base=0.62, t=(0.1, 1), sway=(0, 0.12)))
            P.append(
                petal(
                    [x - d * 0.020 - (0, 0, 0.012) for x in q4[:-1]] + [q4[-1] + d * 0.012 - (0, 0, 0.045)],
                    w * 1.05,
                    -0.24,
                    0.008,
                    row=3,
                    mat='glowsolid',
                    up=d * 0.8 + (0, 0, 1),
                    tip=1.4,
                    base=0.62,
                    t=(0.0, 0.7),
                    sway=(0, 0.12),
                )
            )
    for s, arm in ((1, B.armL), (-1, B.armR)):
        a = np.array(arm)
        d = norm(a[1] - a[0])
        ou = norm(np.array([s * 0.5, 0, 1.0]))
        c = a[0] + (s * 0.06, 0, 0.02)
        P.append(open_tube([a[0], a[0] * 0.5 + a[1] * 0.5, a[0] * 0.1 + a[1] * 0.9], [0.18, 0.185, 0.175], row=6, t=(0, 0.6), sway=(0, 0)))
        for k, (dd, l, w) in enumerate([(0.20, 0.26, 0.20), (0.10, 0.30, 0.22), (0.0, 0.33, 0.235)]):
            p = c + d * dd
            P.append(
                petal(
                    [
                        p + (0, 0, 0.165) - d * 0.10,
                        p + (s * 0.11, 0, 0.195) - d * 0,
                        p + (s * (0.12 + l * 0.5), 0, 0.15),
                        p + (s * (0.13 + l * 0.95), 0, 0.10 + 0.05 * k),
                    ],
                    w,
                    -0.45,
                    0.020,
                    row=5,
                    up=ou,
                    tip=1.5,
                    base=0.75,
                    t=(0.0, 1),
                    sway=(0, 0),
                )
            )
        d = norm(a[2] - a[1])
        q0, q1 = a[1] * 0.62 + a[2] * 0.38, a[2] - d * 0.03
        P.append(open_tube([q0, q0 * 0.5 + q1 * 0.5, q1], [0.168, 0.150, 0.140], row=5, thick=0.03, t=(1, 0.2), sway=(0, 0)))
        P += [bangle(q0, d, 0.168, 0.015, mat='glowsolid', row=3, t=0.5), bangle(q1, d, 0.138, 0.015, mat='glowsolid', row=3, t=0.5)]
    full = B.full
    for leg, s in ((B.legL, 1), (B.legR, -1)):
        k = np.array(leg[2])
        P.append(
            open_tube(
                [k + (0, -0.012, 0.24), k + (0, 0, 0.12), k + (0, 0.0, 0.01)],
                [0.200, 0.178, 0.176],
                row=5,
                thick=0.03,
                up=(0, -1, 0),
                t=(1, 0.2),
                sway=(0, 0),
            )
        )
        P += [bangle(k + (0, -0.012, 0.24), (0, -0.05, 1), 0.198, 0.016, mat='glowsolid', row=3, t=0.5)]
        P.append(
            petal(
                [k + (0, -0.165, 0.02), k + (0, -0.205, 0.13), k + (0, -0.215, 0.25), k + (0, -0.20, 0.36)],
                0.10,
                -0.3,
                0.02,
                row=5,
                up=(0, -1, 0.1),
                t=(0, 1),
                tip=1.5,
                base=0.7,
                sway=(0, 0),
            )
        )
        for j, (dx, dy) in enumerate(((0.05, -0.18), (-0.05, -0.16), (0.0, -0.10))):
            P += limb_cracks(full, k + (dx, dy, -0.02), (s * (0.3 if j else -0.3), -1, -0.2), 0.20, 0.008, j + 3 * s + 9, 3)
    # 手背与脸颊裂纹 | glowing cracks on cheek and hands
    hs = lambda p: np.linalg.norm(p - HEAD, axis=-1) - H.r(p - HEAD)
    P += (
        limb_cracks(hs, H.surf(np.array(47.0), np.array(-34.0), 0), (-0.45, -0.3, 0.8), 0.36, 0.0085, 3, 3)
        + limb_cracks(hs, H.surf(np.array(56.0), np.array(-20.0), 0), (0.2, -0.2, -1), 0.26, 0.007, 8, 3)
        + limb_cracks(hs, H.surf(np.array(-52.0), np.array(-40.0), 0), (0.3, -0.3, 0.7), 0.24, 0.007, 5, 3)
    )
    # 残破火披风 | ragged flame cape
    cape = lambda v, th: (
        0.33 + 0.30 * v**0.8 + (0.02 + 0.05 * v) * np.cos(th * 9),
        1.66 - (0.92 + 0.10 * np.abs(np.sin(th * 4.5)) + 0.08 * np.sin(th * 13)) * v,
    )
    P.append(revolve(cape, 40, 200, 'cape', 7, 'cloth', 0.014, arc=(PI * 0.60, PI * 1.40), sq=1.05, center=(0, 0.06), sway=(0, 0.8)))
    for a in (PI * 0.60, PI * 1.40):
        p = np.array([np.sin(a) * 0.34, -np.cos(a) * 0.34 * 1.05 + 0.06, 1.655])
        P += [ball(p, (0.05, 0.05, 0.05), row=4), ball(p + (0, -0.035, 0), (0.028, 0.025, 0.028), mat='glowsolid', row=3, t=0.8)]
    P += fire_ring(12, 0.58, 8, 21, (0.16, 0.38))
    P += embers(26, 13, (-1.5, -0.9, 0.2), (1.5, 0.8, 4.4), 3)
    e = Eye(
        a=192,
        hu=170,
        hl=108,
        yi=40,
        yo=-40,
        x=398,
        y=100,
        tilt=-8,
        lid=0.16,
        irx=0.66,
        iris=('#3a1204', '#a84a0c', '#ffb428', '#fff0a0'),
        ring='#1c0804',
        pupil='slit',
        pupc='#120403',
        lash='#1a0a08',
        lash2='#7a2410',
        lashw=42,
        flicks=2,
        crease='#7a3018',
        shade='#c9967a',
        white='#fff4e2',
    )
    F = dict(
        eye=e,
        skin=('#f3c4a0', '#c9825a'),
        blush='#d8502a',
        hatch=False,
        blusha=0.40,
        brow=dict(y=-150, len=205, arch=14, w=34, color='#2a0e08', ang=-15, x=395, shape='flame'),
        mouth=dict(kind='smirk', y=402, w=66, line='#4a160c'),
        rough=0.36,
        closed='happy',
    )
    return dict(key='05_jieyan', zh='劫炎', en='Obsidian Ember', parts=P, rows=rows, face=F)


def cloud_mesh(S, k, step, name, row, tfn, sub=None, mat='hair', sway=None):
    """云团：多球平滑并集 | cumulus from a smooth union of spheres."""
    S = np.array(S, float)
    lo, hi = (S[:, :3] - S[:, 3:]).min(0) - 0.06, (S[:, :3] + S[:, 3:]).max(0) + 0.06
    ax = [np.arange(lo[i], hi[i] + step, step) for i in range(3)]
    D = np.full([len(a) for a in ax], 9.0, 'f4')
    for x, y, z, r in S:
        m = r + k + 0.08
        I = [slice(*np.searchsorted(ax[i], ((x, y, z)[i] - m, (x, y, z)[i] + m))) for i in range(3)]
        P_ = np.stack(np.meshgrid(*[ax[i][I[i]] for i in range(3)], indexing='ij'), -1)
        d = np.linalg.norm(P_ - (x, y, z), axis=-1) - r
        D[tuple(I)] = smin(D[tuple(I)], d, k)
    if sub is not None:
        P_ = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
        D = smax(D, -sub(P_), 0.05)
    V, F, _, _ = measure.marching_cubes(D, 0, spacing=(step,) * 3)
    V = V + lo
    return Part(name, V, [tuple(map(int, f[::-1])) for f in F], mat, row, tfn(V), sway=None if sway is None else sway(V))


def swirl(c, n, R, turns=1.6, w=0.06, row=1, t=(0, 1), s=1, a0=0.0, mat='hair', sway=(0, 0.2), lift=0.05):
    """祥云卷 | cloud-scroll curl."""
    M = frame(n)
    u = np.linspace(0, 1, 26)
    a = a0 + s * u * turns * 2 * PI
    r = R * (1 - u * 0.86)
    P = np.stack([np.cos(a) * r, np.sin(a) * r, lift * u], 1) @ M.T + c
    return lock(
        P,
        w,
        w * 0.8,
        n=64,
        k=12,
        up=M[:, 2],
        row=row,
        t0=t[0],
        t1=t[1],
        ridge=0,
        profile=[(0, 0.15), (0.12, 0.8), (0.4, 1), (0.8, 0.75), (1, 0.5)],
        mat=mat,
        sway=sway,
    )


def d06():
    """烈霞：晚霞云发，双火异瞳（1223、1332 章）| Rosy dusk with cloud hair and two-flame eyes."""
    H = Head(cheek=0.10, chin=0.025, width=1.06, taper=0.10, height=0.92)
    rows = [
        SKIN('#ffe0d6', '#ffb8a4', '#ff6f6a', '#b83040'),
        fire('#6a2074', '#ab2a80', '#f04676', '#ff8658', '#ffd27a', g=0.60, pos=[0, 0.24, 0.50, 0.76, 1], rough=0.32),  # 1 hair
        fire('#ff6a5a', '#ff8f52', '#ffc058', '#ffe89a', g=0.75, rough=0.4),  # 2 flame tips
        dict(base=[(0, '#ffe08a'), (1, '#fff3c0')], glow=[(0, '#c08030'), (1, '#ffd878')], rough=0.35),  # 3 star light
        dict(base=[(0, '#e0a06a'), (1, '#ffd9a8')], glow=[(0, '#2a1006'), (1, '#3a1a08')], rough=0.22, metal=1),  # 4 rose gold
        fire('#6c2478', '#a83084', '#ee5682', '#ff986c', '#ffdc92', g=0.42, rough=0.5),  # 5 skirt
        dict(base=[(0, '#fff0ea'), (1, '#ffd0c4')], glow=[(0, '#0a0405'), (1, '#2a0c0c')], rough=0.6),  # 6 cream
        dict(
            base=[(0, '#ff8fa0'), (1, '#ffd8b0')], glow=[(0, '#40141c'), (1, '#6a3414')], alpha=[(0, 0.62), (1, 0.30)], rough=0.4
        ),  # 7 tulle
        dict(
            base=[(0, '#000000'), (1, '#000000')],
            glow=[(0, '#ffe0a0'), (0.3, '#ff9a5a'), (0.65, '#ff4a6a'), (1, '#a01c70')],
            alpha=[(0, 0.0), (0.14, 0.95), (0.6, 0.85), (1, 0.15)],
            rough=0.9,
        ),
    ]
    B = Body(
        armL=[(0.27, -0.02, 1.57), (0.56, -0.22, 1.36), (0.40, -0.58, 1.50)],
        armR=[(-0.27, 0, 1.58), (-0.58, -0.06, 1.38), (-0.80, -0.24, 1.44)],
        handL=dict(n=(-0.7, -0.2, 0.4), d=(-0.35, -0.35, 0.9), curl=0.3),
        handR=dict(n=(-0.2, -0.6, 0.7), d=(-0.8, -0.35, 0.35), curl=0.2),
        belly=1.04,
    )
    P = [H.mesh(), B.mesh(0)] + sym([ear(H, 88, -10, 0.19)])
    R = np.random.RandomState(6)
    P.append(H.cap(hairline([(0, 50), (35, 42), (62, 20), (85, 0), (105, -22), (140, -42), (180, -48)]), 0.07, 1, 0.02))
    up3 = np.array([0, 0, 1.0])
    # 蓬松圆刘海，发梢内卷 | airy fringe with curled tips
    for a0, a1, a2, e, w in [(5, 17, 13, 14, 0.19), (15, 35, 34, 8, 0.20), (27, 53, 55, -2, 0.20)]:
        P += sym(
            LL(
                H,
                [(a0, 84, 0.06), (a0 + 4, 62, 0.17), (a1, 36, 0.21), (a2 + 3, e + 10, 0.15), (a2 - 3, e, 0.10)],
                w,
                0.115,
                row=1,
                t1=0.86,
                sway=(0, 0.25),
                kids=((0.40, 11, 8, 0.06, 0.5), (0.55, -8, 7, 0.05, 0.42)),
            )
        )
    P.append(
        L(
            H,
            [(0, 86, 0.06), (3, 62, 0.15), (0, 40, 0.17), (-3, 24, 0.11), (0, 16, 0.09)],
            0.20,
            0.10,
            row=1,
            t1=0.84,
            profile=HAIR,
            sway=(0, 0.2),
        )
    )
    P += LL(H, [(-3, 82, 0.09), (-12, 60, 0.22), (-7, 38, 0.25), (6, 22, 0.16)], 0.14, 0.08, row=1, t0=0.08, t1=0.9, sway=(0, 0.3))

    # 及地的霞光长发，发尾卷成祥云 | floor-length dusk hair ending in cloud scrolls
    def cloudlock(a, e0, L_, spread, w, cr, ph=0.0, wav=0.09, t0=0.0, da=0.0, turns=1.05):
        cr *= 1.2
        S_ = [H.surf(np.array(a + d), np.array(e), o) for d, e, o in ((0, e0, 0.04), (2, e0 * 0.55 - 4, 0.14), (0, -14, 0.20))]
        an = np.radians(a + da)
        hz = np.array([np.sin(an), -np.cos(an), 0])
        sd = np.array([np.cos(an), np.sin(an), 0])
        b = S_[-1]
        Q = list(S_)
        for u in (0.25, 0.5, 0.75, 1.0):
            Q.append(
                b
                + hz * (spread * u**1.35 + wav * np.sin(u * 5.2 + ph))
                + sd * wav * 0.8 * np.sin(u * 4.4 + ph + 1)
                - up3 * L_ * (u - 0.10 * u**2)
            )
        # 圆心按发尾走向来定，卷曲和发束接得顺 | centre placed from the end tangent so the scroll flows out of the lock
        T = norm(Q[-1] - Q[-2])
        th0 = np.arctan2(-T @ hz, T @ up3)
        c = Q[-1] - (hz * np.cos(th0) + up3 * np.sin(th0)) * cr
        for k in np.linspace(0.10, turns + 0.22, 11):
            th = th0 + k * 2 * PI
            rr = cr * (1 - 0.62 * k / turns)
            Q.append(c + (hz * np.cos(th) + up3 * np.sin(th)) * rr + sd * 0.05 * k)
        return lock(
            Q,
            w,
            w * 0.46,
            n=96,
            k=14,
            row=1,
            t0=t0,
            up=None,
            profile=[(0, 0.8), (0.18, 1), (0.42, 0.88), (0.60, 0.50), (0.80, 0.27), (1, 0.05)],
            ridge=0.55,
            sway=(0, 0.9),
            center=HEAD - (0, 0, 0.5),
        )

    for a, L_, sp, w, cr, ph in [
        (84, 1.02, 0.50, 0.20, 0.150, 0.3),
        (100, 1.36, 0.62, 0.23, 0.175, 1.4),
        (118, 1.18, 0.44, 0.22, 0.150, 2.6),
        (134, 1.52, 0.60, 0.23, 0.180, 0.8),
        (152, 1.30, 0.40, 0.22, 0.155, 2.0),
        (169, 1.58, 0.56, 0.22, 0.175, 0.2),
    ]:
        P += sym([cloudlock(a, 58, L_, sp, w, cr, ph)])
    for a, L_, sp, w, cr, ph in [
        (92, 0.72, 0.56, 0.15, 0.115, 2.2),
        (112, 0.84, 0.66, 0.16, 0.12, 0.4),
        (145, 0.92, 0.64, 0.16, 0.125, 1.5),
        (178, 1.0, 0.66, 0.17, 0.13, 2.8),
    ]:
        q = [cloudlock(a, 34, L_, sp, w, cr, ph, t0=0.12)]
        P += sym(q) if a < 175 else q
    P += sym([cloudlock(74, 50, 0.74, 0.16, 0.13, 0.10, 1.0, 0.06, 0.05, da=-10)])
    for a, L_, sp, w, cr, ph in [
        (90, 1.22, 0.42, 0.10, 0.09, 3.6),
        (107, 1.02, 0.74, 0.10, 0.10, 5.0),
        (125, 1.46, 0.74, 0.11, 0.11, 4.1),
        (141, 1.10, 0.50, 0.10, 0.09, 5.6),
        (160, 1.42, 0.72, 0.11, 0.11, 3.2),
        (173, 1.20, 0.44, 0.10, 0.09, 4.6),
    ]:
        P += sym([cloudlock(a, 22, L_, sp, w, cr, ph, 0.13, 0.20)])
    # 云朵团髻 | two cumulus buns
    c = H.surf(np.array(50), np.array(50), 0.16)
    cl = [(*c, 0.24)]
    o = norm(c - HEAD)
    for v_ in [
        (0, 0, 1),
        (0.8, 0, 0.5),
        (-0.8, 0, 0.5),
        (0.2, -0.8, 0.3),
        (0.6, -0.5, -0.3),
        (-0.5, -0.6, 0.0),
        (0.3, 0.8, 0.4),
        (-0.4, 0.6, 0.3),
        (0.9, 0.3, -0.2),
    ]:
        cl.append((*(c + norm(np.array(v_)) * 0.17), 0.145 + 0.02 * (len(cl) % 3)))
    P += sym(
        [
            cloud_mesh(
                cl,
                0.05,
                0.018,
                'bun',
                1,
                lambda V: np.clip(0.34 + (V - c) @ norm(o + (0, 0, 0.6)) * 1.15, 0.12, 0.86),
                sway=lambda V: np.full(len(V), 0.04),
            )
        ]
    )
    # 脚下的火云 | the fire-cloud she stands on
    fc = [
        (0.0, 0.02, -0.17, 0.22),
        (0.30, -0.06, -0.17, 0.19),
        (-0.30, -0.06, -0.17, 0.19),
        (0.55, 0.02, -0.19, 0.16),
        (-0.55, 0.02, -0.19, 0.16),
        (0.76, 0.04, -0.22, 0.11),
        (-0.78, 0.0, -0.22, 0.11),
        (0.16, -0.26, -0.19, 0.17),
        (-0.18, -0.26, -0.19, 0.17),
        (0.15, 0.28, -0.18, 0.18),
        (-0.17, 0.28, -0.18, 0.18),
        (0.44, -0.20, -0.21, 0.14),
        (-0.44, -0.20, -0.21, 0.14),
        (0.42, 0.22, -0.20, 0.15),
        (-0.42, 0.22, -0.20, 0.15),
    ]
    P.append(
        cloud_mesh(
            fc,
            0.05,
            0.020,
            'firecloud',
            5,
            lambda V: np.clip(0.95 - (-0.40 - V[:, 2]) * -1.7, 0.25, 0.98),
            mat='hair',
            sway=lambda V: np.zeros(len(V)),
        )
    )
    P += [
        swirl(np.array([x, y, z]), (x * 0.15, -1, 0.25), r, 1.5, r * 0.28, 5, (0.55, 1), s, -PI / 2, lift=0.02)
        for x, y, z, r, s in (
            (0.50, -0.33, -0.15, 0.105, 1),
            (-0.52, -0.32, -0.15, 0.105, -1),
            (0.0, -0.44, -0.17, 0.095, 1),
            (0.80, -0.10, -0.18, 0.08, 1),
            (-0.82, -0.12, -0.18, 0.08, -1),
        )
    ]
    # 头顶霞火 | dusk flames on top
    for i, (x, h, w, ln) in enumerate([(0, 0.56, 0.14, 0.10), (-0.15, 0.38, 0.11, -0.14), (0.16, 0.34, 0.10, 0.16)]):
        P.append(wisp(np.array([x, 0.02, HEAD[2] + 0.98]), h, w, (ln, 0.04), 2, seed=i + 1, sway=(0.1, 1)))

    # 星星发饰 | star ornaments
    def star3(c, n, r, row, mat, th=0.03, a0=0.0):
        M = frame(n)
        V = [(0, 0, th), (0, 0, -th)]
        V += [
            (
                np.cos(a0 + PI / 2 + i * PI / 5) * r * (1 if i % 2 == 0 else 0.52),
                np.sin(a0 + PI / 2 + i * PI / 5) * r * (1 if i % 2 == 0 else 0.52),
                0,
            )
            for i in range(10)
        ]
        return Part(
            'star',
            np.array(V) @ M.T + c,
            [(0, 2 + i, 2 + (i + 1) % 10) for i in range(10)] + [(1, 2 + (i + 1) % 10, 2 + i) for i in range(10)],
            mat,
            row,
            0.6,
        )

    c = H.surf(np.array(46), np.array(40), 0.30)
    P += sym([star3(c, (0.35, -1, 0.30), 0.165, 3, 'glowsolid', 0.05), bangle(c + (0, 0.02, 0), (0.35, -1, 0.30), 0.185, 0.014, row=4)])
    for a, el, r in ((-12, 62, 0.065), (14, 70, 0.05), (70, 30, 0.055), (-68, 34, 0.05)):
        c = H.surf(np.array(a), np.array(el), 0.27)
        P.append(star3(c, c - HEAD, r, 3, 'glowsolid', 0.025, 0.3))
    # 云裳 | layered cloud dress
    P.append(B.shell(0.030, 1.12, 1.70, 'top', 5, tfn=lambda V: 0.12 + 0.35 * (V[:, 2] - 1.12) / 0.58))
    ra = lambda n, ph=0: (lambda th: np.abs(np.cos(n * th / 2 + ph)) ** 0.7)
    for r0, r1, z0, z1, n, t, mat, row, ph in [
        (0.44, 0.80, 1.13, 0.50, 14, (0.45, 1), 'cloth', 5, 0),
        (0.44, 0.72, 1.15, 0.68, 12, (0.25, 0.85), 'cloth', 5, 1),
        (0.43, 0.62, 1.17, 0.86, 11, (0.10, 0.65), 'cloth', 5, 2),
    ]:
        g = ra(n, ph)
        P.append(
            revolve(
                lambda v, th: (r0 + (r1 - r0) * v**0.75 + (0.045 * g(th) - 0.02) * v**1.5, z0 + (z1 - z0) * v - 0.06 * g(th) * v**2),
                30,
                336,
                'tier',
                row,
                mat,
                0.022,
                t=t,
                sq=0.95,
                center=(0, -0.02),
                sway=(0, 0.5),
            )
        )
        a = np.linspace(0, 2 * PI, 336, endpoint=False)
        rr = r1 + 0.045 * g(a) - 0.02
        P.append(
            tube(
                np.stack([np.sin(a) * rr, -np.cos(a) * rr * 0.95 - 0.02, z1 - 0.06 * g(a)], 1),
                0.018,
                closed=True,
                k=8,
                mat='cloth',
                row=3,
                t=0.3,
                sway=0.5,
            )
        )
    P.append(ring(1.15, 0.484, 0.034, 0.95, (0, -0.02), row=4))
    P.append(star3(B_front(B, 0, 1.15, 0.085), (0, -1, 0.12), 0.105, 3, 'glowsolid', 0.035))
    # 云领与蝶结 | cloud collar
    ca = [(np.sin(a) * 0.27, -np.cos(a) * 0.25 + 0.0, 1.665 - 0.02 * np.cos(a), 0.088) for a in np.linspace(0, 2 * PI, 12, endpoint=False)]
    P.append(cloud_mesh(ca, 0.03, 0.018, 'collar', 6, lambda V: np.clip((1.76 - V[:, 2]) / 0.2, 0, 1), mat='cloth'))
    P.append(star3(B_front(B, 0, 1.60, 0.13), (0, -1, 0.1), 0.07, 3, 'glowsolid', 0.025))
    for arm in (B.armL, B.armR):
        a = np.array(arm)
        m = a[0] * 0.55 + a[1] * 0.45
        pf = [(*(a[0] * (1 - u) + a[1] * u), r) for u, r in ((0.18, 0.19), (0.45, 0.225), (0.72, 0.21))]
        ax_ = norm(a[1] - a[0])
        M = frame(ax_)
        for j in range(7):
            an = j / 7 * 2 * PI
            pf.append((*(m + ax_ * 0.04 + M @ np.array([np.cos(an) * 0.14, np.sin(an) * 0.14, 0])), 0.115))
        P.append(cloud_mesh(pf, 0.04, 0.02, 'puff', 5, lambda V, m=m, ax_=ax_: np.clip(0.35 + (V - m) @ ax_ * 1.6, 0.1, 0.95), mat='cloth'))
        d = norm(a[2] - a[1])
        P.append(bangle(a[2] - d * 0.03, d, 0.112, 0.016, row=4))
        P.append(
            star3(
                a[2] - d * 0.03 + norm(np.cross(d, (0, 0, 1)) * np.sign(a[2][0]) + (0, -0.6, 0.2)) * 0.125,
                (0, -1, 0.2),
                0.045,
                3,
                'glowsolid',
                0.018,
            )
        )
    for leg in (B.legL, B.legR):
        k = np.array(leg[2])
        P.append(
            cloud_mesh(
                [(k[0] + np.sin(a) * 0.15, k[1] - np.cos(a) * 0.15, k[2] + 0.05, 0.062) for a in np.linspace(0, 2 * PI, 9, endpoint=False)],
                0.025,
                0.016,
                'anklet',
                6,
                lambda V: np.full(len(V), 0.4),
                mat='cloth',
            )
        )
    P += fire_ring(9, 0.74, 8, 31, (0.14, 0.28), -0.20)
    P += [
        star3(np.array(R.uniform((-1.7, -0.9, 0.4), (1.7, 0.7, 4.3))), (0, -1, 0.1), R.uniform(0.018, 0.045), 3, 'glowsolid', 0.01)
        for _ in range(20)
    ]
    base = dict(
        a=196,
        hu=214,
        hl=146,
        yi=26,
        yo=-6,
        x=410,
        y=128,
        tilt=1,
        pupil='star',
        stars=True,
        lash='#4a1238',
        lash2='#c23a6a',
        lashw=34,
        flicks=2,
        crease='#d4567a',
        shade='#e0a8bc',
        white='#fffafa',
    )
    eL = Eye(iris=('#3a0a3c', '#a01c6a', '#ff5a8a', '#ffd0c0'), ring='#2c0628', pupc='#2a0424', **base)
    eR = Eye(iris=('#3a1208', '#a8420e', '#ffa02e', '#ffeba0'), ring='#2c0c06', pupc='#2a0a04', **base)
    st = ''.join(
        f'<path d="{star(r*1.5, r*.55, 5, C0+x, C0+y)}" fill="{c}"/>'
        for x, y, r, c in [(612, 232, 17, '#ffd878'), (664, 270, 11, '#ffd878'), (-612, 232, 17, '#ffd878'), (-664, 270, 11, '#ffd878')]
    )
    F = dict(
        eye=eL,
        eyeR=eR,
        skin=('#ffe0d6', '#ffb4a4'),
        blush='#ff4f78',
        blushpos=(600, 330),
        blusha=0.58,
        brow=dict(y=-196, len=140, arch=24, w=20, color='#b03a70', ang=-6, x=404, shape='oval'),
        mouth=dict(kind='cat', y=402, w=62, line='#a02848'),
        marks=st,
    )
    return dict(key='06_liexia', floor=-0.44, zh='烈霞', en='Rosy Dusk', parts=P, rows=rows, face=F)


ALL = [d01, d02, d03, d04, d05, d06]
