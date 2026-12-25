"""拼总览图和全身对比图 | Compose the overview and the full-body comparison."""

import pathlib

from raster import HERE, OUT, raster

STYLES = [
    ('01_电视动画', '电视动画', '干净的线条，亮部暗部两层颜色'),
    ('02_轻小说插画', '轻小说插画', '柔和的光，细密的发丝，几乎没有线'),
    ('03_九十年代复古', '九十年代复古', '粗线，浓阴影，老胶片的颗粒'),
    ('04_水彩绘本', '水彩绘本', '纸纹和晕染，圆圆的小眼睛'),
    ('05_三渲二游戏', '三渲二游戏', '有立体光影，边缘会发亮'),
    ('06_Q版', 'Q 版', '大头小身，粗边贴纸'),
]
CSS = '''
* { margin: 0; box-sizing: border-box }
body { background: #fff6ec; font-family: "Noto Sans SC", sans-serif; color: #4a1a1c; padding: 56px 60px 64px }
h1 { font-size: 64px; font-weight: 900; line-height: 1.2 }
.sub { font-size: 31px; margin-top: 8px; color: #8a4a40 }
.grid { display: grid; margin-top: 36px }
.card { background: #fff; border-radius: 26px; overflow: hidden; box-shadow: 0 8px 26px rgba(120, 40, 20, .16) }
.card img { display: block }
.label { display: flex; align-items: center; gap: 20px; padding: 22px 24px 24px }
.num { flex: none; width: 78px; height: 78px; border-radius: 50%; background: #cf2f2a; color: #fff; font-size: 48px;
  font-weight: 900; display: flex; align-items: center; justify-content: center }
b { font-size: 42px; font-weight: 700; line-height: 1.2; display: block }
.label span { font-size: 26px; color: #8a4a40; display: block; margin-top: 2px }
.crop { height: 900px; position: relative; overflow: hidden }
.crop img { position: absolute; top: 0; height: 104%; left: 50%; transform: translateX(-50%) }
'''


def label(i, name, note=''):
    span = f'<span>{note}</span>' if note else ''
    return f'<div class="label"><div class="num">{i + 1}</div><div><b>{name}</b>{span}</div></div>'


def overview(images):
    cards = [
        f'<div class="card"><img style="width:100%" src="{images}/{f}.jpg">{label(i, name, note)}</div>'
        for i, (f, name, note) in enumerate(STYLES)
    ]
    head = '<h1>小炎姬：同一个人，六种画风</h1><div class="sub">同一套发型和衣服，换的是画法。</div>'
    return head + f'<div class="grid" style="grid-template-columns:repeat(3,1fr);gap:36px">{"".join(cards)}</div>'


def full_body(images):
    cards = []
    for i, (f, name, _) in enumerate(STYLES):
        src = f if i == 5 else f + '_全身'
        cards.append(f'<div class="card"><div class="crop"><img src="{images}/{src}.jpg"></div>{label(i, name)}</div>')
    head = '<h1>小炎姬：六种画风的全身样子</h1><div class="sub">前五种身材相同，第 6 种是大头小身。</div>'
    return head + f'<div class="grid" style="grid-template-columns:repeat(6,1fr);gap:24px">{"".join(cards)}</div>'


def main(images=HERE / 'images'):
    fonts = pathlib.Path(HERE).parent / 'node_modules/@fontsource/noto-sans-sc'
    links = ''.join(f'<link rel="stylesheet" href="file://{fonts}/{w}.css">' for w in (400, 700, 900))
    jobs = []
    for name, width, body in (('00_六种画风总览', 2160, overview(images)), ('07_全身对比', 3000, full_body(images))):
        page = OUT / f'{name}.html'
        page.write_text(
            f'<!doctype html><meta charset="utf-8">{links}<style>{CSS}</style><body>{body}</body>', encoding='utf-8'
        )
        jobs.append(dict(width=width, height=900, page=str(page), out=str(OUT / f'{name}.png')))
    raster(jobs)


if __name__ == '__main__':
    main()
