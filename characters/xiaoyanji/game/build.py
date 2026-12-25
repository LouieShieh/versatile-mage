"""生成 小炎姬.glb：网格、骨骼、权重、表情形变、动作 | Build the GLB: meshes, skeleton, weights, blend shapes and clips.

用法 | Usage: python build.py
"""

import pathlib
import sys
import time

import numpy as np

import body
import parts
import rig
import textures
from glb import Glb

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / 'model'
SC = 0.30  # 头高 30 厘米，全身约 1.3 米 | the head is 30 cm tall, the whole girl about 1.3 m
Z0 = rig.B([0, 0, rig.SOLE])[2]
LINE = dict(face=0.8, ear=0.7, hair=1.0, inner=0.0, core=0.35, gold=0.6, flower=0.9)  # 描线粗细 | outline weight


def pos(p):
    """头坐标 -> glTF：y 朝上、脸朝 +z、单位米、脚底在 0 | to glTF: y up, facing +z, metres, soles at 0."""
    p = np.asarray(p, float)
    return np.stack([p[..., 0], p[..., 2] - Z0, -p[..., 1]], -1) * SC


def dirv(n):
    return np.stack([n[..., 0], n[..., 2], -n[..., 1]], -1)


def unit(v):
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def group(ps, ids):
    """把几个部件合成一个网格 | merge parts into one primitive."""
    V, N, UV, AUX, ON, F, J, W = [], [], [], [], [], [], [], []
    n = 0
    for p in ps:
        k = len(p.V)
        w = np.zeros((k, len(ids)), 'f4')
        for b, x in p.w:
            w[:, ids[b]] += x
        top = np.argsort(-w, 1)[:, :4]
        x = np.take_along_axis(w, top, 1)
        x /= x.sum(1, keepdims=True)
        top = np.where(x > 1e-4, top, 0)
        uv = p.uv.copy()
        if p.mat not in ('face', 'skirt'):
            uv[:, 0] = np.clip(uv[:, 0], 0.004, 0.996)
            uv[:, 1] = textures.row_v(p.mat)
        elif p.mat == 'face':
            uv[:, 1] = 1 - uv[:, 1]
        if p.name in ('back', 'side'):  # 头发内侧用暗色 | the inner side of long hair uses the dark ramp
            uv[-3 * p.rows :, 1] = textures.row_v('inner')
        # 描线用的法线：同一位置的点取平均，免得棱上裂开 | outline normals averaged over coincident points
        key = np.round(p.V, 5)
        _, inv = np.unique(key, axis=0, return_inverse=True)
        inv = inv.ravel()
        s = np.zeros((inv.max() + 1, 3))
        np.add.at(s, inv, p.N)
        on = s[inv]
        bad = np.linalg.norm(on, axis=1) < 1e-3
        on[bad] = p.N[bad]
        lw = np.full(k, LINE.get(p.name, LINE.get(p.mat, 0.85)))
        if getattr(p, 'inner', None) is not None:
            lw[p.inner] = 0
        if hasattr(p, 't') and p.mat == 'hair':
            lw = lw * np.interp(p.t, [0, 0.25, 0.5, 0.8, 1], [0.25, 0.35, 1, 0.8, 0.35] if p.name == 'back' else [1, 1, 1, 0.8, 0.35])
        el = np.degrees(np.arctan2(p.V[:, 2] - 0.50, np.hypot(p.V[:, 0], (p.V[:, 1] - 0.05) * 0.9)))
        V.append(pos(p.V))
        flat = np.linalg.norm(p.N, axis=1) < 1e-6  # 尖端没有法线的点，借用旁边的 | tip vertices without a normal borrow the averaged one
        nn = np.where(flat[:, None], on, p.N)
        nn[np.linalg.norm(nn, axis=1) < 1e-6] = [0, 0, 1]
        on[np.linalg.norm(on, axis=1) < 1e-6] = [0, 0, 1]
        N.append(dirv(unit(nn)))
        ON.append(dirv(unit(on)))
        UV.append(uv)
        AUX.append(np.stack([el / 90, p.s, np.full(k, getattr(p, 'seed', 0) / 100), lw], 1))
        J.append(top)
        W.append(x)
        F.append(p.F + n)
        n += k
    return [np.concatenate(a) for a in (V, N, UV, AUX, ON, J, W, F)]


def main(clips=True):
    t0 = time.time()
    ps = parts.head() + parts.hair() + parts.flowers() + body.body()
    sk = rig.skeleton()
    ids = {b['name']: i for i, b in enumerate(sk)}
    g = Glb('xiaoyanji/game/build.py')
    j = g.j
    textures.write(OUT / 'textures')
    # 骨骼 | skeleton
    P = np.array([pos(b['pos']) for b in sk])
    nodes = []
    for i, b in enumerate(sk):
        p = ids[b['parent']] if b['parent'] else None
        nodes.append(dict(name=b['name'], translation=[round(float(x), 6) for x in P[i] - (P[p] if p is not None else 0)]))
        if p is not None:
            nodes[p].setdefault('children', []).append(i)
        if b['end'] is not None:  # 链条末端的长度，给弹簧骨用 | tip offset, used by the spring bones
            nodes[i]['extras'] = dict(tip=[round(float(x), 6) for x in pos(b['end']) - P[i]])
    ibm = np.tile(np.eye(4), (len(sk), 1, 1))
    ibm[:, 3, :3] = -P  # 列主序 | column-major
    # 贴图和材质 | textures and materials
    j['samplers'] = [dict(magFilter=9729, minFilter=9729, wrapS=33071, wrapT=33071), dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=33071)]
    j['textures'], j['materials'] = [], []

    def mat(name, png, smp, two=False):
        im = g.image(OUT / 'textures' / png, png[:-4])
        j['textures'].append(dict(source=im, sampler=smp))
        m = dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=len(j['textures']) - 1), metallicFactor=0, roughnessFactor=0.85))
        if two:
            m['doubleSided'] = True
        j['materials'].append(m)

    faces = OUT / 'textures' / 'face_default.png'
    mat('XYJ_Face', 'face_default.png' if faces.exists() else 'atlas_base.png', 0)
    mat('XYJ_Hair', 'atlas_base.png', 0)
    mat('XYJ_Body', 'atlas_base.png', 0)
    mat('XYJ_Skirt', 'skirt_base.png', 1)
    sets = [('face', lambda p: p.mat == 'face'), ('hair', lambda p: p.mat in ('hair', 'inner')), ('body', lambda p: p.mat not in ('face', 'hair', 'inner', 'skirt')), ('skirt', lambda p: p.mat == 'skirt')]
    j['meshes'] = []
    tris = 0
    for i, (name, pick) in enumerate(sets):
        q = [p for p in ps if pick(p)]
        V, N, UV, AUX, ON, J, W, F = group(q, ids)
        tris += len(F)
        W8 = np.round(W * 255).astype(int)
        W8[np.arange(len(W8)), W8.argmax(1)] += 255 - W8.sum(1)
        J = np.where(W8 > 0, J, 0)
        a = dict(
            POSITION=g.acc(V, 'f4', 34962, mm=True),
            NORMAL=g.acc(N, 'f4', 34962),
            TEXCOORD_0=g.acc(UV, 'f4', 34962),
            JOINTS_0=g.acc(J, 'u1', 34962),
            WEIGHTS_0=g.acc(W8, 'u1', 34962, norm=True),
            _AUX=g.acc(AUX, 'f4', 34962),
            _LINE=g.acc(ON, 'f4', 34962),
        )
        pr = dict(attributes=a, indices=g.acc(F.reshape(-1), 'u2' if len(V) < 65535 else 'u4', 34963), material=i)
        m = dict(name=f'XYJ_{name}', primitives=[pr])
        if name == 'face':
            mo = q[0].morph
            pr['targets'] = [dict(POSITION=g.acc(dirv(d) * SC, 'f4', 34962, mm=True)) for d in mo.values()]
            m['weights'] = [0.0] * len(mo)
            m['extras'] = dict(targetNames=list(mo))
        j['meshes'].append(m)
        nodes.append(dict(name=f'XYJ_{name}', mesh=i, skin=0))
        print(f'{name}: {len(V)} verts, {len(F)} tris')
    j['nodes'] = nodes
    j['skins'] = [dict(name='XYJ_Skeleton', joints=list(range(len(sk))), skeleton=0, inverseBindMatrices=g.acc(ibm.reshape(-1, 16), 'f4'))]
    j['scenes'] = [dict(name='XiaoYanji', nodes=[0] + [len(sk) + i for i in range(4)])]
    j['scene'] = 0
    if clips:
        import anim

        anim.write(g, sk, ids, P)
    g.save(OUT / '小炎姬.glb')
    print(f'{tris} tris, {len(sk)} bones, {(OUT / "小炎姬.glb").stat().st_size / 1e6:.1f} MB, {time.time() - t0:.1f}s')


if __name__ == '__main__':
    main('--no-clips' not in sys.argv)
