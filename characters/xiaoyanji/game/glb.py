"""写 GLB 文件（glTF 2.0）| Minimal GLB (glTF 2.0) writer."""

import json
import struct

import numpy as np

CT = {'f4': 5126, 'u2': 5123, 'u1': 5121, 'u4': 5125}
TY = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}


class Glb:
    def __init__(s, generator):
        s.j = dict(asset=dict(version='2.0', generator=generator), accessors=[], bufferViews=[], buffers=[])
        s.b = bytearray()

    def view(s, data, target=None):
        while len(s.b) % 4:
            s.b.append(0)
        v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(data))
        if target:
            v['target'] = target
        s.b += data
        s.j['bufferViews'].append(v)
        return len(s.j['bufferViews']) - 1

    def acc(s, a, t, target=None, norm=False, mm=False):
        a = np.ascontiguousarray(a, dtype='<' + t)
        n = 1 if a.ndim == 1 else a.shape[1]
        d = dict(bufferView=s.view(a.tobytes(), target), componentType=CT[t], count=len(a), type=TY[n])
        if norm:
            d['normalized'] = True
        if mm:
            q = a.reshape(len(a), -1)
            d['min'], d['max'] = [float(x) for x in q.min(0)], [float(x) for x in q.max(0)]
        s.j['accessors'].append(d)
        return len(s.j['accessors']) - 1

    def image(s, path, name):
        s.j.setdefault('images', []).append(dict(bufferView=s.view(open(path, 'rb').read()), mimeType='image/png', name=name))
        return len(s.j['images']) - 1

    def save(s, path):
        while len(s.b) % 4:
            s.b.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.b))]
        js = json.dumps(s.j, ensure_ascii=False, separators=(',', ':')).encode()
        js += b' ' * (-len(js) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(s.b)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
            f.write(struct.pack('<II', len(s.b), 0x004E4942) + bytes(s.b))
