"""着色与描线的公共函数 + 第一种画风 | Shared shading / line helpers and the first style."""

import pickle

import cv2
import numpy as np

from gbuffer import cam, gbuffer
from mesh import K
from raster import OUT


def ss(a, b, x):
    t = np.clip((x - a) / np.where(np.abs(np.asarray(b - a)) < 1e-6, 1e-6, b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hx(c):
    c = c.lstrip('#')
    return np.array([int(c[i : i + 2], 16) for i in (0, 2, 4)], 'f4') / 255


def ramp(t, st):
    x = np.array([a for a, _ in st])
    c = np.array([hx(b) for _, b in st])
    return np.stack([np.interp(t, x, c[:, i]) for i in range(3)], -1).astype('f4')


def mix(a, b, m):
    m = m[..., None] if m.ndim < np.ndim(a) else m
    return a + (b - a) * m


def load(png):
    im = cv2.imread(png, -1)[..., [2, 1, 0, 3]].astype('f4') / 255
    im[..., :3] *= im[..., 3:]
    return im


def tex(im, uv, m):
    h, w = im.shape[:2]
    mp = np.stack([uv[..., 0] * w - 0.5, (1 - uv[..., 1]) * h - 0.5], -1).astype('f4')
    o = cv2.remap(im, mp[..., 0], mp[..., 1], cv2.INTER_LINEAR, borderValue=0)
    return o * m[..., None]


def edges(G, zk=0.02, zs=0.012, zi=0.05):
    """三类边：外轮廓、同材质部件交界、自遮挡 | outline, same-material part edge, self occlusion."""
    d, p, k = G['d'], G['p'], G['k']
    H, W = d.shape
    E = [np.zeros((H, W), 'u1') for _ in range(3)]
    bg = np.zeros((H, W), 'u1')
    for ax in (0, 1):
        A = (slice(0, -1), slice(None)) if ax == 0 else (slice(None), slice(0, -1))
        B = (slice(1, None), slice(None)) if ax == 0 else (slice(None), slice(1, None))
        dz = np.abs(d[A] - d[B])
        dk = k[A] != k[B]
        dp = p[A] != p[B]
        for i, m in enumerate([dk & (dz > zk), dp & ~dk & (dz > zs), ~dp & (dz > zi)]):
            E[i][A] |= m
        bg[A] |= dz > 20
    for i in (1, 2):
        n, lb, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(E[i], np.ones((3, 3), 'u1')), connectivity=8)
        E[i] *= (st[:, cv2.CC_STAT_AREA] > 300 * H / 2400)[lb]
    return E + [bg]


def fat(m, r):
    k = int(np.ceil(r)) * 2 + 1
    g = np.hypot(*np.mgrid[-(k // 2) : k // 2 + 1, -(k // 2) : k // 2 + 1]) <= r + 0.3
    return cv2.GaussianBlur((cv2.dilate(m, g.astype('u1')) * 255).astype('u1'), (0, 0), 0.9).astype('f4') / 255


def nearmat(G, img, r):
    """描线取最靠前部件的颜色 | colour of the front-most surface near each pixel."""
    s = 4
    d = G['d'][::s, ::s].copy()
    c = img[::s, ::s].copy()
    for _ in range(max(1, int(r / s) + 1)):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            D2 = np.roll(d, (dy, dx), (0, 1))
            C2 = np.roll(c, (dy, dx), (0, 1))
            m = D2 < d - 0.004
            d[m] = D2[m]
            c[m] = C2[m]
    return cv2.resize(c, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_LINEAR)


def ring(G, lo=36, hi=48, amp=7.0, seed=0):
    """头发的天使光环 | the hair's highlight band."""
    l = G['l']
    el = np.degrees(np.arctan2(l[..., 2] - 0.50, np.hypot(l[..., 0], (l[..., 1] - 0.05) * 0.9)))
    s = G['s']
    j = ((G['p'].astype('i4') * 7919) % 17) / 17 - 0.5
    c = (lo + hi) / 2 - amp * np.abs(s) ** 1.4 * 1.1 + amp * 0.5 + j * 4
    w = (hi - lo) / 2 * np.clip(1 - np.abs(s) ** 1.6 * 1.15, 0, 1) * (1 + j * 0.7)
    return 1 - ss(w * 0.86, w * 1.0, np.abs(el - c)), el


def scene(view, W, H, L, pkl='scene.pkl', **kw):
    D = pickle.load(open(OUT / pkl, 'rb'))
    C = cam(*view, W, H)
    G = gbuffer(D, C, L, **kw)
    only = np.isin(D['K'], [K['face']])
    F = gbuffer(D, C, L, shadow=False, only=only)
    return D, C, G, F


VIEWS = dict(
    bust=((0, -12, 0.15), (0, 0, 0.02), 13.6),
    three=((0, -14, -0.30), (0, 0, -0.62), 19.5),
    full=((0, -17, -1.2), (0, 0, -1.28), 18.5),
    face=((0, -12, 0.4), (0, 0, 0.42), 7.2),
)
