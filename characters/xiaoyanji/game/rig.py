"""骨架：每根骨头的名字、父骨头和位置（头坐标）| Skeleton: name, parent and position of every bone, in head coordinates."""

import numpy as np

from parts import BACK_AT, BACK_AZ, SIDE, SIDE_AT, B, back_pts, norm, sc, side_pts, spline

ARM = np.radians(38)  # A 姿势的手臂角度 | arm angle of the A-pose
SHO = np.array([0.335, 0.05, -0.50])
UP, FO = 0.53, 0.50  # 上臂、前臂长 | upper-arm and forearm length
ELB = SHO + UP * norm([np.sin(ARM), 0.03, -np.cos(ARM)])
WRI = ELB + FO * norm([np.sin(ARM) * 0.94, -0.10, -np.cos(ARM)])
HIP = np.array([0.165, 0.035, -1.58])
KNE = np.array([0.152, 0.000, -2.62])
ANK = np.array([0.150, 0.060, -3.52])
BALL = np.array([0.137, -0.130, -3.690])
SOLE = -3.760

# 手的坐标系：a 沿手指，n 手心朝向，t 朝大拇指 | hand frame: a along the fingers, n out of the palm, t to the thumb
HA = norm(WRI - ELB)
HN = norm(np.array([-1, 0, -np.tan(ARM)]) - HA * (np.array([-1, 0, -np.tan(ARM)]) @ HA))
HT = np.cross(HA, HN)
HT = HT if HT[1] < 0 else -HT

# 手指：名字, 起点(a,t), 两节长度, 粗细, 张开角度 | fingers: name, root (a, t), two lengths, radius, spread
FING = [
    ('index', 0.128, 0.050, 0.066, 0.062, 0.0178, 5),
    ('middle', 0.136, 0.0155, 0.073, 0.068, 0.0180, 1),
    ('ring', 0.130, -0.0190, 0.067, 0.063, 0.0174, -3),
    ('little', 0.116, -0.0510, 0.052, 0.049, 0.0156, -8),
]


def finger(name):
    """左手一根手指的三个点 | three points of one finger on the left hand."""
    if name == 'thumb':
        p0 = WRI + HA * 0.040 + HT * 0.050 + HN * 0.012
        d1 = norm(HA * 0.70 + HT * 0.62 + HN * 0.22)
        d2 = norm(HA * 0.90 + HT * 0.34 + HN * 0.20)
        return np.array([p0, p0 + d1 * 0.070, p0 + d1 * 0.070 + d2 * 0.058])
    _, a, t, l1, l2, r, sp = next(f for f in FING if f[0] == name)
    s = np.radians(sp)
    d = HA * np.cos(s) + HT * np.sin(s)
    c1, c2 = np.radians(10), np.radians(24)
    d1, d2 = d * np.cos(c1) + HN * np.sin(c1), d * np.cos(c2) + HN * np.sin(c2)
    p0 = WRI + HA * a + HT * t + HN * 0.002
    return np.array([p0, p0 + d1 * l1, p0 + d1 * l1 + d2 * l2])


def mir(p, s):
    return np.asarray(p, float) * [s, 1, 1]


SK_AZ = np.arange(12) * 30.0  # 裙子 12 条骨链，0 度在正前方 | twelve skirt chains, 0 degrees in front
SK_AT = [0.04, 0.28, 0.52, 0.76]


def skirt_pt(az, v, z0=-1.13, z1=-2.18, r0=0.262, r1=0.80):
    a = np.radians(az)
    r = r0 + (r1 - r0) * v**0.80
    return np.array([np.sin(a) * r, 0.05 - np.cos(a) * r * 0.80, z0 + (z1 - z0) * v])


def skeleton():
    J = []

    def add(n, p, x, end=None):
        J.append(dict(name=n, parent=p, pos=np.asarray(x, float), end=end))

    add('root', None, [0, 0, B([0, 0, SOLE])[2]])
    add('hips', 'root', B([0, 0.05, -1.36]))
    add('spine', 'hips', B([0, 0.05, -1.10]))
    add('chest', 'spine', B([0, 0.06, -0.82]))
    add('neck', 'chest', B([0, 0.055, -0.37]))
    add('head', 'neck', [0, 0.06, 0.02])
    for s, d in ((1, 'L'), (-1, 'R')):
        add(f'clavicle_{d}', 'chest', B(mir([0.07, 0.05, -0.47], s)))
        add(f'upperarm_{d}', f'clavicle_{d}', B(mir(SHO, s)))
        add(f'forearm_{d}', f'upperarm_{d}', B(mir(ELB, s)))
        add(f'hand_{d}', f'forearm_{d}', B(mir(WRI, s)))
        for f in ('thumb', 'index', 'middle', 'ring', 'little'):
            q = finger(f)
            add(f'{f}_1_{d}', f'hand_{d}', B(mir(q[0], s)))
            add(f'{f}_2_{d}', f'{f}_1_{d}', B(mir(q[1], s)), B(mir(q[2], s)))
        add(f'thigh_{d}', 'hips', B(mir(HIP, s)))
        add(f'shin_{d}', f'thigh_{d}', B(mir(KNE, s)))
        add(f'foot_{d}', f'shin_{d}', B(mir(ANK, s)))
        add(f'toe_{d}', f'foot_{d}', B(mir(BALL, s)), B(mir(BALL + [0, -0.14, 0], s)))
        add(f'flower_{d}', 'head', sc(s * 60, 0.90, 0.07))

    def chain(names, C, at, parent):
        """在曲线 C 的参数 at 处放关节，最后一节到末端 | joints at parameters along curve C, the last ending at the tip."""
        q = [C[int(round(a * (len(C) - 1)))] for a in at] + [C[-1]]
        for i, n in enumerate(names):
            add(n, names[i - 1] if i else parent, q[i], q[-1] if i == len(names) - 1 else None)

    for s, d in ((1, 'L'), (-1, 'R')):
        for key, az, w, ze, x1, x2, y, _ in SIDE:
            C = spline(side_pts(s, az, ze, x1, x2, y), 400)
            chain([f'hair_side_{key}_{d}_{x}' for x in range(5)], C, SIDE_AT, 'head')
    for c, az in enumerate(BACK_AZ):
        C = spline(back_pts(az, 0, 0, None)[0], 400)
        chain([f'hair_back_{c}_{x}' for x in range(6)], C, BACK_AT, 'head')
    top = np.array([0.02, 0.0, 1.108])
    C = spline([top + [0, 0, -0.03], top + [0.03, -0.07, 0.10], top + [0.13, -0.13, 0.13], top + [0.20, -0.13, 0.055]], 200)
    chain(['hair_ahoge_0', 'hair_ahoge_1'], C, [0.02, 0.5], 'head')
    for c, az in enumerate([-50, -21, 5, 30, 55]):
        add(f'hair_fringe_{c}_0', 'head', sc(az * 0.92, 0.76, 0.10), sc(az, 0.44, 0.075))
    for c, az in enumerate(SK_AZ):
        C = np.array([B(skirt_pt(az, v)) for v in np.linspace(0, 1, 201)])
        chain([f'skirt_{c}_{x}' for x in range(4)], C, SK_AT, 'hips')
    for s, d in ((1, 'L'), (-1, 'R')):
        b = np.array([0, -0.235, -0.475])
        C = B(spline([b, b + [s * 0.045, -0.02, -0.11], b + [s * 0.09, -0.02, -0.25]], 100))
        chain([f'bow_{d}_0', f'bow_{d}_1'], C, [0.05, 0.5], 'chest')
    return J


if __name__ == '__main__':
    J = skeleton()
    print(len(J), 'bones')
    names = {j['name'] for j in J}
    assert len(names) == len(J) and all(j['parent'] is None or j['parent'] in names for j in J)
