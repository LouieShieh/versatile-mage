"""把部件送进 Blender：材质、灯光、渲染、导出 | Send parts to Blender: materials, lights, render, export."""

import bpy
import numpy as np
import math
import os
from mathutils import Vector
from PIL import Image

ROWH, RW = 8, 256


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], float)


def ramps(rows, path):
    """rows: [dict(base=[(t,hex)], glow=[(t,hex)], rough, metal, alpha=[(t,a)])] -> 三张色带贴图 | three ramp textures."""
    H = 32 * ROWH
    B = np.zeros((H, RW, 4))
    G = np.zeros((H, RW, 3))
    O = np.zeros((H, RW, 3))
    x = np.linspace(0, 1, RW)
    for i, r in enumerate(rows):

        def grad(st):
            t = [s[0] for s in st]
            c = np.array([hexrgb(s[1]) for s in st])
            return np.stack([np.interp(x, t, c[:, k]) for k in range(3)], 1)

        a, b = i * ROWH, (i + 1) * ROWH
        B[a:b, :, :3] = grad(r['base'])
        al = r.get('alpha', [(0, 1), (1, 1)])
        B[a:b, :, 3] = np.interp(x, [s[0] for s in al], [s[1] for s in al]) * 255
        G[a:b] = grad(r['glow']) if r.get('glow') else 0
        O[a:b] = (255, r.get('rough', 0.4) * 255, r.get('metal', 0) * 255)
    for A, s in ((B, 'base'), (G, 'glow'), (O, 'orm')):
        Image.fromarray(A.round().astype('uint8')).save(f'{path}_{s}.png')


def rowv(i):
    return 1 - (i + 0.5) / 32


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 6
    c.diffuse_bounces = 3
    c.glossy_bounces = 3
    c.transparent_max_bounces = 12
    c.transmission_bounces = 3
    c.caustics_reflective = c.caustics_refractive = False
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.view_settings.exposure = 0.18
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    return s


SPEC = dict(
    face=dict(sss=0.14, coat=0.10, crough=0.3, em=1.4),
    skin=dict(sss=0.14, coat=0.22, crough=0.18, em=1.0),
    hair=dict(sss=0.04, coat=0.35, crough=0.14, em=1.5),
    cloth=dict(sheen=0.35, em=1.0),
    gold=dict(coat=0.2, crough=0.1, em=1.0),
    glow=dict(em=1.05, alpha=True),
    glowsolid=dict(em=0.95),
)


def material(kind, tex, face):
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    N = m.node_tree.nodes
    K = m.node_tree.links
    p = N['Principled BSDF']
    sp = SPEC[kind.split('.')[0]]
    pre = face if kind == 'face' else tex
    col = 'color' if kind == 'face' else 'base'

    def img(s, srgb=True):
        n = N.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(os.path.abspath(f'{pre}_{s}.png'), check_existing=True)
        n.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
        n.extension = 'EXTEND'
        return n

    b = img(col)
    K.new(b.outputs[0], p.inputs['Base Color'])
    g = img('glow')
    K.new(g.outputs[0], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = sp['em']
    o = img('orm', False)
    s = N.new('ShaderNodeSeparateColor')
    K.new(o.outputs[0], s.inputs[0])
    K.new(s.outputs[1], p.inputs['Roughness'])
    K.new(s.outputs[2], p.inputs['Metallic'])
    if sp.get('alpha'):
        K.new(b.outputs[1], p.inputs['Alpha'])
    if sp.get('sss'):
        p.inputs['Subsurface Weight'].default_value = sp['sss']
        p.inputs['Subsurface Radius'].default_value = (1, 0.32, 0.16)
        p.inputs['Subsurface Scale'].default_value = 0.10
    if sp.get('coat'):
        p.inputs['Coat Weight'].default_value = sp['coat']
        p.inputs['Coat Roughness'].default_value = sp['crough']
    if sp.get('sheen'):
        p.inputs['Sheen Weight'].default_value = sp['sheen']
    p.inputs['Specular IOR Level'].default_value = 0.45
    return m


def outward(p):
    """让面朝外：有向体积为负就翻面 | make faces point outward: flip when the signed volume is negative."""
    c = p.V.mean(0)
    v = 0.0
    for n in (3, 4):
        f = np.array([q for q in p.F if len(q) == n])
        if len(f):
            for i in range(1, n - 1):
                v += np.einsum('ij,ij->i', p.V[f[:, 0]] - c, np.cross(p.V[f[:, i]] - c, p.V[f[:, i + 1]] - c)).sum()
    if v < 0:
        p.F = [tuple(q[::-1]) for q in p.F]
        p.uvl = None if p.uvl is None else [u[::-1] for u in p.uvl]
    return v < 0


def add(parts, tex, face, name='xyj', merge=True):
    for p in parts:
        outward(p)
    mats = {}
    objs = []
    groups = {}
    for p in parts:
        groups.setdefault(p.mat, []).append(p)
    for kind, ps in groups.items():
        mats[kind] = material(kind, tex, face)
        V = []
        idx = []
        st = []
        tot = []
        uv = []
        sw = []
        o = 0
        li = 0
        for p in ps:
            V.append(p.V)
            sw.append(p.sway)
            r = rowv(p.row)
            pu = np.stack([np.clip(p.t, 0.004, 0.996), np.full(len(p.V), r)], 1) if p.uv is None else p.uv
            fl = np.fromiter((i for f in p.F for i in f), int)
            ln = np.fromiter((len(f) for f in p.F), int)
            idx.append(fl + o)
            st.append(li + np.concatenate([[0], np.cumsum(ln)[:-1]]))
            tot.append(ln)
            uv.append(pu[fl] if p.uvl is None else np.array([q for u in p.uvl for q in u]))
            o += len(p.V)
            li += len(fl)
        V = np.concatenate(V)
        idx = np.concatenate(idx)
        st = np.concatenate(st)
        tot = np.concatenate(tot)
        uv = np.concatenate(uv)
        me = bpy.data.meshes.new(kind)
        me.vertices.add(len(V))
        me.vertices.foreach_set('co', V.astype('f4').ravel())
        me.loops.add(len(idx))
        me.loops.foreach_set('vertex_index', idx.astype('i4'))
        me.polygons.add(len(st))
        me.polygons.foreach_set('loop_start', st.astype('i4'))
        me.update(calc_edges=True)
        u = me.uv_layers.new(name='UVMap')
        u.data.foreach_set('uv', uv.astype('f4').ravel())
        me.polygons.foreach_set('use_smooth', np.ones(len(st), bool))
        at = me.attributes.new('_SWAY', 'FLOAT', 'POINT')
        at.data.foreach_set('value', np.concatenate(sw).astype('f4'))
        me.validate()
        me.materials.append(mats[kind])
        ob = bpy.data.objects.new(f'{name}_{kind}', me)
        bpy.context.collection.objects.link(ob)
        objs.append(ob)
    return objs


def light(name, loc, tgt, size, power, col):
    d = bpy.data.lights.new(name, 'AREA')
    d.shape = 'DISK'
    d.size = size
    d.energy = power
    d.color = col
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    return o


def studio(rimL=(1, 0.55, 0.25), rimR=(1, 0.35, 0.2), key=(1, 0.95, 0.9), amb=(0.50, 0.46, 0.55), ambs=0.34, k=1.0):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*amb, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = ambs
    t = (0, 0, 2.2)
    light('key', (-4.2, -6.5, 6.2), t, 4.5, 560 * k, key)
    light('fill', (5.5, -5, 2.5), t, 5, 120 * k, (1, 0.86, 0.8))
    light('rimL', (-4.5, 5, 5), t, 2.4, 330 * k, rimL)
    light('rimR', (4.8, 4.6, 4), t, 2.4, 300 * k, rimR)
    light('top', (0, 1, 8), t, 3, 110 * k, (1, 0.95, 0.9))


def camera(az=0, el=4, tgt=(0, 0, 1.95), dist=16, lens=85, ortho=None):
    s = bpy.context.scene
    c = s.camera
    if c is None:
        d = bpy.data.cameras.new('cam')
        c = bpy.data.objects.new('cam', d)
        bpy.context.collection.objects.link(c)
        s.camera = c
    c.data.lens = lens
    c.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho:
        c.data.ortho_scale = ortho
    a, e = math.radians(az), math.radians(el)
    p = Vector(tgt) + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
    c.location = p
    c.rotation_euler = (Vector(tgt) - p).to_track_quat('-Z', 'Y').to_euler()


def shadow_floor(z=-0.06):
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, z))
    o = bpy.context.object
    o.is_shadow_catcher = True
    o.name = 'floor'
    return o


def render(path, w, h, spp=48):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.cycles.samples = spp
    s.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
