"""六种画风：同一个小炎姬，六套画法 | Six ways of drawing the same Xiao Yanji."""

import sys
import tempfile
import time

import cv2
import numpy as np

import face
from mesh import K, norm
from paint import VIEWS, edges, fat, hx, load, mix, nearmat, ramp, ring, scene, ss, tex
from raster import OUT, raster

VIEWS = dict(VIEWS, chibi=((0, -14, 0.10), (0, 0, -0.26), 13.6), main=((0, -13, -0.05), (0.02, 0, -0.20), 13.4))


def noise(H, W, cell, seed, oct=3):
    R = np.random.RandomState(seed)
    o = np.zeros((H, W), 'f4')
    a = 1.0
    t = 0
    for i in range(oct):
        c = max(1.5, cell / 2**i)
        o += a * cv2.resize(R.rand(int(H / c) + 3, int(W / c) + 3).astype('f4'), (W, H), interpolation=cv2.INTER_CUBIC)
        t += a
        a *= 0.55
    return (o / t - 0.5) * 2


def blur(a, s):
    if s < 5:
        return cv2.GaussianBlur(a, (0, 0), s)
    f = max(1, int(s / 3))
    h, w = a.shape[:2]
    q = cv2.resize(a, (max(1, w // f), max(1, h // f)), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(q, (0, 0), s / f), (w, h), interpolation=cv2.INTER_LINEAR)


def rd(p, W, H):
    im = cv2.imread(str(OUT / p), -1)
    im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype('f4') / 255
    return im[..., [2, 1, 0] + ([3] if im.shape[2] == 4 else [])]


def back(name, W, H, view, col=(0.62, 0.50, 0.60)):
    """背景；全身图在脚下加影子 | backdrop, with a contact shadow for full-body views."""
    b = rd(f'bg/{name}.png', W, H)
    if view == 'full':
        y, x = np.mgrid[0:H, 0:W].astype('f4')
        b = b * (
            1
            - ss(1.15, 0.35, np.hypot((x / W - 0.505) / 0.13, (y / H - 0.863) / 0.016))[..., None] * (1 - np.array(col))
        )
    return b


PAL = dict(
    tv=dict(
        skin=('#ffeadb', '#f6bda8'),
        white=('#fffdf8', '#cbc2de'),
        gold=('#ffcf5e', '#d98a34'),
        shoe=('#8a2a2c', '#571623'),
        sock=('#fffdfa', '#c9c0dc'),
        ribbon=('#b81f32', '#7c1230'),
        core=('#ffe083', '#f0a040'),
        dress=('#dc3531', '#a01c30'),
        inner=('#8c1f2c', '#6d1626'),
        hair=(
            [(0, '#d8372c'), (0.35, '#e8452e'), (0.62, '#f56a34'), (0.85, '#ffa647'), (1, '#ffd876')],
            [(0, '#a01d30'), (0.35, '#b42632'), (0.62, '#cf3f30'), (0.85, '#ee7434'), (1, '#ffb050')],
        ),
        fl=(
            [(0, '#c3142e'), (0.35, '#ee3b34'), (0.8, '#ff6248'), (1, '#ff9a5e')],
            [(0, '#8e0c2a'), (0.35, '#c0222f'), (0.8, '#de3f3a'), (1, '#f0703f')],
        ),
        ins=[(0, '#6d1428'), (0.5, '#7d1a2a'), (0.8, '#b23a2c'), (1, '#e08036')],
        hl='#ffcfae',
        hem=[(0, '#ff9a4a'), (0.5, '#ffb858'), (1, '#ffe08a')],
        pleat='#a81f31',
    ),
    retro=dict(
        skin=('#fbdcc0', '#dd9a7c'),
        white=('#f6efe0', '#a99cb8'),
        gold=('#eec05a', '#a8682c'),
        shoe=('#7a2430', '#431226'),
        sock=('#f6f0e4', '#a99cb8'),
        ribbon=('#96203c', '#561030'),
        core=('#f8d878', '#cf8a38'),
        dress=('#c03038', '#741a36'),
        inner=('#701a30', '#4a1028'),
        hair=(
            [(0, '#c02c34'), (0.40, '#d03a34'), (0.66, '#dd5c38'), (0.88, '#ee9448'), (1, '#f8c468')],
            [(0, '#721432'), (0.40, '#821c34'), (0.66, '#9c3034'), (0.88, '#c0583a'), (1, '#dc8a44')],
        ),
        fl=(
            [(0, '#a01434'), (0.35, '#d03440'), (0.8, '#ec5c50'), (1, '#f08c68')],
            [(0, '#640c2c'), (0.35, '#8c1c36'), (0.8, '#ac3440'), (1, '#c45c48')],
        ),
        ins=[(0, '#4c1030'), (0.5, '#58142e'), (0.8, '#843034'), (1, '#b8643c')],
        hl='#ffe6cc',
        hem=[(0, '#e89048'), (1, '#f4cc78')],
        pleat='#74183a',
    ),
    water=dict(
        skin=('#fdeadd', '#f7cdb9'),
        white=('#fffdf9', '#dbe0ea'),
        gold=('#f9cf74', '#e5a552'),
        shoe=('#a5544a', '#7c3a40'),
        sock=('#fffdf9', '#dbe0ea'),
        ribbon=('#cc4a48', '#a63642'),
        core=('#fbd97c', '#f0b356'),
        dress=('#ea7060', '#d2524e'),
        inner=('#b8504a', '#9c4044'),
        hair=(
            [(0, '#e2664c'), (0.4, '#ee7c52'), (0.7, '#f79c60'), (1, '#fbd088')],
            [(0, '#c64e46'), (0.4, '#d8604a'), (0.7, '#ea8152'), (1, '#f5b36c')],
        ),
        fl=([(0, '#d8483e'), (0.5, '#ee6e58'), (1, '#f9a47c')], [(0, '#bc3a3c'), (0.5, '#d8584c'), (1, '#ee8a68')]),
        ins=[(0, '#ac4444'), (0.6, '#c25c4a'), (1, '#eea062')],
        hl='#fff0de',
        hem=[(0, '#fbbc70'), (1, '#fde0a0')],
        pleat='#cf4f4c',
    ),
)
PAL['chibi'] = dict(PAL['tv'], skin=('#fff0e2', '#fbcab2'), dress=('#ea3f38', '#c02a38'), hl='#ffe0c0')


def prep(view, W, H, pal, L, fc, SS=2, pkl='scene.pkl', soft=1.2, fl=(-0.30, -1, 0.15), face_shadow=1, pleat=0):
    """公共部分：几何、明暗、底色、五官贴图 | shared geometry, light, flat colours and face art."""
    L = norm(np.array(L, float))
    D, C, G, F = scene(VIEWS[view], W * SS, H * SS, L, pkl=pkl)
    k, n = G['k'], G['n']
    px = H * SS / 3200
    X = dict(D=D, C=C, G=G, F=F, k=k, n=n, L=L, px=px, W=W, H=H, SS=SS, fg=k > 0)
    is_ = lambda *a: np.isin(k, [K[x] for x in a])
    X['is'] = is_
    with tempfile.TemporaryDirectory() as tmp:
        art = {k: f'{tmp}/{k}.png' for k in ('all', 'eb')}
        raster([dict(width=4096, height=4096, svg=face.svg(fc, k), out=p) for k, p in art.items()])
        X['A'], X['B'] = load(art['all']), load(art['eb'])
    q = PAL[pal]
    b = np.ones(k.shape + (3,), 'f4')
    s = np.ones_like(b)
    names = np.array(D['names'])
    for x in ('skin', 'white', 'gold', 'shoe', 'sock', 'ribbon', 'core', 'dress', 'inner'):
        m = is_(x, 'face') if x == 'skin' else is_(x)
        b[m] = hx(q[x][0])
        s[m] = hx(q[x][1])
    h = is_('hair')
    f = is_('flower', 'flame')
    T, S = G['t'], G['s']
    b[h] = ramp(T[h], q['hair'][0])
    s[h] = ramp(T[h], q['hair'][1])
    b[f] = ramp(T[f], q['fl'][0])
    s[f] = ramp(T[f], q['fl'][1])
    ra = G['w'][..., :2] - np.array([0, 0.02], 'f4')
    ra = ra / np.maximum(np.linalg.norm(ra, axis=-1, keepdims=True), 1e-6)
    ins = h & ((n[..., :2] * ra).sum(-1) < -0.02) & (G['w'][..., 1] > 0)
    b[ins] = s[ins] = ramp(T[ins], q['ins'])
    sk = is_('dress') & (names == 'skirt')[G['p']]
    wp = (1 - ss(-1.02, -0.25, S) * 1.0) * pleat * 0.85 if pleat else (S < -0.60) * 1.0
    wp = np.where(sk, wp, 0).astype('f4')
    b = mix(b, np.broadcast_to(hx(q['pleat']), b.shape), wp)
    s = mix(s, np.broadcast_to(hx(q['pleat']) * 0.86, b.shape), wp)
    hm = sk & (T > 0.985 - 0.17 * np.clip(S * 0.5 + 0.5, 0, 1) ** 1.6 - 0.03)
    c = ramp((T[hm] - 0.8) / 0.2, q['hem'])
    b[hm] = c
    s[hm] = c * np.array([0.86, 0.74, 0.70])
    co = (names == 'collar')[G['p']] & (G['t'] > 0.78) & (G['t'] < 0.90)
    b[co] = hx(q['ribbon'][0])
    s[co] = hx(q['ribbon'][1])
    gl = (
        sk
        & ~hm
        & (T > 0.985 - 0.17 * np.clip(S * 0.5 + 0.5, 0, 1) ** 1.6 - 0.055)
        & (T < 0.985 - 0.17 * np.clip(S * 0.5 + 0.5, 0, 1) ** 1.6 - 0.040)
    )
    b[gl] = hx(q['gold'][0])
    s[gl] = hx(q['gold'][1])
    fm = is_('face')
    lit = ss(0.02, 0.07, n @ L.astype('f4')) * G['sh']
    lf = norm(np.array(fl, float)).astype('f4')
    lit[fm] = ss(0.10, 0.16, n[fm] @ lf) * (1 - face_shadow * (1 - G['sh'][fm]))
    X.update(
        b=b,
        s=s,
        h=h,
        f=f,
        ins=ins,
        sk=sk,
        hm=hm,
        fm=fm,
        lit=cv2.GaussianBlur(lit.astype('f4'), (0, 0), soft * px),
        q=q,
        hh=h & (G['l'][..., 2] > 0.3),
    )
    return X


def put_face(X, im, dim=0.93):
    a = tex(X['A'], X['F']['uv'], X['fm'])
    return im * (1 - a[..., 3:]) + a[..., :3] * (dim + (1 - dim) * X['lit'][..., None])


def through(X, im, op=0.55):
    vis = (X['F']['k'] > 0) & X['h'] & (X['G']['d'] > X['F']['d'] - 0.45)
    a = tex(X['B'], X['F']['uv'], vis) * op
    return im * (1 - a[..., 3:]) + a[..., :3]


def strands(X, im, spec=((0.38, 0.035), (-0.30, 0.03), (-0.62, 0.025)), op=0.55, k=0.86):
    G = X['G']
    for c, w in spec:
        st = X['h'] * (1 - ss(w * 0.4, w, np.abs(G['s'] - c))) * ss(0.25, 0.5, np.abs(G['t'] - 0.45) + 0.12)
        im = mix(im, X['s'] * k, st * op)
    return im


def alpha(X, E, grow=0):
    a = (X['fg'] | (E[3] > 0)).astype('u1')
    a = cv2.dilate(a, np.ones((grow * 2 + 1,) * 2, 'u1')) if grow else a
    return cv2.GaussianBlur(a.astype('f4'), (0, 0), 0.8)


def down(X, im, al):
    o = np.dstack([np.clip(im, 0, 1), al])
    return cv2.resize(o, (X['W'], X['H']), interpolation=cv2.INTER_AREA)


def over(bg, o):
    return bg * (1 - o[..., 3:]) + o[..., :3] * o[..., 3:]


def bloom(im, th=0.8, s=18, k=0.35):
    b = np.clip(im - th, 0, 1) / (1 - th)
    return 1 - (1 - im) * (1 - np.clip(blur(b, s) * k, 0, 1))


def save(im, p):
    cv2.imwrite(
        p,
        (np.clip(im, 0, 1)[..., ::-1] * 255 + 0.5).astype('u1'),
        [cv2.IMWRITE_JPEG_QUALITY, 94] if p.endswith('jpg') else [],
    )


def s1_tv(W, H, view='main'):
    """① 电视动画（赛璐璐）| TV-anime cel."""
    X = prep(view, W, H, 'tv', (-0.42, -0.80, 0.62), {})
    G, px, s = X['G'], X['px'], X['s']
    im = mix(s, X['b'], X['lit'])
    r, _ = ring(G, 36, 45)
    im = mix(im, np.broadcast_to(hx(X['q']['hl']), im.shape), r * X['hh'] * np.where(G['sh'] > 0.5, 1, 0.35) * 0.85)
    im = put_face(X, strands(X, im))
    E = edges(G)
    nm = nearmat(G, s, 6 * px)
    lc = nm * np.array([0.42, 0.30, 0.38])
    lw = 2.5 * px
    im = mix(im, nm * np.array([0.62, 0.5, 0.55]), fat(E[1], lw * 0.62) * 0.95)
    im = mix(im, lc, fat(E[2], lw * 0.6) * 0.9)
    im = mix(im, lc, fat(E[0], lw))
    im = mix(im, lc * 0.8, fat(E[3], lw * 1.25))
    im = through(X, im)
    o = down(X, im, alpha(X, E))
    bg = cv2.GaussianBlur(back('street', W, H, view), (0, 0), 3 * W / 1500)
    fl = rd('bg/fl_std.png', W, H)
    o[..., :3] *= np.array([1.0, 0.985, 0.97])
    r = over(bg, o)
    r = over(r, fl)
    return bloom(r, 0.86, 16 * W / 1500, 0.25)


def s2_novel(W, H, view='main'):
    """② 轻小说插画（厚涂）| soft-painted light-novel illustration."""
    fc = dict(
        lash='#4a1a20',
        brow='#a8442e',
        rim='#3a0d18',
        iris=[(0, '#2a0812'), (0.35, '#7a1a22'), (0.7, '#dd5a2a'), (1, '#ffbf5a')],
        glow='#ffe07a',
        blush='#ff6a5c',
        bl=0.55,
        hatch=0,
        ml='#a03a34',
        fold='#c27860',
        low='#c07a6a',
        ls=0.42,
    )
    X = prep(view, W, H, 'tv', (-0.45, -0.70, 0.66), fc, soft=7, pleat=1)
    G, px, n, h = X['G'], X['px'], X['n'], X['h']
    nl = n @ X['L'].astype('f4')
    d = np.where(X['fg'], np.minimum(G['d'], 40), 40).astype('f4')
    sh = blur(G['sh'], 5 * px)
    lit = ss(-0.35, 0.85, nl) * (0.30 + 0.70 * sh)
    lit[X['fm']] = (0.55 + 0.45 * X['lit'])[X['fm']] * (0.92 + 0.08 * ss(-0.2, 0.8, nl)[X['fm']])
    ao = np.clip((d - blur(d, 26 * px)) * 2.6, 0, 1) * X['fg']
    im = mix(
        X['s'] * np.where(X['is']('skin')[..., None], np.array([0.97, 0.90, 0.93]), np.array([0.86, 0.78, 0.92])),
        X['b'],
        np.clip(lit * 1.15, 0, 1),
    )
    im = mix(im, im * np.array([0.62, 0.44, 0.56]), ao * 0.75)
    # 发丝：沿发束的细密明暗 | fine strands along each lock
    R = np.random.RandomState(2)
    nt = cv2.GaussianBlur(R.rand(64, 1024).astype('f4'), (0, 0), sigmaX=1.6, sigmaY=6)
    nt = (nt - nt.mean()) / nt.std()
    u = ((G['s'] * 0.5 + 0.5) * 150 + (G['p'] % 61) * 14) % 1023
    v = np.clip(G['t'], 0, 1) * 50 + (G['p'] % 7)
    N = cv2.remap(nt, u.astype('f4'), v.astype('f4'), cv2.INTER_LINEAR)
    im = mix(im, im * (1 + N[..., None] * np.array([0.10, 0.15, 0.13], 'f4')), h.astype('f4'))
    r, el = ring(G, 30, 50, amp=5)
    hl = (
        np.exp(-(((el - 41 - N * 1.8) / 5.5) ** 2))
        * X['hh']
        * np.clip(1 - np.abs(G['s']) ** 2 * 0.5, 0, 1)
        * (0.35 + 0.65 * sh)
    )
    im = 1 - (1 - im) * (1 - hl[..., None] * np.array([0.62, 0.46, 0.36]))
    im = put_face(X, im, 0.85)
    vd = -(n @ X['C']['f'].astype('f4'))
    rim = np.clip(1 - vd, 0, 1) ** 3 * ss(-0.2, 0.5, n[..., 0]) * X['fg']
    im = 1 - (1 - im) * (1 - rim[..., None] * np.array([0.95, 0.72, 0.46]))
    E = edges(G)
    nm = nearmat(G, X['s'], 6 * px) * np.array([0.60, 0.42, 0.46])
    lw = 1.5 * px
    im = mix(im, nm, fat(E[1], lw * 0.5) * 0.55)
    im = mix(im, nm, fat(E[0], lw) * 0.70)
    im = mix(im, nm, fat(E[2], lw * 0.6) * 0.55)
    im = mix(im, nm, fat(E[3], lw) * 0.65)
    im = through(X, im, 0.5)
    o = down(X, im, alpha(X, E))
    # 笔触 | brush feel, keeping the face crisp
    st = cv2.GaussianBlur(
        np.random.RandomState(6).rand(H, W).astype('f4'), (0, 0), sigmaX=2.2 * W / 1500, sigmaY=26 * W / 1500
    )
    st = (st - st.mean()) / st.std()
    hu = noise(H, W, 170 * W / 1500, 17)
    c = o[..., :3]
    fmask = cv2.resize(X['fm'].astype('f4'), (W, H), interpolation=cv2.INTER_AREA)
    kz = kuwahara(c, max(2, int(3 * W / 1500)))
    o[..., :3] = mix(kz, c, np.clip(cv2.GaussianBlur(fmask, (0, 0), 3) * 1.2 + 0.25, 0, 1))
    o[..., :3] *= (
        1
        + ((st * 0.024)[..., None] + hu[..., None] * np.array([0.10, 0.20, 0.10]))
        * np.clip(1 - fmask * 1.5, 0, 1)[..., None]
    )
    bg = back('bokeh', W, H, view)
    g = np.mgrid[0:H, 0:W].astype('f4')
    warm = np.exp(-(((g[1] / W - 0.15) / 0.55) ** 2 + ((g[0] / H - 0.08) / 0.45) ** 2))
    r = over(bg, o)
    fl = rd('bg/fl_soft.png', W, H)
    r = 1 - (1 - r) * (1 - blur(fl[..., :3] * fl[..., 3:], 30 * W / 1500) * 0.9)
    r = over(r, fl)
    r = 1 - (1 - r) * (1 - warm[..., None] * np.array([0.26, 0.20, 0.10]))
    r = bloom(r, 0.72, 26 * W / 1500, 0.42)
    return np.clip((r - 0.5) * 1.05 + 0.5, 0, 1)


def kuwahara(a, r):
    """平滑加权的笔触滤镜 | smoothly weighted Kuwahara brush filter."""
    H0, W0 = a.shape[:2]
    a = cv2.copyMakeBorder(a, 2 * r, 2 * r, 2 * r, 2 * r, cv2.BORDER_REPLICATE)
    k = 2 * r + 1
    m = cv2.GaussianBlur(a, (k, k), r * 0.6)
    v = np.maximum(cv2.GaussianBlur(a * a, (k, k), r * 0.6) - m * m, 0).sum(-1)
    o = r
    num = np.zeros_like(a)
    den = np.zeros(v.shape, 'f4')
    for an in np.arange(8) * np.pi / 4:
        q = (int(round(o * np.sin(an))), int(round(o * np.cos(an))))
        w = 1 / (1e-4 + np.roll(v, q, (0, 1))) ** 3
        num += np.roll(m, q, (0, 1)) * w[..., None]
        den += w
    return (num / den[..., None])[2 * r : 2 * r + H0, 2 * r : 2 * r + W0]


def s3_retro(W, H, view='main'):
    """③ 九十年代复古 | 1990s hand-inked cel."""
    fc = dict(
        kind='retro',
        ex=176,
        ey=640,
        ew=1.10,
        eh=1.06,
        tilt=4,
        look=6,
        lash='#2a1018',
        rim='#2a0a16',
        iris=[(0, '#2c0a18'), (0.45, '#7a1c2a'), (0.8, '#cc5630'), (1, '#f0a050')],
        pupil='#14040c',
        low='#5a2430',
        fold='#8c4a44',
        brow='#6e1c2c',
        blush='#e8705c',
        bl=0.40,
        nose='#b0604c',
        ml='#6e2028',
        by=468,
    )
    X = prep(view, W, H, 'retro', (-0.55, -0.62, 0.60), fc, soft=0.9, fl=(-0.55, -1, 0.20))
    G, px, s = X['G'], X['px'], X['s']
    im = mix(s, X['b'], X['lit'])
    r, _ = ring(G, 30, 45, amp=16)
    r2, _ = ring(G, 26, 28.5, amp=16)
    im = mix(im, np.broadcast_to(hx(X['q']['hl']), im.shape), np.clip(r + r2, 0, 1) * X['hh'] * 0.95)
    im = put_face(X, strands(X, im, ((0.45, 0.05), (0.05, 0.035), (-0.45, 0.05)), 0.9, 0.75), 0.9)
    E = edges(G, zs=0.009)
    lc = np.broadcast_to(hx('#2a1019'), im.shape)
    lw = 3.3 * px
    im = mix(im, lc, fat(E[1], lw * 0.62))
    im = mix(im, lc, fat(E[2], lw * 0.65))
    im = mix(im, lc, fat(E[0], lw))
    im = mix(im, lc, fat(E[3], lw * 1.2))
    im = through(X, im, 0.35)
    o = down(X, im, alpha(X, E))
    r = over(over(back('shoujo', W, H, view), o), rd('bg/fl_deep.png', W, H))
    # 胶片味：柔光、偏色、颗粒 | film look: diffusion, colour shift, grain
    k = W / 1500
    r = cv2.GaussianBlur(r, (0, 0), 1.0 * k)
    r = 1 - (1 - r) * (1 - blur(r, 22 * k) ** 2 * 0.22)
    j = int(round(2 * k))
    r[:, j:, 0] = r[:, : -j or None, 0].copy()
    r[:, : -j or None, 2] = r[:, j:, 2].copy()
    g = np.random.RandomState(1).normal(0, 1, (H, W)).astype('f4')
    r = r * np.array([1.0, 0.965, 0.90]) + 0.022 + cv2.GaussianBlur(g, (0, 0), 0.8)[..., None] * 0.045
    y, x = np.mgrid[0:H, 0:W].astype('f4')
    return r * (1 - 0.22 * (((x / W - 0.5) / 0.62) ** 2 + ((y / H - 0.5) / 0.72) ** 2))[..., None]


def s4_water(W, H, view='main'):
    """④ 水彩绘本 | watercolour picture book."""
    fc = dict(
        kind='soft',
        ex=172,
        ey=650,
        ew=1.02,
        eh=1.0,
        lash='#5a2a2a',
        brow='#b8604a',
        by=505,
        blush='#f58a74',
        bl=0.75,
        hatch=0,
        nose='#d88a74',
        ml='#a04a40',
    )
    X = prep(view, W, H, 'water', (-0.42, -0.78, 0.62), fc, soft=5, face_shadow=0.55, pleat=1.1)
    G, px = X['G'], X['px']
    HH, WW = X['k'].shape
    im = mix(X['s'], X['b'], X['lit'])
    r, _ = ring(G, 35, 44)
    im = mix(im, np.broadcast_to(hx(X['q']['hl']), im.shape), blur(r * X['hh'], 3 * px) * 0.7)
    im = mix(np.ones_like(im), im, np.where(X['fg'], 1.0, 0.0).astype('f4'))
    wob = np.stack([noise(HH, WW, 90 * px, 1), noise(HH, WW, 90 * px, 2)], -1) * 7 * px
    yy, xx = np.mgrid[0:HH, 0:WW].astype('f4')
    mp = (xx + wob[..., 0], yy + wob[..., 1])
    al = cv2.remap(X['fg'].astype('f4'), *mp, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    im = cv2.remap(im, *mp, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    fine = cv2.GaussianBlur(im, (0, 0), 2.2 * px)
    edge = np.clip(np.abs(blur(im, 9 * px) - fine).max(-1) * 2.2, 0, 1) * 1.0
    den = (
        1
        + 0.42 * noise(HH, WW, 260 * px, 5)
        + 0.18 * noise(HH, WW, 40 * px, 6)
        + 0.10 * noise(HH, WW, 3.2 * px, 7, 1)
        + edge * 0.9
    )
    im = np.clip(fine, 0.02, 1) ** np.clip(den, 0.35, 2.4)[..., None]
    bl = noise(HH, WW, 340 * px, 9)
    im = mix(im, 1 - (1 - im) * 0.72, ss(0.25, 0.7, bl) * 0.8)
    X['lit'] = np.ones_like(X['lit'])
    a = tex(X['A'], X['F']['uv'], X['fm'])
    pg = np.clip(1 + 0.10 * noise(HH, WW, 6 * px, 11), 0.8, 1.1)[..., None]
    im = im * (1 - a[..., 3:] * 0.96) + a[..., :3] * 0.96 * pg
    E = edges(G)
    gr = np.clip(0.72 + 0.55 * noise(HH, WW, 5 * px, 13, 2) + 0.35 * noise(HH, WW, 120 * px, 14, 1), 0, 1)
    nm = nearmat(G, X['s'], 6 * px)
    pc = nm * np.array([0.50, 0.40, 0.42]) + 0.05
    lw = 1.8 * px
    w2 = np.stack([noise(HH, WW, 50 * px, 21), noise(HH, WW, 50 * px, 22)], -1) * 2.2 * px
    for i, (kw, op) in {1: (0.55, 0.75), 2: (0.6, 0.75), 0: (1.0, 0.95), 3: (1.05, 0.95)}.items():
        ln = cv2.remap(fat(E[i], lw * kw), xx + w2[..., 0], yy + w2[..., 1], cv2.INTER_LINEAR)
        im = mix(im, pc, ln * op * gr)
    im = through(X, im, 0.6)
    al = np.maximum(al, fat(E[3], lw) * gr)
    o = down(X, im, cv2.GaussianBlur(al, (0, 0), 1.2))
    bg = back('paper', W, H, view, (0.80, 0.74, 0.74))
    d = 1 + 0.55 * noise(H, W, 220 * W / 1500, 31) + 0.12 * noise(H, W, 5, 32, 1)
    e = np.clip(np.abs(blur(bg, 7 * W / 1500) - bg).max(-1) * 3, 0, 1)
    bg = np.clip(bg, 0.02, 1) ** np.clip(d + e * 1.6, 0.2, 3)[..., None]
    fl = rd('bg/fl_pale.png', W, H)
    r = over(bg, o)
    r = over(r, fl * np.array([1, 1, 1, 0.85]))
    p = noise(H, W, 3.0 * W / 1500, 41, 2)
    gy, gx = np.gradient(cv2.GaussianBlur(p, (0, 0), 0.8))
    return np.clip(r * hx('#fffaf0') * (1 + (gx + gy)[..., None] * 0.12), 0, 1)


def s5_game(W, H, view='main'):
    """⑤ 三渲二游戏 | cel-shaded 3D game look."""
    fc = dict(
        lash='#3a1218',
        rim='#2a0812',
        iris=[(0, '#1e0610'), (0.40, '#6e1420'), (0.72, '#d8482a'), (1, '#ffb04a')],
        glow='#ffd86a',
        blush='#ff7a64',
        bl=0.38,
        hatch=0,
        brow='#9a3a2c',
        fold='#c08068',
        ls=0.36,
        low='#b8705e',
    )
    X = prep(view, W, H, 'tv', (-0.40, -0.72, 0.66), fc, soft=2.6, pleat=0.8)
    G, px, n = X['G'], X['px'], X['n']
    Lf = X['L'].astype('f4')
    nl = n @ Lf
    V = -X['C']['f'].astype('f4')
    Hv = norm(Lf + V)
    nh = np.clip(n @ Hv, 0, 1)
    lit = ss(-0.06, 0.30, nl) * blur(G['sh'], 2.4 * px)
    lit[X['fm']] = X['lit'][X['fm']]
    im = mix(X['s'], X['b'], lit)
    band = lit * (1 - lit) * 4
    im = im * (1 + band[..., None] * np.array([0.10, -0.03, -0.05]))
    form = 0.90 + 0.16 * ss(-0.4, 1, nl)
    im = im * np.where(X['fm'], 1, form)[..., None]
    is_ = X['is']
    cl = is_('dress', 'ribbon')
    im += ((nh**26) * 0.20 * cl * lit)[..., None] * np.array([1, 0.75, 0.6])
    im += (
        np.where(is_('gold', 'core'), ss(0.80, 0.97, nh) * 0.6, 0) + np.where(is_('shoe'), ss(0.86, 0.97, nh) * 0.55, 0)
    )[..., None] * np.array([1, 0.95, 0.85])
    im = im * np.where(is_('gold'), 0.72 + 0.5 * ss(-0.1, 0.7, n[..., 2]), 1)[..., None]
    r, el = ring(G, 34, 47, amp=9)
    hl = r * X['hh'] * (0.25 + 0.75 * G['sh'])
    im = 1 - (1 - im) * (
        1 - (blur(hl, 2.0 * px) * np.clip(1.15 - np.abs(el - 40) / 9, 0, 1))[..., None] * np.array([0.62, 0.46, 0.34])
    )
    im = put_face(X, strands(X, im, op=0.35), 0.9)
    # 屏幕空间边缘光 | screen-space rim light
    d = np.where(X['fg'], G['d'], 60).astype('f4')
    o_ = int(7 * px)
    rm = np.maximum(np.roll(d, (o_ // 2, -o_), (0, 1)) - d, np.roll(d, (o_ // 2, o_), (0, 1)) - d) > 0.22
    rm = cv2.GaussianBlur((rm & X['fg']).astype('f4'), (0, 0), 1.1 * px) * ss(-0.1, 0.5, n[..., 2] + 0.35)
    im = 1 - (1 - im) * (1 - rm[..., None] * np.array([0.62, 0.50, 0.34]) * 0.85)
    gz = np.clip((G['w'][..., 2] + 2.2) / 2.4, 0, 1)
    im = im * (0.80 + 0.20 * gz)[..., None]
    E = edges(G)
    nm = nearmat(G, X['s'], 5 * px) * np.array([0.46, 0.32, 0.38])
    lw = 1.35 * px
    im = mix(im, nm, fat(E[1], lw * 0.5) * 0.6)
    im = mix(im, nm, fat(E[2], lw * 0.6) * 0.7)
    im = mix(im, nm, fat(E[0], lw) * 0.9)
    im = mix(im, nm, fat(E[3], lw) * 0.9)
    im = through(X, im, 0.5)
    o = down(X, im, alpha(X, E))
    q = W / 1500
    r = back('stage', W, H, view)
    a = o[..., 3]
    r = 1 - (1 - r) * (1 - (blur(a, 34 * q) * 0.35)[..., None] * np.array([1, 0.72, 0.40]))
    fl = rd('bg/fl_soft.png', W, H)
    gl = blur(fl[..., :3] * fl[..., 3:], 24 * q)
    r = over(r, o)
    r = 1 - (1 - r) * (1 - gl * 0.9)
    r = over(r, fl)
    return bloom(r, 0.74, 20 * q, 0.45)


def s6_chibi(W, H, view='chibi'):
    """⑥ Q 版贴纸 | chibi sticker."""
    fc = dict(
        kind='chibi',
        ex=188,
        ey=650,
        ew=1.12,
        eh=1.08,
        tilt=0,
        look=5,
        lash='#3a1016',
        brow='#a8382c',
        by=478,
        blush='#ff6f62',
        bl=0.85,
        hatch=1,
        mouth='open',
        ml='#7a1f26',
        nose='#f0a088',
    )
    X = prep(view, W, H, 'chibi', (-0.38, -0.82, 0.60), fc, pkl='chibi.pkl', soft=1.0)
    G, px, s = X['G'], X['px'], X['s']
    im = mix(s, X['b'], X['lit'])
    r, _ = ring(G, 34, 45, amp=2)
    im = mix(im, np.broadcast_to(hx(X['q']['hl']), im.shape), r * X['hh'] * 0.9)
    im = put_face(X, im, 0.97)
    E = edges(G, zs=0.030, zi=0.09)
    nm = nearmat(G, s, 7 * px)
    lc = nm * np.array([0.40, 0.26, 0.30])
    lw = 4.2 * px
    im = mix(im, lc, fat(E[1], lw * 0.5))
    im = mix(im, lc, fat(E[2], lw * 0.55))
    im = mix(im, lc, fat(E[0], lw * 0.85))
    im = mix(im, lc * 0.8, fat(E[3], lw * 1.3))
    im = through(X, im, 0.6)
    o = down(X, im, alpha(X, E, int(4 * px)))
    q = W / 1500
    bg = rd('bg/dots.png', W, H)
    a = (o[..., 3] > 0.4).astype('u1')
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(60 * q) | 1,) * 2))
    rr = int(26 * q) * 2 + 1
    w = blur((cv2.dilate(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (rr, rr))) * 255).astype('f4') / 255, 9 * q)
    w = ss(0.5 - 0.5 / max(9 * q, 1) * 1.2, 0.5 + 0.5 / max(9 * q, 1) * 1.2, w)
    sd = np.roll(blur(w, 10 * q), (int(16 * q), int(8 * q)), (0, 1))
    bg = bg * (1 - sd[..., None] * np.array([0.18, 0.32, 0.45]))
    fl = rd('bg/fl_std.png', W, H)
    fw = (
        cv2.dilate(
            (fl[..., 3] > 0.4).astype('u1'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(18 * q) | 1,) * 2)
        )
        * 255
    ).astype('u1')
    fw = cv2.GaussianBlur(fw, (0, 0), 1.2).astype('f4') / 255
    w = np.maximum(w, fw)
    r = bg * (1 - w[..., None]) + w[..., None]
    return over(over(r, fl), o)


ALL = dict(s1=s1_tv, s2=s2_novel, s3=s3_retro, s4=s4_water, s5=s5_game, s6=s6_chibi)
if __name__ == '__main__':
    W = int(sys.argv[1])
    H = W * 4 // 3
    for x in sys.argv[2:]:
        t = time.time()
        nm, _, v = x.partition(':')
        im = ALL[nm](W, H, *([v] if v else []))
        save(im, str(OUT / f'{nm}{"_"+v if v else ""}_{W}.png'))
        print(nm, round(time.time() - t, 1), flush=True)
