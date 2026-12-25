"""贴图：每种材质一行渐变色，分亮面和暗面两张；裙子单独一张 | Gradient atlases (lit and shadow colours) and the skirt texture."""

import cv2
import numpy as np

ROWS = ['skin', 'white', 'collar', 'dress', 'ribbon', 'gold', 'shoe', 'core', 'inner', 'flower', 'hair']
NR = 16  # 图集行数 | rows in the atlas

# 颜色和第二版第 5 张图一致 | colours match picture 5 of the second version
FLAT = dict(
    skin=('#ffeadb', '#f6bda8'),
    white=('#fffdf8', '#cbc2de'),
    gold=('#ffcf5e', '#d98a34'),
    shoe=('#8a2a2c', '#571623'),
    ribbon=('#b81f32', '#7c1230'),
    core=('#ffe083', '#f0a040'),
    dress=('#dc3531', '#a01c30'),
)
RAMP = dict(
    hair=(
        [(0, '#d8372c'), (0.35, '#e8452e'), (0.62, '#f56a34'), (0.85, '#ffa647'), (1, '#ffd876')],
        [(0, '#a01d30'), (0.35, '#b42632'), (0.62, '#cf3f30'), (0.85, '#ee7434'), (1, '#ffb050')],
    ),
    flower=(
        [(0, '#c3142e'), (0.35, '#ee3b34'), (0.8, '#ff6248'), (1, '#ff9a5e')],
        [(0, '#8e0c2a'), (0.35, '#c0222f'), (0.8, '#de3f3a'), (1, '#f0703f')],
    ),
    inner=([(0, '#6d1428'), (0.5, '#7d1a2a'), (0.8, '#b23a2c'), (1, '#e08036')],) * 2,
)
HEM = [(0, '#ff9a4a'), (0.5, '#ffb858'), (1, '#ffe08a')]
PLEAT = '#a81f31'


def hx(c):
    return np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)], float) / 255


def ramp(t, st):
    x = [a for a, _ in st]
    c = np.array([hx(b) for _, b in st])
    return np.stack([np.interp(t, x, c[:, i]) for i in range(3)], -1)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def row_v(mat):
    return (ROWS.index(mat) + 0.5) / NR


def atlas(k, W=256, h=8):
    im = np.ones((NR * h, W, 3))
    t = (np.arange(W) + 0.5) / W
    for i, n in enumerate(ROWS):
        if n in RAMP:
            c = ramp(t, RAMP[n][k])
        elif n == 'collar':  # 白领子上一道红边 | white collar with one red stripe
            m = ((t > 0.76) & (t < 0.89))[:, None]
            c = np.where(m, hx(FLAT['ribbon'][k]), hx(FLAT['white'][k]))
        else:
            c = np.tile(hx(FLAT[n][k]), (W, 1))
        im[i * h : (i + 1) * h] = c
    return im


def skirt(k, W=256, H=1024):
    """一个褶子的贴图，横向重复 13 次 | texture of one pleat, repeated 13 times around."""
    u, T = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
    S = np.cos(2 * np.pi * u)
    c = np.tile(hx(FLAT['dress'][k]), (H, W, 1))
    wp = ((1 - ss(-1.02, -0.25, S)) * 0.68)[..., None]
    c = c + (hx(PLEAT) * (1, 0.86)[k] - c) * wp
    e = 0.985 - 0.17 * (S * 0.5 + 0.5) ** 1.6
    hem = ramp(np.clip((T - 0.8) / 0.2, 0, 1), HEM) * (np.array([0.86, 0.74, 0.70]) if k else 1)
    f = 1.2 / H

    def step(x):
        return np.clip(x / f * 0.5 + 0.5, 0, 1)[..., None]

    g = step(T - (e - 0.055)) * (1 - step(T - (e - 0.040)))
    c = c + (hx(FLAT['gold'][k]) - c) * g
    return c + (hem - c) * step(T - (e - 0.030))


def save(im, path):
    cv2.imwrite(str(path), (np.clip(im, 0, 1)[..., ::-1] * 255 + 0.5).astype('u1'))


def write(out):
    out.mkdir(parents=True, exist_ok=True)
    for k, n in enumerate(('base', 'shade')):
        save(atlas(k), out / f'atlas_{n}.png')
        save(skirt(k), out / f'skirt_{n}.png')
