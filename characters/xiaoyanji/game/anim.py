"""动作：先写关键姿势，再用反向动力学算出每根骨头的旋转 | Clips: key poses first, inverse kinematics turns them into bone rotations.

坐标是 glTF 的：x 她的左手边，y 朝上，z 朝前，单位米，角度为度。
glTF axes: x is her left, y is up, z is forward, metres and degrees.
"""

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial.transform import Rotation

FPS = 30
A = np.array


def norm(v):
    return v / max(np.linalg.norm(v), 1e-9)


def rot(ax, deg):
    return Rotation.from_rotvec(norm(A(ax, float)) * np.radians(deg)).as_matrix()


def eul(e):
    """俯仰(低头为正)、左转、右倾 | pitch (nod is positive), turn left, tilt right."""
    p, y, r = e
    return rot([0, 1, 0], y) @ rot([1, 0, 0], p) @ rot([0, 0, 1], r)


def basis(a, b):
    a = norm(a)
    b = norm(b - a * (a @ b))
    return np.stack([a, b, np.cross(a, b)], 1)


# ---------- 参数和默认姿势 | parameters and default pose ----------
# hip 胯的位移；hr sp ch nk hd 胯、腰、胸、脖子、头的转动；cl 耸肩和前伸
# aL/aR 手腕位置（随胸口走）；eL/eR 手肘朝向；fL/fR 手指朝向；pL/pR 手心朝向；gL/gR 手指弯曲、张开、拇指、食指
# kL/kR 脚踝位移；tL/tR 脚的转动；nL/nR 膝盖朝向；oL/oR 脚趾
REST = dict(
    hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), clL=(0, 0), clR=(0, 0),
    aL=(0.200, 0.665, 0.030), aR=(-0.200, 0.665, 0.030), eL=(0.45, 0, -1), eR=(-0.45, 0, -1),
    fL=(0.25, -1, 0.12), fR=(-0.25, -1, 0.12), pL=(-1, -0.2, -0.05), pR=(1, -0.2, -0.05), gL=(0.3, 0, 0.2, 0), gR=(0.3, 0, 0.2, 0),
    kL=(-0.006, 0, 0.004), kR=(0.006, 0, 0.004), tL=(0, -5, 0), tR=(0, 5, 0), nL=(0.02, 0, 1), nR=(-0.02, 0, 1), oL=(0,), oR=(0,),
)
LAG = dict(hd=0.05, nk=0.03, gL=0.05, gR=0.05, fL=0.03, fR=0.03)  # 头和手指慢半拍 | head and fingers follow slightly late


def keys(dur, ks, loop=False, base=None):
    """关键姿势 -> 每个参数的曲线。ks: [(时间, {参数: 值})]，没写的参数沿用默认 | key poses to curves."""
    b = {**REST, **(base or {})}
    cur = {}
    for n in b:
        t = [k for k, d in ks if n in d]
        v = [d[n] for k, d in ks if n in d]
        if not t:
            t, v = [0], [b[n]]
        v = A(v, float).reshape(len(t), -1)
        if loop:
            t, v = t + [t[0] + dur], np.concatenate([v, v[:1]])
            if len(t) > 2:
                f = CubicSpline(t, v, bc_type='periodic')
                cur[n] = lambda x, f=f, t0=t[0]: f((x - t0) % dur + t0)
                continue
        if len(t) == 1 or (loop and len(t) == 2):
            cur[n] = lambda x, q=v[0]: q
        else:
            f = PchipInterpolator(t, v)
            cur[n] = lambda x, f=f, a=t[0], c=t[-1]: f(np.clip(x, a, c))
    return lambda t: {n: cur[n]((t - LAG.get(n, 0)) if loop else max(t - LAG.get(n, 0), 0)) for n in cur}


def mirror(d):
    """左右互换 | swap left and right."""
    o = {}
    for n, v in d.items():
        v = A(v, float)
        m = n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]] if n[-1] in 'LR' else n
        if n[0] in 'aefpkn' and n[-1] in 'LR':
            v = v * [-1, 1, 1]
        elif n[0] == 't' or n in ('hr', 'sp', 'ch', 'nk', 'hd'):
            v = v * [1, -1, -1]
        elif n == 'hip':
            v = v * [-1, 1, 1]
        o[m] = tuple(v)
    return o


def both(d):
    """只写左边，右边自动镜像 | write the left side, mirror it to the right."""
    return {**mirror({k: v for k, v in d.items() if k[-1] == 'L'}), **d}


class Rig:
    def __init__(s, sk, P):
        s.i = {b['name']: i for i, b in enumerate(sk)}
        s.par = [s.i[b['parent']] if b['parent'] else -1 for b in sk]
        s.P = P
        s.f = {}
        for d, sg in (('L', 1), ('R', -1)):
            p = lambda n: P[s.i[f'{n}_{d}']]  # noqa: E731
            u, f = norm(p('forearm') - p('upperarm')), norm(p('hand') - p('forearm'))
            m = norm(p('middle_1') - p('hand'))
            n = norm(A([-sg, 0, 0]) - m * (m @ A([-sg, 0, 0])))
            t, q = norm(p('shin') - p('thigh')), norm(p('foot') - p('shin'))
            s.f[d] = dict(
                u=u, f=f, h=norm(np.cross(u, f)), a=m, n=n, t=t, q=q, k=norm(np.cross(t, q)),
                l1=np.linalg.norm(p('forearm') - p('upperarm')), l2=np.linalg.norm(p('hand') - p('forearm')),
                m1=np.linalg.norm(p('shin') - p('thigh')), m2=np.linalg.norm(p('foot') - p('shin')),
            )
        s.anim = [n for n in s.i if n.split('_')[0] in ('hips', 'spine', 'chest', 'neck', 'head', 'clavicle', 'upperarm', 'forearm', 'hand', 'thumb', 'index', 'middle', 'ring', 'little', 'thigh', 'shin', 'foot', 'toe')]

    def ik(s, a, t, l1, l2, pole):
        """两节骨头够到目标点，返回两节的方向 | two-bone IK, returns both directions."""
        d = t - a
        L = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9985)
        d = norm(d)
        p = norm(pole - d * (pole @ d))
        x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
        e = a + d * x + p * np.sqrt(max(l1 * l1 - x * x, 0))
        u = norm(e - a)
        f = norm(a + d * L - e)
        return u, f, norm(np.cross(u, -p)), e, a + d * L

    def solve(s, p):
        P, i = s.P, s.i
        W, X = {}, {}

        def fk(n, par, r, off=0):
            W[n] = W[par] @ r if par else r
            X[n] = (X[par] + W[par] @ (P[i[n]] - P[i[par]]) if par else P[i[n]]) + off

        fk('root', None, np.eye(3))
        fk('hips', 'root', eul(p['hr']), p['hip'])
        fk('spine', 'hips', eul(p['sp']))
        fk('chest', 'spine', eul(p['ch']))
        fk('neck', 'chest', eul(p['nk']))
        fk('head', 'neck', eul(p['hd']))
        for d, sg in (('L', 1), ('R', -1)):
            c = s.f[d]
            up, fw = p['cl' + d]
            fk(f'clavicle_{d}', 'chest', rot([0, 0, 1], up * sg) @ rot([0, 1, 0], -fw * sg))
            ua, fo, ha = f'upperarm_{d}', f'forearm_{d}', f'hand_{d}'
            X[ua] = X[f'clavicle_{d}'] + W[f'clavicle_{d}'] @ (P[i[ua]] - P[i[f'clavicle_{d}']])
            C, c0 = W['chest'], P[i['chest']]
            tgt = X['chest'] + C @ (p['a' + d] - c0)
            u, f, h, e, w = s.ik(X[ua], tgt, c['l1'], c['l2'], C @ p['e' + d])
            W[ua] = basis(u, h) @ basis(c['u'], c['h']).T
            Wf = basis(f, h) @ basis(c['f'], c['h']).T
            Wh = C @ basis(p['f' + d], p['p' + d]) @ basis(c['a'], c['n']).T
            # 手腕的扭转分一半给前臂 | the forearm takes half of the wrist twist
            q = Rotation.from_matrix(Wf.T @ Wh).as_quat()
            tw = 2 * np.arctan2(q[:3] @ c['f'], q[3])
            tw = (tw + np.pi) % (2 * np.pi) - np.pi
            W[fo], W[ha] = Wf @ rot(c['f'], np.degrees(tw) * 0.55), Wh
            X[fo], X[ha] = e, w
            curl, spread, th, idx = p['g' + d]
            ax = np.cross(c['a'], c['n'])
            for k, (n, o) in enumerate((('index', 1.0), ('middle', 0.35), ('ring', -0.35), ('little', -1.0))):
                g = curl + (idx if n == 'index' else 0) + 0.06 * k * (0.15 < curl < 0.8)
                r = rot(c['n'], sg * o * spread * 10) @ rot(ax, g * 78)
                W[f'{n}_1_{d}'] = Wh @ r
                W[f'{n}_2_{d}'] = Wh @ r @ rot(ax, g * 88)
            t0 = norm(P[i[f'thumb_2_{d}']] - P[i[f'thumb_1_{d}']])
            tx = np.cross(t0, norm(c['n'] * 0.75 - ax * 0 + c['a'] * 0.2 + np.cross(c['n'], ax) * 0))
            W[f'thumb_1_{d}'] = Wh @ rot(tx, th * 34)
            W[f'thumb_2_{d}'] = Wh @ rot(tx, th * 34) @ rot(tx, th * 42)
            # 腿 | leg
            tn, sn, fn, on = f'thigh_{d}', f'shin_{d}', f'foot_{d}', f'toe_{d}'
            X[tn] = X['hips'] + W['hips'] @ (P[i[tn]] - P[i['hips']])
            R = eul(p['t' + d])
            u, f, h, e, w = s.ik(X[tn], P[i[fn]] + p['k' + d], c['m1'], c['m2'], A(p['n' + d], float))
            W[tn] = basis(u, h) @ basis(c['t'], c['k']).T
            W[sn] = basis(f, h) @ basis(c['q'], c['k']).T
            W[fn] = R
            W[on] = R @ rot([1, 0, 0], p['o' + d][0])
            X[sn], X[fn] = e, w
        s.X, s.W = X, W
        names = list(i)
        out = {}
        for n in s.anim:
            pr = names[s.par[i[n]]]
            out[n] = Rotation.from_matrix(W[pr].T @ W[n]).as_quat()
        return out, X['hips'] - X['root'] - 0


def heel(rig, d, phi, x=0.0, z=0.0, yaw=0.0):
    """踮脚：以前脚掌为支点抬起脚跟，返回脚踝位移和脚的转动 | raise the heel about the ball of the foot."""
    a, b = rig.P[rig.i[f'foot_{d}']], rig.P[rig.i[f'toe_{d}']]
    k = b + rot([1, 0, 0], phi) @ (a - b) - a
    return (k[0] + x, k[1], k[2] + z), (phi, yaw, 0), (-phi * 0.9,)


# ---------- 走和跑 | walk and run ----------
def gait(rig, dur, speed, stance, lift, kick, drop, bob, w):
    """脚在地上的那一段和前进速度严格一致，所以不会打滑 | while planted, the foot matches ground speed exactly, so it never slides."""
    T = speed * dur

    def foot(ph, d):
        ph = ph % 1
        a, b = rig.P[rig.i[f'foot_{d}']], rig.P[rig.i[f'toe_{d}']]
        front = T * stance * w['front']

        def plant(q):  # q: 0 着地 -> 1 离地 | touch-down to toe-off
            z = front - T * stance * q
            hs = w['strike'] * np.clip(1 - q / 0.22, 0, 1) ** 1.5
            to = w['push'] * np.clip((q - w['roll']) / (1 - w['roll']), 0, 1) ** 1.6
            if hs > 0:
                hl = A([a[0], 0.0, a[2] - 0.036])
                k = hl + rot([1, 0, 0], -hs) @ (a - hl) - a
                return k + [0, 0, z], -hs, 0
            k = b + rot([1, 0, 0], to) @ (a - b) - a
            return k + [0, 0, z], to, -to * 0.8

        if ph < stance:
            return plant(ph / stance)
        q = (ph - stance) / (1 - stance)
        e = 1e-3
        k0, p0, _ = plant(1.0)
        k0b = plant(1 - e)[0]
        k1, p1, _ = plant(0.0)
        k1b = plant(e)[0]
        s_ = (1 - stance) / stance / e
        v0, v1 = (k0 - k0b) * s_, (k1b - k1) * s_
        h = lambda q: ((2 * q**3 - 3 * q**2 + 1) * k0 + (q**3 - 2 * q**2 + q) * v0 + (-2 * q**3 + 3 * q**2) * k1 + (q**3 - q**2) * v1)  # noqa: E731
        k = h(q)
        k[1] = k0[1] * (1 - q) ** 2 + k1[1] * q**2 + lift * np.sin(np.pi * q ** w['early']) ** 1.2
        pit = PchipInterpolator([0, 0.28, 0.7, 1], [p0, p0 + kick, -w['strike'] * 0.4, p1])(q)
        return k, pit, -p0 * 0.8 * max(0, 1 - q * 4)

    def pose(t):
        ph = t / dur
        s1, c1 = np.sin(2 * np.pi * ph), np.cos(2 * np.pi * ph)
        c2 = np.cos(4 * np.pi * (ph - w['bobph']))
        p = dict(REST)
        p['hip'] = A([w['sway'] * np.sin(2 * np.pi * (ph - 0.03)), -drop + bob * c2, 0.0])
        p['hr'] = A([w['lean'] * 0.4 + w.get('nod', 0) * c2, -w['hyaw'] * c1, w['hroll'] * s1])
        p['sp'] = A([w['lean'] * 0.35, w['hyaw'] * 0.9 * c1, -w['hroll'] * 0.6 * s1])
        p['ch'] = A([w['lean'] * 0.25, w['cyaw'] * c1, -w['hroll'] * 0.5 * s1])
        p['nk'] = A([-w['lean'] * 0.5, -w['cyaw'] * 0.45 * c1, 0])
        p['hd'] = A([-w['lean'] * 0.4 - 1.5 * c2, -w['cyaw'] * 0.45 * c1, w['tilt'] * s1])
        for d, sg, o in (('L', 1, 0.0), ('R', -1, 0.5)):
            k, pit, toe = foot(ph + o, d)
            p['k' + d] = k + [-0.012 * sg, 0, 0]
            p['t' + d] = A([pit, -4 * sg, 0])
            p['o' + d] = A([toe])
            p['n' + d] = A([0.03 * sg, 0, 1])
            # 手臂和同侧的腿相反 | arms swing against the leg on the same side
            sw = -np.cos(2 * np.pi * (ph + o) - 0.25)
            th = w['a0'] + w['swing'] * sw
            fl = w['flex'] + w['dflex'] * sw
            sh = rig.P[rig.i[f'upperarm_{d}']]
            u = rot([0, 0, 1], w['abd'] * sg) @ rot([1, 0, 0], -th) @ A([0, -1.0, 0])
            f = rot([0, 0, 1], w['fabd'] * sg) @ rot([1, 0, 0], -th - fl) @ A([0, -1.0, 0])
            p['a' + d] = sh + u * rig.f[d]['l1'] + f * rig.f[d]['l2']
            p['e' + d] = u - f + A([0.25 * sg, 0, -0.15])
            p['f' + d] = norm(f + A(w['hand']) * [sg, 1, 1])
            p['p' + d] = A(w['palm']) * [sg, 1, 1]
            p['g' + d] = A(w['grip'], float)
            p['cl' + d] = A([1.5 + w['shrug'] * c2, w['cyaw'] * 0.4 * sw])
        return p

    return pose


def clips(rig):
    """返回 {名字: (时长, 是否循环, 姿势函数)} | returns {name: (duration, loop, pose function)}."""
    C = {}

    def add(n, d, loop, f):
        C[n] = (d, loop, f)

    # 待机：手背在身后，偶尔踮一下脚 | idle: hands behind her back, now and then up on tiptoe
    back = both(dict(aL=(0.030, 0.705, -0.128), eL=(1, 0.05, -0.55), fL=(-0.85, -0.45, -0.05), pL=(0.1, 0.1, -1), gL=(0.35, 0, 0.4, 0)))
    kl, tl, ol = heel(rig, 'L', 24, -0.010, 0, -7)
    kr, tr, or_ = heel(rig, 'R', 24, 0.010, 0, 7)
    flat = dict(kL=(-0.010, 0, 0), kR=(0.010, 0, 0), tL=(0, -7, 0), tR=(0, 7, 0), oL=(0,), oR=(0,))
    D = 6.0
    ks = [
        (0.0, dict(hip=(0.010, -0.004, 0), hr=(0, 2, -1.4), sp=(1, -1, 1.2), ch=(-2, -1, 0.8), hd=(1, 1, -3), clL=(0, -8), clR=(0, -8), **flat)),
        (1.4, dict(hip=(0.004, -0.001, 0), hr=(0, 0, -0.6), sp=(0, 0, 0.6), ch=(-4, 0, 0.3), hd=(-1, 0, 0), clL=(3, -10), clR=(3, -10), **flat)),
        (2.9, dict(hip=(-0.010, -0.004, 0), hr=(0, -2, 1.4), sp=(1, 1, -1.2), ch=(-2, 1, -0.8), hd=(1, -1, 4), clL=(0, -8), clR=(0, -8), **flat)),
        (3.9, dict(hip=(-0.002, -0.010, 0.002), hr=(2, 0, 0.2), sp=(2, 0, 0), ch=(-2, 0, 0), hd=(3, 0, 2), clL=(-1, -8), clR=(-1, -8), **flat)),
        (4.5, dict(hip=(0, 0.024, 0.012), hr=(0, 0, 0), sp=(-2, 0, 0), ch=(-6, 0, 0), hd=(-4, 0, -2), clL=(6, -10), clR=(6, -10), kL=kl, tL=tl, oL=ol, kR=kr, tR=tr, oR=or_)),
        (5.1, dict(hip=(0.004, -0.008, 0.002), hr=(1, 1, -0.8), sp=(2, 0, 0.6), ch=(-1, 0, 0.4), hd=(3, 0, -3), clL=(0, -8), clR=(0, -8), **flat)),
    ]
    add('idle', D, True, keys(D, ks, True, back))

    walk = dict(front=0.50, strike=16, push=46, roll=0.50, early=0.85, bobph=0.155, sway=0.010, lean=2.5, hyaw=5, hroll=2.2, cyaw=4, tilt=1.6, a0=1, swing=25, flex=22, dflex=9, abd=19, fabd=14, hand=(0.30, 0.25, 0.1), palm=(-0.75, -0.6, -0.1), grip=(0.16, 0.25, 0.1, 0), shrug=0.6)
    add('walk', 0.76, True, gait(rig, 0.76, 1.05, 0.60, 0.060, 14, 0.018, 0.009, walk))
    run = dict(front=0.44, strike=5, push=58, roll=0.35, early=0.80, bobph=0.02, sway=0.006, lean=15, hyaw=9, hroll=3, cyaw=9, tilt=2, a0=4, swing=42, flex=82, dflex=12, abd=17, fabd=-6, hand=(0, 0.10, 0.0), palm=(-0.9, -0.2, -0.3), grip=(0.62, 0, 0.7, 0), shrug=2, nod=1.5)
    add('run', 0.50, True, gait(rig, 0.50, 2.90, 0.36, 0.165, 34, 0.030, 0.020, run))

    # 跳：0 蹲下，0.2 离地，0.5 最高点，0.8 落地，1 站直 | jump: crouch, take-off at 0.2, apex at 0.5, landing at 0.8, recover
    kh = heel(rig, 'L', 50)
    up = both(dict(kL=kh[0], tL=kh[1], oL=kh[2]))
    ks = [
        (0.0, dict(hip=(0, -0.02, 0), **both(dict(aL=(0.20, 0.68, 0)))), ),
        (0.10, dict(hip=(0, -0.105, -0.015), hr=(18, 0, 0), sp=(8, 0, 0), ch=(4, 0, 0), hd=(-16, 0, 0), **both(dict(aL=(0.215, 0.76, -0.12), eL=(1, 0.2, -0.6), fL=(0.4, -0.7, -0.7), pL=(-0.6, 0, -0.6), clL=(4, -10), kL=(0, 0, 0), tL=(0, -4, 0), oL=(0,))))),
        (0.20, dict(hip=(0, 0.03, 0.01), hr=(4, 0, 0), sp=(-4, 0, 0), ch=(-6, 0, 0), hd=(-6, 0, 0), **{**up, **both(dict(aL=(0.235, 1.160, 0.080), eL=(1, -0.5, -0.4), fL=(0.5, 1, 0.1), pL=(-0.4, 0.1, 1), clL=(14, 0), gL=(0, 0.6, 0, 0)))})),
        (0.38, dict(hip=(0, 0.03, 0), hr=(-4, 0, 0), sp=(-4, 0, 0), ch=(-4, 0, 0), hd=(2, 0, 0), kL=(0, 0.10, -0.13), tL=(52, -4, 0), kR=(0, 0.17, -0.02), tR=(40, 4, 0), oL=(0,), oR=(0,), **both(dict(aL=(0.335, 1.075, 0.040), eL=(0.3, -1, -0.6), fL=(1, 0.75, 0), pL=(0.5, -1, 0.3), clL=(12, 0), gL=(0, 0.7, 0, 0))))),
        (0.60, dict(hip=(0, 0.02, 0), hr=(4, 0, 0), sp=(2, 0, 0), ch=(0, 0, 0), hd=(6, 0, 0), kL=(0, 0.07, -0.06), tL=(38, -4, 0), kR=(0, 0.10, 0.03), tR=(26, 4, 0), **both(dict(aL=(0.362, 1.010, 0.025), eL=(0.2, -1, -0.7), fL=(1, 0.40, 0), pL=(0.2, -1, 0.1), clL=(10, 0), gL=(0, 0.7, 0, 0))))),
        (0.78, dict(hip=(0, 0.0, 0), hr=(6, 0, 0), sp=(2, 0, 0), hd=(4, 0, 0), kL=(0.01, 0.012, 0.0), tL=(12, -4, 0), kR=(-0.01, 0.012, 0.0), tR=(12, 4, 0), **both(dict(aL=(0.350, 0.930, 0.040), eL=(0.4, -0.8, -0.8), fL=(1, 0.15, 0.2), pL=(0, -1, 0.1))))),
        (0.86, dict(hip=(0, -0.10, -0.01), hr=(16, 0, 0), sp=(8, 0, 0), ch=(2, 0, 0), hd=(-12, 0, 0), kL=(0.01, 0, 0), tL=(0, -4, 0), kR=(-0.01, 0, 0), tR=(0, 4, 0), **both(dict(aL=(0.290, 0.800, 0.070), eL=(1, 0, -0.6), fL=(0.9, -0.3, 0.4), pL=(-0.2, -1, 0), clL=(2, 0), gL=(0.1, 0.4, 0, 0))))),
        (1.0, dict(hip=(0, -0.008, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), **both(dict(aL=(0.20, 0.68, 0.02), eL=(0.45, 0, -1), fL=(0.4, -1, 0.1), pL=(-1, -0.3, 0), clL=(0, 0), gL=(0.25, 0, 0.2, 0))))),
    ]
    add('jump', 1.0, False, keys(1.0, ks))

    # 浮空（第 509 章）| float (chapter 509)
    D = 3.6
    pose = both(dict(aL=(0.225, 0.745, 0.035), eL=(0.7, -0.2, -1), fL=(0.95, -0.45, 0.3), pL=(-0.3, -1, 0.0), gL=(0.12, 0.4, 0, 0)))
    ks = []
    for k in range(4):
        a = k * np.pi / 2
        c, s_ = np.cos(a), np.sin(a)
        ks.append((k * D / 4, dict(
            hip=(0.006 * s_, 0.012 * c, 0), hr=(-3 + c, 2 * s_, 2 * s_), sp=(2, 0, -1.5 * s_), ch=(-3 - c, 0, -1.5 * s_), hd=(2, 0, 2.5 * s_),
            kL=(-0.012, 0.035 + 0.010 * c, -0.045 + 0.012 * s_), tL=(48 + 3 * s_, -5, 0), kR=(0.012, 0.105 + 0.012 * s_, -0.110 + 0.014 * c), tR=(66 + 4 * c, 5, 0),
            aL=(0.225, 0.745 + 0.018 * s_, 0.035 + 0.01 * c), aR=(-0.225, 0.745 + 0.018 * s_, 0.035 - 0.01 * c),
            fL=(0.95, -0.45 + 0.25 * c, 0.3), fR=(-0.95, -0.45 + 0.25 * c, 0.3), clL=(3 + 2 * s_, 0), clR=(3 + 2 * s_, 0))))
    add('float', D, True, keys(D, ks, True, pose))
    # 飞行：身体前倾，腿拖在后面 | flying: leaning forward, legs trailing
    D = 1.8
    ks = []
    for k in range(4):
        a = k * np.pi / 2
        c, s_ = np.cos(a), np.sin(a)
        ks.append((k * D / 4, dict(
            hip=(0.004 * s_, 0.010 * c, 0), hr=(40, 0, 2 * s_), sp=(4, 0, 0), ch=(2, 0, -2 * s_), nk=(-16, 0, 0), hd=(-20, 0, 2 * s_),
            kL=(-0.01, 0.17 + 0.016 * s_, -0.40), tL=(98 + 4 * s_, -4, 0), kR=(0.01, 0.20 - 0.016 * s_, -0.35), tR=(104 - 4 * s_, 4, 0),
            aL=(0.225, 0.715 + 0.012 * c, -0.075), aR=(-0.225, 0.715 + 0.012 * c, -0.075))))
    add('fly', D, True, keys(D, ks, True, both(dict(eL=(0.8, 0.2, -1), fL=(0.75, -0.6, -0.45), pL=(-0.6, -0.5, -0.5), gL=(0.08, 0.35, 0, 0), clL=(2, -10)))))

    # 挥手 | wave
    lh = dict(aL=(0.195, 0.690, 0.030), fL=(0.35, -1, 0.15), pL=(-1, -0.3, 0))
    st = dict(kL=(-0.008, 0, 0), kR=(0.008, 0, 0))
    ks = [(0.0, dict(hip=(0, 0, 0), aR=(-0.20, 0.68, 0.03), eR=(-0.45, 0, -1), fR=(-0.3, -1, 0.1), pR=(1, -0.2, 0), gR=(0.3, 0, 0.2, 0), hd=(0, 0, 0), sp=(0, 0, 0), clR=(0, 0)))]
    for k in range(7):
        sw = (-1) ** k
        ks.append((0.42 + 0.21 * k, dict(hip=(0.010, 0.006 * (k % 2), 0), aR=(-0.262 - 0.026 * sw, 1.128 - 0.006 * sw, 0.075), eR=(-0.7, -1, -0.2), fR=(-0.42 * sw - 0.05, 1, 0.12), pR=(0, -0.1, 1), gR=(0.0, 0.7, -0.1, 0), hd=(-2, 0, 7 + 2 * sw), sp=(-1, 2, 2.5), clR=(16, 4))))
    ks.append((2.2, dict(ks[0][1])))
    add('wave', 2.2, False, keys(2.2, ks, base={**lh, **st}))

    # 要抱抱（第 941、2155 章）| asks for a hug (chapters 941, 2155)
    kl2 = heel(rig, 'L', 30)
    tip = both(dict(kL=kl2[0], tL=kl2[1], oL=kl2[2]))
    flat2 = both(dict(kL=(0, 0, 0), tL=(0, 0, 0), oL=(0,)))
    n0 = both(dict(aL=(0.20, 0.68, 0.03), eL=(0.45, 0, -1), fL=(0.3, -1, 0.1), pL=(-1, -0.2, 0), gL=(0.3, 0, 0.2, 0), clL=(0, 0)))
    op = lambda y, x: both(dict(aL=(x, y - 0.015, 0.248), eL=(0.8, -1, 0), fL=(0.05, 0.35, 1), pL=(-0.60, 0.62, -0.2), gL=(0.02, 0.6, -0.1, 0), clL=(12, 16)))  # noqa: E731
    ks = [
        (0.0, dict(hip=(0, 0, 0), hr=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), sp=(0, 0, 0), **n0, **flat2)),
        (0.30, dict(hip=(0, -0.045, -0.006), hr=(8, 0, 0), ch=(4, 0, 0), hd=(-8, 0, 0), sp=(4, 0, 0), **both(dict(aL=(0.215, 0.74, -0.04), eL=(0.8, 0, -1), fL=(0.5, -0.8, 0), pL=(-0.8, -0.4, 0), gL=(0.2, 0, 0.2, 0), clL=(2, -4))), **flat2)),
        (0.62, dict(hip=(0, 0.022, 0.020), hr=(5, 0, 0), ch=(2, 0, 0), hd=(-13, 0, 4), sp=(3, 0, 0), **op(1.03, 0.145), **tip)),
        (0.95, dict(hip=(0.006, -0.006, 0.010), hr=(6, 0, 1), ch=(3, 0, 0), hd=(-11, 0, -5), sp=(4, 0, 0), **op(0.995, 0.165), **flat2)),
        (1.25, dict(hip=(0, 0.024, 0.020), hr=(5, 0, 0), ch=(2, 0, 0), hd=(-14, 0, 5), sp=(3, 0, 0), **op(1.035, 0.140), **tip)),
        (1.58, dict(hip=(-0.006, -0.006, 0.010), hr=(6, 0, -1), ch=(3, 0, 0), hd=(-11, 0, 6), sp=(4, 0, 0), **op(0.995, 0.165), **flat2)),
        (1.88, dict(hip=(0, 0.024, 0.020), hr=(5, 0, 0), ch=(2, 0, 0), hd=(-14, 0, -4), sp=(3, 0, 0), **op(1.035, 0.140), **tip)),
        (2.25, dict(hip=(0, -0.004, 0.012), hr=(5, 0, 0), ch=(2, 0, 0), hd=(-12, 0, -6), sp=(3, 0, 0), **op(1.01, 0.155), **flat2)),
        (2.75, dict(hip=(0, 0, 0), hr=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), sp=(0, 0, 0), **n0, **flat2)),
    ]
    add('hug', 2.75, False, keys(2.75, ks))

    # 拍胸脯（第 749 章）| pats her chest (chapter 749)
    hipL = dict(aL=(0.140, 0.755, 0.040), eL=(1, 0, -0.35), fL=(-0.75, -0.55, 0.45), pL=(-0.6, 0.1, -0.7), gL=(0.45, 0, 0.3, 0), clL=(3, 0))
    n1 = {k: v for k, v in n0.items()}
    hit = dict(aR=(-0.078, 0.868, 0.128), eR=(-1, -0.45, 0.1), fR=(0.92, 0.25, 0.02), pR=(0, 0, -1), gR=(0.85, 0, 0.7, 0), clR=(4, 8))
    off = dict(aR=(-0.098, 0.880, 0.178), eR=(-1, -0.40, 0.2), fR=(0.90, 0.25, 0.10), pR=(0, 0, -1), gR=(0.85, 0, 0.7, 0), clR=(4, 12))
    pr = lambda c: dict(hip=(0, 0, 0.004), hr=(-2, 0, 0), sp=(-3, 0, 0), ch=(-7 + c, 0, 0), hd=(-7 + c, 0, 3))  # noqa: E731
    ks = [(0.0, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), **n1)), (0.34, {**pr(0), **hipL, **off})]
    for k in range(3):
        ks += [(0.48 + 0.34 * k, {**pr(3), **hipL, **hit}), (0.65 + 0.34 * k, {**pr(0), **hipL, **off})]
    ks += [(1.46, {**pr(2), **hipL, **hit}), (2.05, {**pr(0), **hipL, **hit}), (2.5, dict(ks[0][1]))]
    add('pat', 2.5, False, keys(2.5, ks))

    # 鼓腮吐火（第 590 章）| puffs her cheeks and breathes fire (chapter 590)
    w1 = both(dict(aL=(0.225, 0.755, -0.055), eL=(0.9, 0.1, -0.8), fL=(0.65, -0.65, -0.35), pL=(-0.6, -0.4, -0.5), gL=(0.8, 0, 0.6, 0), clL=(8, -14)))
    w2 = both(dict(aL=(0.205, 0.735, -0.110), eL=(0.9, 0.3, -0.8), fL=(0.45, -0.6, -0.65), pL=(-0.7, -0.3, -0.5), gL=(0.15, 0.5, 0, 0), clL=(4, -14)))
    fr = dict(kL=(0.004, 0, 0.050), kR=(-0.004, 0, -0.065), tL=(0, 0, 0), tR=(0, 12, 0), oR=(0,))
    kr3 = heel(rig, 'R', 26, -0.004, -0.065, 12)
    fr2 = dict(fr, kR=kr3[0], tR=kr3[1], oR=kr3[2])
    f0 = dict(kL=(0, 0, 0), kR=(0, 0, 0), tL=(0, -4, 0), tR=(0, 4, 0), oR=(0,))
    ks = [
        (0.0, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), **n0, **f0)),
        (0.45, dict(hip=(0, -0.012, -0.030), hr=(-6, 0, 0), sp=(-7, 0, 0), ch=(-8, 0, 0), nk=(6, 0, 0), hd=(8, 0, 0), **w1, **fr)),
        (0.90, dict(hip=(0, -0.016, -0.036), hr=(-8, 0, 0), sp=(-9, 0, 0), ch=(-10, 0, 0), nk=(8, 0, 0), hd=(13, 0, 0), **w1, **fr)),
        (1.08, dict(hip=(0, -0.022, 0.030), hr=(13, 0, 0), sp=(9, 0, 0), ch=(9, 0, 0), nk=(-6, 0, 0), hd=(-14, 0, 0), **w2, **fr2)),
        (1.75, dict(hip=(0, -0.024, 0.034), hr=(14, 5, 0), sp=(10, 4, 0), ch=(10, 4, 0), nk=(-6, 0, 0), hd=(-15, 0, 0), **w2, **fr2)),
        (2.45, dict(hip=(0, -0.022, 0.030), hr=(13, -5, 0), sp=(9, -4, 0), ch=(9, -4, 0), nk=(-6, 0, 0), hd=(-14, 0, 0), **w2, **fr2)),
        (3.05, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), **n0, **f0)),
    ]
    add('breath', 3.05, False, keys(3.05, ks))

    # 转圈（第 2447 章）：转动由游戏代码带着整个人转 | twirl (chapter 2447): the turn itself is done by the game
    kt = heel(rig, 'L', 34, -0.030)
    tw = both(dict(aL=(0.262, 0.905, 0.030), eL=(0.4, -1, -0.5), fL=(1, 0.30, 0.1), pL=(0, -1, 0.15), gL=(0.02, 0.6, 0, 0), clL=(9, 0)))
    leg1 = dict(kL=kt[0], tL=kt[1], oL=kt[2], kR=(0.030, 0.110, -0.075), tR=(62, 4, 0), oR=(0,))
    ks = [
        (0.0, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), **n0, **f0, oL=(0,))),
        (0.28, dict(hip=(0, -0.040, 0), hr=(4, -14, 0), sp=(2, -10, 0), ch=(0, -10, 0), hd=(0, 8, 0), **both(dict(aL=(0.20, 0.80, 0.06), eL=(0.8, -0.3, -1), fL=(0.8, -0.3, 0.5), pL=(-0.3, -1, 0), gL=(0.1, 0.3, 0, 0), clL=(2, 0))), **f0, oL=(0,))),
        (0.60, dict(hip=(0.030, 0.022, 0), hr=(0, 0, -2), sp=(-2, 0, 0), ch=(-5, 0, 2), hd=(-5, 0, 6), **tw, **leg1)),
        (1.55, dict(hip=(0.030, 0.022, 0), hr=(0, 0, -2), sp=(-2, 0, 0), ch=(-5, 0, 2), hd=(-5, 0, -6), **tw, **leg1)),
        (1.90, dict(hip=(0.004, -0.045, 0), hr=(9, 6, 0), sp=(5, 4, 0), ch=(2, 4, 0), hd=(-9, -6, 4), **both(dict(aL=(0.245, 0.80, 0.05), eL=(0.8, -0.2, -1), fL=(0.9, -0.2, 0.3), pL=(0, -1, 0), gL=(0.05, 0.5, 0, 0), clL=(2, 0))), **f0, oL=(0,))),
        (2.35, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), **n0, **f0, oL=(0,))),
    ]
    add('spin', 2.35, False, keys(2.35, ks))

    # 赌气背影（第 1436 章）：转身也由游戏代码完成 | sulks with her back turned (chapter 1436)
    cr = dict(aL=(-0.030, 0.842, 0.132), eL=(1, -0.55, 0.1), fL=(-1, 0.12, -0.05), pL=(0, -0.2, -1), gL=(0.35, 0, 0.2, 0), clL=(3, 10), aR=(0.026, 0.812, 0.156), eR=(-1, -0.55, 0.1), fR=(1, 0.18, -0.10), pR=(0, -0.2, -1), gR=(0.35, 0, 0.2, 0), clR=(3, 10))
    tap = lambda a: dict(tR=(-a, 12, 0), kR=(-0.004, 0.0035 * a / 14, 0.004))  # noqa: E731
    ks = [
        (0.0, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), nk=(0, 0, 0), **n0, **tap(0))),
        (0.40, dict(hip=(0, -0.022, 0), hr=(3, 0, 0), sp=(3, 0, 0), ch=(2, 0, 0), hd=(6, 0, 0), nk=(2, 0, 0), **both(dict(aL=(0.17, 0.78, 0.12), eL=(1, -0.2, -0.4), fL=(-0.2, 0.2, 1), pL=(-0.6, -0.6, 0), gL=(0.3, 0, 0.2, 0), clL=(4, 4))), **tap(0))),
        (0.80, dict(hip=(0.010, -0.004, 0), hr=(0, 0, -2), sp=(2, 0, 1), ch=(3, 0, 1), hd=(10, 0, -3), nk=(3, 0, 0), **cr, **tap(0))),
        (1.10, dict(**tap(16))), (1.25, dict(**tap(0))), (1.45, dict(**tap(16))), (1.60, dict(**tap(0))), (1.80, dict(**tap(16))), (1.95, dict(**tap(0))),
        (2.00, dict(hip=(0.011, -0.004, 0), hr=(0, 0, -2), sp=(2, 0, 1), ch=(5, 0, 1), hd=(12, 0, -4), nk=(4, 0, 0), **cr)),
        (2.45, dict(hip=(0.011, -0.002, 0), hr=(0, 6, -2), sp=(0, 8, 1), ch=(1, 12, 1), hd=(-2, 34, -5), nk=(0, 24, 0), **cr)),
        (3.15, dict(hip=(0.011, -0.002, 0), hr=(0, 6, -2), sp=(0, 8, 1), ch=(1, 12, 1), hd=(-1, 35, -7), nk=(0, 24, 0), **cr)),
        (3.45, dict(hip=(0.010, -0.006, 0), hr=(0, 0, -2), sp=(3, 0, 1), ch=(5, 0, 1), hd=(11, -5, -3), nk=(4, -3, 0), **cr)),
        (4.10, dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(0, 0, 0), ch=(0, 0, 0), hd=(0, 0, 0), nk=(0, 0, 0), **n0, **tap(0))),
    ]
    add('sulk', 4.1, False, keys(4.1, ks))

    # 跳舞：八拍一循环 | dance: an eight-beat loop
    b = 0.46
    D = 8 * b
    ks = []
    for k in range(8):
        s_ = 1 if (k // 2) % 2 == 0 else -1
        on = k % 2 == 0
        hi = both(dict(eL=(1, -0.6, -0.2), clL=(12, 0), gL=(0, 0.6, 0, 0)))
        if k < 4:  # 左右踏步，双手举高摆动 | step-touch with both arms waving overhead
            p = dict(hip=(0.040 * s_, -0.030 if on else 0.004, 0), hr=(0, -6 * s_, -5 * s_ if on else 1 * s_), sp=(0, 4 * s_, 4 * s_), ch=(-4, 4 * s_, 5 * s_), hd=(-2, 0, -9 * s_ if on else -3 * s_), **hi)
            for d, sg in (('L', 1), ('R', -1)):
                p['a' + d] = (0.175 * sg + 0.050 * s_, 1.150 + (0.03 if on else 0), 0.045)
                p['f' + d] = (0.30 * sg + 0.55 * s_, 1, 0.1)
                p['p' + d] = (0, -0.1, 1)
            free, kept = ('R', 'L') if s_ > 0 else ('L', 'R')
            sg = 1 if kept == 'L' else -1
            p['k' + kept], p['t' + kept], p['o' + kept] = (0.040 * sg, 0, 0), (0, 4 * sg, 0), (0,)
            q = heel(rig, free, 36, 0.045 * sg, -0.012, -4 * sg) if on else heel(rig, free, 12, 0.0, 0, -4 * sg)
            p['k' + free], p['t' + free], p['o' + free] = q
        else:  # 手在脸颊旁边比花，左右扭 | hands by the cheeks like a flower, hips swaying
            s_ = 1 if k % 2 == 0 else -1
            p = dict(hip=(0.026 * s_, -0.022 if on else -0.012, 0), hr=(2, 5 * s_, -6 * s_), sp=(0, -4 * s_, 5 * s_), ch=(0, -4 * s_, 4 * s_), hd=(1, 0, 8 * s_), **both(dict(aL=(0.082, 0.968, 0.150), eL=(0.9, -1, 0.2), fL=(0.50, 1, 0.10), pL=(-0.55, 0.5, 0.65), gL=(0.10, 0.6, 0.0, 0), clL=(6, 6))))
            for d, sg in (('L', 1), ('R', -1)):
                q = heel(rig, d, 20 if sg != s_ else 2, 0.012 * sg, 0, 4 * sg)
                p['k' + d], p['t' + d], p['o' + d] = q
        ks.append((k * b, p))
    add('dance', D, True, keys(D, ks, True))
    return C


def write(g, sk, ids, P):
    """把动作写进 GLB | write every clip into the GLB."""
    rig = Rig(sk, P)
    out = []
    names = rig.anim
    for name, (dur, loop, f) in clips(rig).items():
        n = int(round(dur * FPS)) + 1
        t = np.linspace(0, dur, n)
        Q = np.zeros((n, len(names), 4))
        T = np.zeros((n, 3))
        for k, x in enumerate(t):
            p = f(x if not (loop and k == n - 1) else 0.0)
            q, h = rig.solve({a: np.asarray(b, float) for a, b in p.items()})
            Q[k] = [q[a] for a in names]
            T[k] = h - rig.X['root'] * 0
        for k in range(1, n):  # 四元数保持连续 | keep quaternions continuous
            Q[k] *= np.where((Q[k] * Q[k - 1]).sum(1) < 0, -1, 1)[:, None]
        ti = g.acc(t, 'f4', mm=True)
        a = dict(name=name, samplers=[], channels=[])
        for j, b in enumerate(names):
            v = Q[:, j]
            if np.abs(v - v[0]).max() < 1e-5:
                a['samplers'].append(dict(input=g.acc(t[:1], 'f4', mm=True), output=g.acc(v[:1], 'f4')))
            else:
                a['samplers'].append(dict(input=ti, output=g.acc(v, 'f4')))
            a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=ids[b], path='rotation')))
        a['samplers'].append(dict(input=ti, output=g.acc(T - P[ids['root']], 'f4')))
        a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=ids['hips'], path='translation')))
        a['extras'] = dict(loop=loop)
        out.append(a)
    g.j['animations'] = out
    print('clips:', ', '.join(f"{n} {c[0]:.2f}s" for n, c in clips(rig).items()))
