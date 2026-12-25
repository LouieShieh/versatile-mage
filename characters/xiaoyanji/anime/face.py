"""五官：用矢量画，再投到脸上 | The face, drawn as vectors and projected on the head."""

import math


def eye_retro(c, sx):
    """九十年代：高而亮的眼睛，睫毛成簇 | tall glossy 90s eyes with clustered lashes."""
    g = f'q{sx}'.replace('-', 'm')
    h = -sx
    lid = 'M-78,30 C-78,-50 -44,-116 8,-122 C60,-122 92,-72 94,-6 C92,44 62,96 18,104 C-24,106 -66,80 -78,30Z'
    lash = 'M-90,34 C-90,-60 -48,-138 10,-144 C62,-146 96,-112 112,-74 L140,-88 L122,-46 L148,-50 L120,-14 L134,-12 C124,2 112,8 104,10 C100,-30 84,-92 10,-106 C-40,-106 -70,-40 -90,34Z'
    return f"""<g transform="translate({500+sx*c['ex']},{c['ey']}) scale({sx*c['ew']},{c['eh']}) rotate({c['tilt']})"><defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1">{''.join(f'<stop offset="{o}" stop-color="{k}"/>' for o, k in c['iris'])}</linearGradient><clipPath id="c{g}"><path d="{lid}"/></clipPath></defs>
<path d="{lid}" fill="#fffdf6"/><g clip-path="url(#c{g})"><path d="M-90,-130 H110 V-50 C60,-78 -40,-80 -90,-10Z" fill="#c9b9d6" opacity=".8"/><g transform="translate({c['look']*sx},0)"><ellipse cx="4" cy="-4" rx="62" ry="102" fill="{c['rim']}"/><ellipse cx="4" cy="-4" rx="54" ry="94" fill="url(#{g})"/><ellipse cx="4" cy="-10" rx="25" ry="48" fill="{c['pupil']}"/>
{''.join(f'<path d="M{4+36*math.sin(a)},{-4+62*math.cos(a)} L{4+50*math.sin(a)},{-4+86*math.cos(a)}" stroke="#ffd08a" stroke-width="4.5" opacity=".8"/>' for a in (-1.1, -.75, -.4, -.05, .3, .65, 1.0))}
<ellipse cx="{4+h*24}" cy="-52" rx="24" ry="32" fill="#fff"/><ellipse cx="{4-h*24}" cy="42" rx="14" ry="19" fill="#fff"/><circle cx="{4+h*30}" cy="24" r="7" fill="#fff"/></g></g>
<path d="M70,74 C52,100 30,110 -8,112 C24,102 52,94 70,74Z" fill="{c['low']}"/><path d="{lash}" fill="{c['lash']}"/><path d="M-44,-150 C-6,-172 46,-168 84,-136 C50,-156 4,-162 -44,-150Z" fill="{c['fold']}"/></g>"""


def eye_soft(c, sx):
    """绘本：简单的小圆眼 | storybook: simple round eyes."""
    h = -sx
    return f"""<g transform="translate({500+sx*c['ex']},{c['ey']}) scale({sx*c['ew']},{c['eh']})"><defs><linearGradient id="w{sx}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1a20"/><stop offset=".55" stop-color="#7a2c26"/><stop offset="1" stop-color="#d9713c"/></linearGradient></defs><path d="M-58,4 C-54,-62 -24,-84 6,-84 C40,-84 62,-52 62,0 C60,48 36,78 4,78 C-30,78 -56,50 -58,4Z" fill="url(#w{sx})"/><ellipse cx="4" cy="-8" rx="27" ry="38" fill="#2c0d14" opacity=".75"/>
<ellipse cx="{4+h*22}" cy="-36" rx="17" ry="21" fill="#fffdf8"/><circle cx="{4-h*22}" cy="34" r="9" fill="#ffe9c8" opacity=".9"/><path d="M-76,-20 C-60,-84 -26,-108 8,-108 C46,-108 74,-84 88,-40 C92,-38 100,-40 106,-46 C104,-32 96,-24 84,-22 C68,-66 40,-92 6,-92 C-26,-92 -56,-68 -76,-20Z" fill="{c['lash']}"/></g>"""


def eye_chibi(c, sx):
    """Q 版：又大又圆，色块简单 | chibi: big round eyes, flat shapes."""
    h = -sx
    lid = 'M-92,16 C-90,-62 -48,-112 6,-114 C62,-112 98,-60 98,10 C96,68 58,108 4,110 C-50,110 -90,72 -92,16Z'
    return f"""<g transform="translate({500+sx*c['ex']},{c['ey']}) scale({sx*c['ew']},{c['eh']})"><clipPath id="k{sx}"><path d="{lid}"/></clipPath><path d="{lid}" fill="#fff"/><g clip-path="url(#k{sx})"><g transform="translate({c['look']*sx},0)"><ellipse cx="2" cy="4" rx="82" ry="106" fill="#4a101c"/><path d="M-80,16 C-60,48 60,48 84,16 C84,80 50,112 2,112 C-48,112 -80,80 -80,16Z" fill="#e2542e"/><path d="M-58,62 C-30,84 34,84 62,62 C48,98 26,110 2,110 C-22,110 -46,98 -58,62Z" fill="#ffb347"/><ellipse cx="2" cy="2" rx="36" ry="50" fill="#1d060d"/><ellipse cx="{2+h*32}" cy="-44" rx="28" ry="34" fill="#fff"/><circle cx="{2-h*34}" cy="44" r="15" fill="#fff"/><circle cx="{2-h*12}" cy="74" r="8" fill="#fff" opacity=".9"/></g></g>
<path d="M-108,20 C-106,-72 -56,-132 6,-134 C66,-134 104,-92 114,-44 C124,-42 134,-46 142,-54 C140,-34 130,-22 114,-18 C110,-4 108,8 104,20 C96,-52 60,-98 6,-98 C-48,-98 -88,-48 -108,20Z" fill="{c['lash']}"/></g>"""


def eye(P, side):
    """局部坐标：外眼角为 +x；side=1 在画面右侧 | local coordinates, outer corner is +x."""
    c = P
    g = f'g{side}'.replace('-', 'm')
    sx = side
    lid = 'M-82,2 C-78,-50 -46,-92 6,-96 C58,-98 92,-58 96,2 C94,42 72,84 26,89 C-22,92 -66,62 -82,2 Z'
    lash = 'M-95,10 C-90,-46 -52,-108 8,-112 C54,-114 88,-88 104,-48 C111,-44 119,-46 127,-51 C126,-38 119,-27 110,-20 C108,-6 107,16 101,36 C99,12 92,-18 78,-40 C60,-68 34,-80 6,-79 C-38,-77 -72,-42 -95,10 Z'
    hx = -1 * sx  # 高光永远在画面左上 | highlight always upper-left on screen
    return f'''<g transform="translate({500+sx*c['ex']},{c['ey']}) scale({sx*c['ew']},{c['eh']}) rotate({c['tilt']})">
<defs><linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1">{''.join(f'<stop offset="{o}" stop-color="{k}"/>' for o, k in c['iris'])}</linearGradient><clipPath id="c{g}"><path d="{lid}"/></clipPath>
<radialGradient id="r{g}" cx=".5" cy=".92" r=".62"><stop offset="0" stop-color="{c['glow']}" stop-opacity="1"/><stop offset=".55" stop-color="{c['glow']}" stop-opacity=".55"/><stop offset="1" stop-color="{c['glow']}" stop-opacity="0"/></radialGradient></defs>
<path d="{lid}" fill="{c['white']}"/><g clip-path="url(#c{g})"><g transform="translate({c['look']*sx},0)"><g transform="scale({c['is_']},1.0)"><ellipse cx="2" cy="-2" rx="68" ry="91" fill="{c['rim']}"/><ellipse cx="2" cy="-2" rx="61" ry="85" fill="url(#{g})"/>
<ellipse cx="2" cy="-2" rx="61" ry="85" fill="url(#r{g})"/><path d="M-40,38 C-28,70 30,72 44,38 C34,58 -24,58 -40,38Z" fill="{c['spark']}" opacity=".75"/><ellipse cx="2" cy="-6" rx="25" ry="39" fill="{c['pupil']}"/></g>
<path d="M-90,-100 H110 V-34 C70,-62 -40,-66 -90,-6Z" fill="{c['lidshade']}" opacity="{c['ls']}"/>
<ellipse cx="{2+hx*26}" cy="-40" rx="21" ry="27" fill="#fff" transform="rotate({-14*sx} {2+hx*26} -40)"/><ellipse cx="{2-hx*28}" cy="38" rx="11" ry="13" fill="#fff" opacity=".92"/><circle cx="{2-hx*13}" cy="58" r="5.5" fill="#fff" opacity=".8"/></g></g>
<path d="M88,46 C80,76 58,94 26,97 C8,98 -10,97 -24,92 C6,93 60,88 88,46Z" fill="{c['low']}"/><path d="{lash}" fill="{c['lash']}"/>
<path d="M-40,-119 C-10,-134 30,-134 60,-116 C72,-108 82,-98 88,-88 C62,-116 24,-130 -40,-119Z" fill="{c['fold']}" opacity=".55"/></g>'''


def brow(P, sx):
    c = P
    return f'<path transform="translate({500+sx*c["bx"]},{c["by"]}) scale({sx},1) rotate({c["btilt"]})" d="M-66,6 C-36,-18 26,-26 74,4 C30,-10 -28,-4 -63,16 C-70,18 -72,10 -66,6Z" fill="{c["brow"]}"/>'


BASE = dict(
    ex=178,
    ey=634,
    ew=1.14,
    eh=1.11,
    tilt=4,
    look=7,
    is_=1.12,
    white='#fffaf6',
    rim='#2a0a12',
    iris=[(0, '#1c050e'), (0.42, '#560f1c'), (0.72, '#b02a22'), (1, '#ff8a3c')],
    glow='#ffc25a',
    spark='#ffe9a8',
    pupil='#16040a',
    lidshade='#5a2a4a',
    ls=0.30,
    low='#8a3a34',
    lash='#2b0d14',
    fold='#9a4a40',
    bx=186,
    by=478,
    btilt=4,
    brow='#8c2c22',
    blush='#ff7c6c',
    bl=0.42,
    mouth='smile',
    kind='std',
    brows=1,
    ml='#7a2622',
    nose='#d98a74',
)


def svg(P, part='all'):
    c = {**BASE, **P}
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="4096" height="4096">']
    if part == 'all':
        o.append(
            f'<defs><radialGradient id="bl"><stop offset="0" stop-color="{c["blush"]}" stop-opacity="{c["bl"]}"/><stop offset=".5" stop-color="{c["blush"]}" stop-opacity="{c["bl"]*.55}"/><stop offset="1" stop-color="{c["blush"]}" stop-opacity="0"/></radialGradient></defs>'
        )
        for s in (-1, 1):
            o.append(f'<ellipse cx="{500+s*222}" cy="768" rx="92" ry="52" fill="url(#bl)"/>')
            if c.get('hatch', 1):
                o += [
                    f'<path d="M{500+s*222+k*22-6},780 l10,-24" stroke="{c["blush"]}" stroke-width="5" stroke-linecap="round" opacity=".75"/>'
                    for k in (-1, 0, 1)
                ]
        o.append(
            f'<path d="M497,768 C503,775 503,781 495,784 C499,780 499,774 497,768Z" fill="{c["nose"]}" stroke="{c["nose"]}" stroke-width="2.5"/>'
        )
        if c['mouth'] == 'smile':
            o.append(
                f'<path d="M456,842 C472,860 528,860 544,842 C532,868 468,868 456,842Z" fill="{c["ml"]}" stroke="{c["ml"]}" stroke-width="3" stroke-linejoin="round"/><path d="M488,878 C496,881 504,881 512,878" stroke="{c["nose"]}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>'
            )
        else:
            o.append(
                f'<path d="M457,836 C480,845 520,845 543,836 C541,868 522,884 500,884 C478,884 459,868 457,836Z" fill="#a8323a" stroke="{c["ml"]}" stroke-width="5" stroke-linejoin="round"/><path d="M474,871 C486,858 514,858 526,871 C518,880 510,883 500,883 C490,883 482,880 474,871Z" fill="#f58a86"/><path d="M464,840 C484,847 516,847 536,840 L533,850 C514,854 486,854 467,850Z" fill="#fff"/>'
            )
    E = dict(std=eye, retro=eye_retro, soft=eye_soft, chibi=eye_chibi)[c['kind']]
    o += [E(c, -1), E(c, 1), brow(c, -1), brow(c, 1), '</svg>']
    return ''.join(o)
