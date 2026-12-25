"""设计图排版：每款一张，加一张六款总览 | Design sheets: one per design plus an overview of all six."""

import json
import os
import subprocess
import sys
import numpy as np
from PIL import Image, ImageFilter

from paths import HERE, RAW, SHEETS, TMP, VIEWER

INFO = json.load(open(f'{VIEWER}/info.json', encoding='utf-8'))
PAL = json.load(open(f'{HERE}/palettes.json', encoding='utf-8'))


# 三视图的位置微调（像素），比例不变 | turnaround nudges in pixels; the scale stays the same for all six
NUDGE = {('06_liexia', 'front'): (0, -26), ('06_liexia', 'side'): (-26, -26), ('06_liexia', 'back'): (4, -26)}


def bloom(key, view):
    """火焰的柔光层，四分之一尺寸，叠加时用滤色 | glow layer at quarter size, blended with 'screen'."""
    dst = f'{TMP}/{key}_{view}.jpg'
    src = f'{RAW}/{key}_{view}.png'
    if os.path.exists(dst) and os.path.getmtime(dst) > os.path.getmtime(src):
        return
    x = Image.open(src).convert('RGBA')
    x = x.resize((x.width // 4, x.height // 4), Image.BOX)
    o = Image.new('RGB', x.size)
    o.paste(x, (0, 0), x)
    a = np.asarray(o, dtype='f4') / 255
    mx, mn = a.max(2, keepdims=True), a.min(2, keepdims=True)
    hi = a * np.clip((mx - 0.80) / 0.20, 0, 1) * np.clip((mx - mn - 0.25) / 0.4, 0, 1)
    im = Image.fromarray((hi * 255).astype('uint8'))
    b = sum(
        np.asarray(im.filter(ImageFilter.GaussianBlur(x.width * r)), dtype='f4') * k for r, k in ((0.006, 0.30), (0.02, 0.28), (0.06, 0.35))
    )
    Image.fromarray(np.clip(b, 0, 255).astype('uint8')).save(dst, quality=90)


def shot(key, view, cls=''):
    bloom(key, view)
    return f'<div class="shot {cls}"><img src="{RAW}/{key}_{view}.png"><img class="b" src="{TMP}/{key}_{view}.jpg"></div>'


var = lambda d: f'--g0:{d["ground"][0]};--g1:{d["ground"][1]};--ac:{d["accent"]}'
page = lambda body: f'<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><link rel="stylesheet" href="{HERE}/sheets.css">{body}'


def sheet(d):
    k = d['key']
    pal = ''.join(f'<div><i style="background:{h}"></i><p>{z}<span>{e}</span></p></div>' for z, e, h in PAL[k])
    turn = ''.join(
        f'<figure style="--x:{NUDGE.get((k, v), (0, 0))[0]}px;--y:{NUDGE.get((k, v), (0, 0))[1]}px">{shot(k, v)}<figcaption>{z}<span>{e}</span></figcaption></figure>'
        for v, z, e in (('front', '正面', 'Front'), ('side', '侧面', 'Side'), ('back', '背面', 'Back'))
    )
    look = ''.join(f'<li>{z}<small class="e">{e}</small></li>' for z, e in zip(d['look'], d['looken']))
    canon = ''.join(f'<li><b>{c[0]}</b>　{c[1]}<small class="e">{c[2]}: {c[3]}</small></li>' for c in d['canon'])
    return page(
        f'''<div id="s" style="{var(d)}">{shot(k, 'hero', 'hero')}<div class="no">{int(k[:2])}</div>
<div class="head"><h1>{d['zh']}</h1><p class="en">{d['en']}</p><p class="line">{d['line'][0]}<small class="e">{d['line'][1]}</small></p></div><div class="pal">{pal}</div><div class="turn">{turn}</div>{shot(k, 'face', 'face')}
<div class="txt"><h2>长相 <small>Look</small></h2><ul>{look}</ul><h2>原著依据 <small>From the novel</small></h2><ul>{canon}</ul></div></div>'''
    )


def overview():
    return page(
        '<div id="o"><div class="top"><h1>小炎姬 六种形象</h1><p class="en">Xiao Yanji, six designs</p></div><div class="grid">'
        + ''.join(
            f'<div class="cell" style="{var(d)}">{shot(d["key"], "hero")}<div class="cap"><b class="n">{int(d["key"][:2])}</b><b>{d["zh"]}</b><em>{d["en"]}</em></div></div>'
            for d in INFO
        )
        + '</div></div>'
    )


if __name__ == '__main__':
    want = sys.argv[1:] or [d['key'] for d in INFO] + ['all']
    jobs = []
    for d in INFO:
        if d['key'] in want:
            f = f'{TMP}/{d["key"]}.html'
            open(f, 'w').write(sheet(d))
            jobs += [f, '#s', f'{SHEETS}/{d["key"][:2]}_{d["zh"]}.jpg']
    if 'all' in want:
        f = f'{TMP}/all.html'
        open(f, 'w').write(overview())
        jobs += [f, '#o', f'{SHEETS}/00_六款总览.jpg']
    subprocess.run(['node', f'{HERE}/sheets.js', *jobs], check=True)
