"""用射线求每个像素的几何信息 | Ray-cast geometry buffers for the drawing styles."""

import numpy as np
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh


def cam(eye, tgt, fov, W, H):
    eye, tgt = np.asarray(eye, float), np.asarray(tgt, float)
    f = tgt - eye
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    return dict(eye=eye, f=f, r=r, u=u, k=np.tan(np.radians(fov) / 2), W=W, H=H)


def rays(C, y0, y1):
    W, H = C['W'], C['H']
    x = ((np.arange(W) + 0.5) / W * 2 - 1) * C['k'] * W / H
    y = (1 - (np.arange(y0, y1) + 0.5) / H * 2) * C['k']
    d = C['f'][None, None] + x[None, :, None] * C['r'] + y[:, None, None] * C['u']
    return (d / np.linalg.norm(d, axis=-1, keepdims=True)).reshape(-1, 3).astype('f4')


def project(C, P):
    q = np.asarray(P) - C['eye']
    z = q @ C['f']
    return np.stack(
        [(q @ C['r'] / z / C['k'] * C['H'] / C['W'] + 1) / 2 * C['W'], (1 - q @ C['u'] / z / C['k']) / 2 * C['H']], -1
    )


def gbuffer(D, C, L=(-0.45, -0.62, 0.78), L2=None, rows=200, shadow=True, only=None):
    F = D['F'] if only is None else D['F'][only]
    ids = np.arange(len(D['F'])) if only is None else np.nonzero(only)[0]
    V = D['V'].astype('f4')
    S = rtcs.EmbreeScene()
    TriangleMesh(S, V[F])
    L = np.asarray(L, float)
    L /= np.linalg.norm(L)
    W, H = C['W'], C['H']
    G = dict(
        d=np.full((H, W), 99.0, 'f4'),
        n=np.zeros((H, W, 3), 'f4'),
        p=np.zeros((H, W), 'i2'),
        k=np.zeros((H, W), 'u1'),
        t=np.zeros((H, W), 'f4'),
        s=np.zeros((H, W), 'f4'),
        uv=np.zeros((H, W, 2), 'f4'),
        l=np.zeros((H, W, 3), 'f4'),
        w=np.zeros((H, W, 3), 'f4'),
        sh=np.ones((H, W), 'f4'),
        b=np.zeros((H, W), bool),
    )
    FN = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for y0 in range(0, H, rows):
        y1 = min(H, y0 + rows)
        d = rays(C, y0, y1)
        o = np.broadcast_to(C['eye'].astype('f4'), d.shape).copy()
        r = S.run(o, d, output=1)
        g = r['primID']
        h = np.nonzero(g >= 0)[0]
        if not len(h):
            continue
        f = g[h]
        u, v = r['u'][h], r['v'][h]
        w = np.stack([1 - u - v, u, v], 1).astype('f4')
        fi = F[f]

        def mix(a):
            return np.einsum('ij,ij...->i...', w, a[fi])

        X = mix(D['V']).astype('f4')
        N = mix(D['N'])
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        back = (N * d[h]).sum(1) > 0
        N[back] *= -1

        def put(a, x):
            b = a[y0:y1].reshape((-1,) + a.shape[2:])
            b[h] = x
            a[y0:y1] = b.reshape(a[y0:y1].shape)

        put(G['d'], (X - C['eye']) @ C['f'])
        put(G['n'], N)
        put(G['b'], back)
        put(G['p'], D['P'][ids[f]])
        put(G['k'], D['K'][ids[f]])
        put(G['t'], mix(D['T']))
        put(G['s'], mix(D['S']))
        put(G['uv'], mix(D['UV']))
        put(G['l'], mix(D['L']))
        put(G['w'], X)
        if shadow:
            fn = FN[f] / np.maximum(np.linalg.norm(FN[f], axis=1, keepdims=True), 1e-12)
            fn[(fn * d[h]).sum(1) > 0] *= -1
            ld = np.broadcast_to(L.astype('f4'), X.shape).copy()
            q = S.run((X + fn * 0.006 + N * 0.012 + ld * 0.004).astype('f4'), ld, output=1)
            put(G['sh'], np.where((q['primID'] >= 0) & (q['tfar'] < 1.6), 0.0, 1.0))
    return G
