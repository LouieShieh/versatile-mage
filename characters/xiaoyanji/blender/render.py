"""生成贴图和模型，导出 GLB 与 .blend，渲染成图 | Build textures and models, export GLB and .blend, render stills.

用法 | Usage:
  python render.py d01,d02 export,hero,front,side,back,face [缩放 scale] [采样 samples]
  python render.py all export            只导出模型 | export the models only
  python render.py d03 hero .4 16        小图预览 | quick preview
"""

import json
import os
import subprocess
import sys
import time

import bpy

import blend as b
import designs
import face
from paths import BLEND, GLB, HERE, RAW, TEX

ALL = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06']
# 主图镜头：水平角、俯仰角、注视高度、画面高度 | hero camera: azimuth, elevation, look-at height, frame height
HERO = dict(
    d01=(24, 5, 2.30, 5.9),
    d02=(24, 5, 2.02, 5.3),
    d03=(24, 5, 2.08, 5.5),
    d04=(30, 5, 2.12, 6.0),
    d05=(24, 5, 2.22, 6.0),
    d06=(24, 5, 1.82, 5.9),
)
TURN = dict(front=0, side=90, back=180)


def build(name):
    """生成一款设计的部件和贴图 | Build the parts and textures of one design."""
    d = getattr(designs, name)()
    b.ramps(d['rows'], f'{TEX}/{d["key"]}')
    svgs = []
    for n, s in face.face_svgs(d['face']).items():
        svgs.append(f'{TEX}/{d["key"]}_f_{n}.svg')
        with open(svgs[-1], 'w') as f:
            f.write(s)
    subprocess.run(['node', f'{HERE}/raster.js', *svgs], check=True)
    return d


def aim(view, name):
    """摆镜头，返回成图尺寸 | Place the camera and return the image size."""
    data = lambda: bpy.context.scene.camera.data
    if view == 'hero':
        az, el, z, height = HERO[name]
        b.camera(az, el, (0, 0, z), 18, 24 * 18 / height)
        data().sensor_fit = 'VERTICAL'
        return 1400, 1750
    if view == 'face':
        b.camera(14, 2, (0, -0.3, 2.66), 18, 24 * 18 / 2.75)
        data().sensor_fit = 'VERTICAL'
        return 1100, 1100
    # 三视图用正交镜头，六款同一比例 | orthographic turnaround, same scale for all six
    data().sensor_fit = 'AUTO'
    b.camera(TURN[view], 1.5, (0, 0, 2.28), 18, ortho=5.7)
    return 880, 1100


def export(d, name):
    k = d['key']
    bpy.ops.export_scene.gltf(
        filepath=f'{GLB}/{k}.glb',
        export_format='GLB',
        export_attributes=True,  # 保留 _SWAY 飘动权重 | keep the _SWAY weights
        export_yup=True,
        export_image_format='AUTO',
    )
    with open(f'{GLB}/{k}.json', 'w') as f:
        json.dump(dict(key=k, zh=d['zh'], en=d['en'], verts=sum(len(p.V) for p in d['parts'])), f, ensure_ascii=False)


def save_blend(d, name):
    aim('hero', name)
    for im in bpy.data.images:
        if im.filepath:
            im.pack()
    bpy.ops.wm.save_as_mainfile(filepath=f'{BLEND}/{d["key"]}.blend', compress=True)


def run(name, views, scale=1.0, samples=32):
    d = build(name)
    k = d['key']
    b.reset()
    b.add(d['parts'], f'{TEX}/{k}', f'{TEX}/{k}_f', k)
    if 'export' in views:
        export(d, name)
    b.studio()
    b.shadow_floor(d.get('floor', -0.06))
    b.camera(0, 4)
    if 'export' in views:
        save_blend(d, name)
    for v in views:
        if v == 'export':
            continue
        t = time.time()
        w, h = aim(v, name)
        b.render(os.path.join(RAW, f'{k}_{v}.png'), int(w * scale), int(h * scale), samples)
        print(k, v, f'{time.time() - t:.1f}s', flush=True)


if __name__ == '__main__':
    names = ALL if sys.argv[1] == 'all' else sys.argv[1].split(',')
    scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    samples = int(sys.argv[4]) if len(sys.argv) > 4 else 32
    for n in names:
        run(n, sys.argv[2].split(','), scale, samples)
