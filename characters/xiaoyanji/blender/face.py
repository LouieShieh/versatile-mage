"""脸部贴图（SVG）| Face textures painted as SVG: colour, glow and roughness."""

import math

S = 2400
C0 = S / 2


def pt(x, y):
    return f'{x:.1f},{y:.1f}'


class Eye:
    def __init__(
        s,
        a=165,
        hu=180,
        hl=120,
        yi=20,
        yo=-10,
        tilt=0,
        peak=0.0,
        low=0.0,
        lid=0.0,
        x=372,
        y=95,
        iris=('#2a0a06', '#7a1c0a', '#ff8a2a', '#ffe29a'),
        ring='#1d0504',
        pupil='flame',
        pupc='#160303',
        irx=0.76,
        iry=0.93,
        icy=-4,
        icx=-6,
        lash='#2b0a08',
        lash2='#a3301a',
        lashw=30,
        flicks=2,
        white='#fff8f0',
        shade='#d9a7a0',
        crease='#b2563c',
        stars=False,
        slit=False,
        hl_c='#ffffff',
        glowc='#ffb347',
    ):
        s.__dict__.update({k: v for k, v in locals().items() if k != 's'})

    def lids(s):
        a, hu, hl = s.a, s.hu, s.hl
        p = s.peak * a
        up = [(-a, s.yi), (-a * 0.82 + p, -hu * 1.22), (a * 0.62 + p, -hu * 1.30), (a, s.yo)]
        lo = [(a, s.yo), (a * 0.80, hl * 1.28 + s.low), (-a * 0.62, hl * 1.36 - s.low), (-a, s.yi)]
        if s.lid:  # 半垂眼皮 | half-lowered lid
            up = [(-a, s.yi - 6), (-a * 0.7, -hu * (1.2 - s.lid) - 10), (a * 0.5, -hu * (1.3 - s.lid * 1.05)), (a, s.yo)]
        return up, lo


def bez(P, n=40):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append(tuple(u**3 * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t**3 * P[3][k] for k in (0, 1)))
    return out


def poly(P):
    return 'M' + 'L'.join(pt(*p) for p in P) + 'Z'


def offset(P, wf):
    out = []
    n = len(P) - 1
    for i, p in enumerate(P):
        q0, q1 = P[max(i - 1, 0)], P[min(i + 1, n)]
        dx, dy = q1[0] - q0[0], q1[1] - q0[1]
        L = math.hypot(dx, dy) or 1
        w = wf(i / n)
        out.append((p[0] + dy / L * w, p[1] - dx / L * w))
    return out


def flame_shape(h, w, x=0, y=0):
    return f'M{pt(x, y-h)} C{pt(x+w*.25, y-h*.55)} {pt(x+w*1.15, y-h*.25)} {pt(x+w*.9, y+h*.35)} C{pt(x+w*.7, y+h*.8)} {pt(x-w*.7, y+h*.8)} {pt(x-w*.9, y+h*.35)} C{pt(x-w*1.05, y-h*.05)} {pt(x-w*.35, y-h*.2)} {pt(x, y-h)}Z'


def star(r, r2, n, x=0, y=0, a0=-90):
    return poly(
        [
            (
                x + (r if i % 2 == 0 else r2) * math.cos(math.radians(a0 + i * 180 / n)),
                y + (r if i % 2 == 0 else r2) * math.sin(math.radians(a0 + i * 180 / n)),
            )
            for i in range(2 * n)
        ]
    )


def datura(r, x=0, y=0, n=5):
    d = ''
    for i in range(n):
        a = -90 + i * 360 / n
        A = lambda da, rr: (x + rr * math.cos(math.radians(a + da)), y + rr * math.sin(math.radians(a + da)))
        d += f'M{pt(x, y)} C{pt(*A(-42, r*.6))} {pt(*A(-22, r*.8))} {pt(*A(0, r))} C{pt(*A(22, r*.8))} {pt(*A(42, r*.6))} {pt(x, y)}Z '
    return d


def eye_svg(e, uid, side, mode):
    """一只眼睛的 SVG；side=+1 是画面右侧 | SVG of one eye; side=+1 is screen right; mode: color, glow or mask"""
    up, lo = e.lids()
    U = bez(up)
    L = bez(lo)
    shape = poly(U + L[1:])
    a, hu = e.a, e.hu
    rx, ry = a * e.irx, hu * e.iry
    cx, cy = e.icx, e.icy
    g = f'transform="translate({C0 + side * e.x},{C0 + e.y}) scale({side},1) rotate({e.tilt})"'
    if mode == 'mask':
        return f'<g {g}><path d="{shape}" fill="#fff"/></g>'
    pp = {
        'flame': flame_shape(ry * 0.50, rx * 0.36, cx, cy + 6),
        'round': f'M{pt(cx-rx*.40, cy)} a{rx*.40:.1f},{ry*.44:.1f} 0 1 0 {rx*.8:.1f},0 a{rx*.40:.1f},{ry*.44:.1f} 0 1 0 {-rx*.8:.1f},0Z',
        'slit': f'M{pt(cx, cy-ry*.72)} C{pt(cx+rx*.30, cy-ry*.2)} {pt(cx+rx*.30, cy+ry*.3)} {pt(cx, cy+ry*.74)} C{pt(cx-rx*.30, cy+ry*.3)} {pt(cx-rx*.30, cy-ry*.2)} {pt(cx, cy-ry*.72)}Z',
        'star': star(ry * 0.52, ry * 0.20, 4, cx, cy),
        'datura': datura(ry * 0.54, cx, cy + 4),
        'drop': flame_shape(ry * 0.42, rx * 0.30, cx, cy + 10),
    }[e.pupil]
    i = e.iris
    o = []
    tongues = ''.join(
        f'<path d="{flame_shape(ry*.34*q, rx*.13*q, cx + rx*px, cy + ry*py)}" fill="{i[3]}" opacity="{op}"/>'
        for px, py, q, op in [
            (-0.62, 0.30, 0.8, 0.55),
            (-0.36, 0.56, 1.0, 0.75),
            (0, 0.68, 1.15, 0.9),
            (0.36, 0.56, 1.0, 0.75),
            (0.62, 0.30, 0.8, 0.55),
        ]
    )
    defs = f'''<defs><clipPath id="c{uid}"><path d="{shape}"/></clipPath><clipPath id="i{uid}"><ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}"/></clipPath>
<linearGradient id="g{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{i[0]}"/><stop offset=".38" stop-color="{i[1]}"/><stop offset=".78" stop-color="{i[2]}"/><stop offset="1" stop-color="{i[3]}"/></linearGradient>
<radialGradient id="r{uid}" cx=".5" cy=".92" r=".62"><stop offset="0" stop-color="{i[3]}" stop-opacity=".95"/><stop offset=".45" stop-color="{i[2]}" stop-opacity=".55"/><stop offset="1" stop-color="{i[2]}" stop-opacity="0"/></radialGradient>
<linearGradient id="w{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{e.shade}"/><stop offset=".45" stop-color="{e.white}"/><stop offset="1" stop-color="{e.white}"/></linearGradient>
<linearGradient id="l{uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{e.lash2}"/><stop offset=".25" stop-color="{e.lash}"/><stop offset=".75" stop-color="{e.lash}"/><stop offset="1" stop-color="{e.lash2}"/></linearGradient></defs>'''
    if mode == 'glow':
        return f'{defs}<g {g}><g clip-path="url(#c{uid})"><g clip-path="url(#i{uid})"><ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#r{uid})" opacity=".85"/><g filter="url(#b4)">{tongues}</g><path d="{pp}" fill="#000"/></g></g></g>'
    o.append(f'<path d="{shape}" fill="{e.shade}" filter="url(#b14)" opacity=".55" transform="scale(1.07)"/>')
    o.append(f'<path d="{shape}" fill="url(#w{uid})"/><g clip-path="url(#c{uid})">')
    o.append(f'<g clip-path="url(#i{uid})"><ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#g{uid})"/>')
    import random

    R = random.Random(7)
    for k in range(46):  # 虹膜放射纹 | iris fibres
        an = k / 46 * 2 * math.pi + R.uniform(-0.05, 0.05)
        r0, r1 = R.uniform(0.45, 0.6), R.uniform(0.82, 0.96)
        o.append(
            f'<line x1="{cx+rx*r0*math.cos(an):.1f}" y1="{cy+ry*r0*math.sin(an):.1f}" x2="{cx+rx*r1*math.cos(an):.1f}" y2="{cy+ry*r1*math.sin(an):.1f}" stroke="{i[3] if math.sin(an) > -.1 else i[2]}" stroke-width="{R.uniform(2,5):.1f}" opacity="{.16 + .26*max(0, math.sin(an)):.2f}" stroke-linecap="round"/>'
        )
    o.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#r{uid})"/><g filter="url(#b3)">{tongues}</g>')
    o.append(f'<path d="{pp}" fill="{i[2]}" filter="url(#b8)" opacity=".5" transform="translate(0,6)"/><path d="{pp}" fill="{e.pupc}"/>')
    if e.stars:
        for sx, sy, r in [(-0.5, 0.12, 11), (0.48, -0.02, 14), (0.22, 0.60, 9), (-0.22, 0.72, 8), (0.62, 0.36, 8), (-0.12, -0.58, 8)]:
            o.append(f'<path d="{star(r*1.6, r*.42, 4, cx+rx*sx, cy+ry*sy)}" fill="#fff" opacity=".9"/>')
    o.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx-5}" ry="{ry-5}" fill="none" stroke="{e.ring}" stroke-width="15" opacity=".92"/></g>')
    sh = poly(U + [(p[0], p[1] + 58) for p in reversed(U)])
    o.append(f'<path d="{sh}" fill="{e.lash}" opacity=".42" filter="url(#b14)"/></g>')
    # 上睫毛 | upper lash
    W = e.lashw
    O = offset(U, lambda t: W * (0.22 + 0.78 * min(1, t * 2.2)) * (1 if t < 0.82 else 1 - 0.28 * (t - 0.82) / 0.18))
    o.append(f'<path d="{poly(U + O[::-1])}" fill="url(#l{uid})" stroke="{e.lash}" stroke-width="3" stroke-linejoin="round"/>')
    for k in range(e.flicks):
        t = 0.985 - k * 0.15
        q = U[int(t * 40)]
        an = math.radians(-22 - k * 24)
        Lk = (74 - k * 16) * W / 30
        bx, by = q
        tx, ty = bx + math.cos(an) * Lk, by + math.sin(an) * Lk
        nx, ny = -math.sin(an) * W * 0.46, math.cos(an) * W * 0.46
        o.append(
            f'<path d="M{pt(bx-nx*1.0-12, by-ny*1.0-W*.35)} Q{pt((bx+tx)/2-nx*.3, (by+ty)/2-ny*.3-8)} {pt(tx, ty)} Q{pt((bx+tx)/2+nx*.9, (by+ty)/2+ny*.9+6)} {pt(bx+nx-6, by+ny*.8)}Z" fill="{e.lash}"/>'
        )
    LL = bez(lo)[3:19]
    o.append(f'<path d="{poly(LL + offset(LL, lambda t: -7 * math.sin(math.pi * min(1, t * 1.05)))[::-1])}" fill="{e.lash2}"/>')
    cr = offset(U, lambda t: W + 24 + 6 * math.sin(math.pi * t))[6:36]
    o.append(f'<path d="{poly(cr + offset(cr, lambda t: 6.5 * math.sin(math.pi * t))[::-1])}" fill="{e.crease}" opacity=".75"/>')
    # 高光（不镜像，保持光源一致）| highlights share one light direction
    m = f'transform="scale({side},1) rotate({-e.tilt * side * 1:.1f})"'
    H = f'<g clip-path="url(#c{uid})"><g {m}><ellipse cx="{-rx*.36 + cx*side}" cy="{cy-ry*.40}" rx="{rx*.25}" ry="{ry*.24}" fill="{e.hl_c}" transform="rotate(-18 {-rx*.36} {cy-ry*.40})"/><circle cx="{rx*.42 + cx*side}" cy="{cy+ry*.38}" r="{rx*.115}" fill="{e.hl_c}" opacity=".95"/><circle cx="{-rx*.02 + cx*side}" cy="{cy-ry*.62}" r="{rx*.07}" fill="{e.hl_c}" opacity=".9"/></g></g>'
    return f'{defs}<g {g}>{"".join(o)}{H}</g>'


def closed_svg(e, side, kind='happy'):
    s = 1 if kind == 'happy' else -1
    a = e.a * 0.92
    y0 = 34 if s > 0 else -4
    h = 92 * s if s > 0 else -62
    U = bez([(-a, y0), (-a * 0.5, y0 - h * 1.35), (a * 0.5, y0 - h * 1.35), (a, y0)])
    W = 24
    O = offset(U, lambda t: W * (0.25 + 0.75 * math.sin(math.pi * min(1, t * 0.9 + 0.08))))
    q = U[-1]
    fl = f'<path d="M{pt(q[0]-14, q[1]-20)} Q{pt(q[0]+26, q[1]-6*s)} {pt(q[0]+58, q[1]-26)} Q{pt(q[0]+30, q[1]+14)} {pt(q[0]-8, q[1]+6)}Z" fill="{e.lash}"/>'
    return f'<g transform="translate({C0+side*e.x},{C0+e.y+10}) scale({side},1) rotate({e.tilt})"><path d="{poly(U+O[::-1])}" fill="{e.lash}" stroke="{e.lash}" stroke-width="4" stroke-linejoin="round"/>{fl}</g>'


def brow_svg(b, side):
    """b: x,y,len,ang,arch,w,color,shape"""
    L = b.get('len', 190)
    P = [(-L * 0.5, 0), (-L * 0.15, -b.get('arch', 26) * 1.3), (L * 0.2, -b.get('arch', 26) * 1.2), (L * 0.5, b.get('drop', 6))]
    U = bez(P)
    w = b.get('w', 20)
    wf = {
        'taper': lambda t: w * (1 - t) ** 0.55 * min(1, 0.55 + t * 4),
        'oval': lambda t: w * math.sin(math.pi * min(1, max(0, t * 0.94 + 0.03))) ** 0.6,
        'flame': lambda t: w * (1 - t) ** 0.7 * (1 + 0.25 * math.sin(t * 14)),
    }[b.get('shape', 'taper')]
    A, B = offset(U, lambda t: wf(t) * 0.5), offset(U, lambda t: -wf(t) * 0.5)
    return f'<g transform="translate({C0+side*b.get("x",372)},{C0+b.get("y",-190)}) scale({side},1) rotate({b.get("ang",0)})"><path d="{poly(A+B[::-1])}" fill="{b.get("color","#8a2f18")}" stroke="{b.get("color","#8a2f18")}" stroke-width="3" stroke-linejoin="round"/></g>'


def mouth_svg(m):
    k = m['kind']
    y = C0 + m.get('y', 400)
    c = m.get('line', '#8c2a1c')
    w = m.get('w', 70)
    x = C0
    o = ''
    if k == 'open':
        h = m.get('h', 62)
        d = f'M{pt(x-w, y)} C{pt(x-w*.5, y+12)} {pt(x+w*.5, y+12)} {pt(x+w, y)} C{pt(x+w*.86, y+h*1.05)} {pt(x+w*.35, y+h*1.35)} {pt(x, y+h*1.32)} C{pt(x-w*.35, y+h*1.35)} {pt(x-w*.86, y+h*1.05)} {pt(x-w, y)}Z'
        o = f'<clipPath id="mc"><path d="{d}"/></clipPath><path d="{d}" fill="#6e1712"/><g clip-path="url(#mc)"><ellipse cx="{x}" cy="{y+h*1.22}" rx="{w*.62}" ry="{h*.58}" fill="#ff8f7c"/><ellipse cx="{x-w*.12}" cy="{y+h*.92}" rx="{w*.26}" ry="{h*.12}" fill="#ffc0ae" opacity=".7"/><path d="M{pt(x-w*.8, y-6)} L{pt(x+w*.8, y-6)} L{pt(x+w*.62, y+h*.24)} Q{pt(x, y+h*.36)} {pt(x-w*.62, y+h*.24)}Z" fill="#fffaf2"/></g><path d="{d}" fill="none" stroke="{c}" stroke-width="8" stroke-linejoin="round"/>'
        if m.get('fang'):
            o += f'<path d="M{pt(x+w*.38, y+6)} l22,0 l-9,30Z" fill="#fffaf2" stroke="{c}" stroke-width="4" stroke-linejoin="round"/>'
    elif k == 'cat':
        o = f'<path d="M{pt(x-w, y-10)} C{pt(x-w*.85, y+30)} {pt(x-w*.2, y+34)} {pt(x, y)} C{pt(x+w*.2, y+34)} {pt(x+w*.85, y+30)} {pt(x+w, y-10)}" fill="none" stroke="{c}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>'
    elif k == 'gentle':
        o = f'<path d="M{pt(x-w, y-4)} C{pt(x-w*.5, y+26)} {pt(x+w*.5, y+26)} {pt(x+w, y-4)}" fill="none" stroke="{c}" stroke-width="11" stroke-linecap="round"/><ellipse cx="{x}" cy="{y+4}" rx="{w*.55}" ry="13" fill="#f0654d" opacity=".8" filter="url(#b3)"/><ellipse cx="{x}" cy="{y+44}" rx="{w*.4}" ry="8" fill="{c}" opacity=".18" filter="url(#b8)"/>'
    elif k == 'smirk':
        o = f'<path d="M{pt(x-w*.8, y+10)} C{pt(x-w*.3, y+34)} {pt(x+w*.45, y+26)} {pt(x+w*1.1, y-24)}" fill="none" stroke="{c}" stroke-width="13" stroke-linecap="round"/><path d="M{pt(x+w*1.1, y-24)} q14,-6 16,-20" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round"/><path d="M{pt(x+w*.34, y+22)} l34,-13 l-6,44Z" fill="#fffaf2" stroke="{c}" stroke-width="6" stroke-linejoin="round"/>'
    elif k == 'o':
        o = f'<ellipse cx="{x}" cy="{y}" rx="{w*.42}" ry="{w*.5}" fill="#7a1b14" stroke="{c}" stroke-width="8"/><ellipse cx="{x}" cy="{y+w*.24}" rx="{w*.26}" ry="{w*.2}" fill="#ff8f7c"/>'
    elif k == 'pout':
        o = f'<path d="M{pt(x-w*.6, y+8)} C{pt(x-w*.2, y-16)} {pt(x+w*.2, y-16)} {pt(x+w*.6, y+8)}" fill="none" stroke="{c}" stroke-width="12" stroke-linecap="round"/><ellipse cx="{x}" cy="{y+34}" rx="{w*.35}" ry="8" fill="{c}" opacity=".22" filter="url(#b8)"/>'
    return o


FILT = ''.join(
    f'<filter id="b{n}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="{n}"/></filter>'
    for n in (3, 4, 8, 14, 40, 70, 110)
)


def face_svgs(f):
    """返回 {color, glow, orm, blink} | SVG strings for one face."""
    e = f['eye']
    sk = f['skin']
    bl = f.get('blush', '#ff6a45')
    head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}"><defs>{FILT}</defs>'
    base = f'<rect width="{S}" height="{S}" fill="{sk[0]}"/><ellipse cx="{C0}" cy="{C0+1010}" rx="900" ry="330" fill="{sk[1]}" filter="url(#b110)" opacity=".8"/><ellipse cx="{C0}" cy="{C0-900}" rx="950" ry="330" fill="{sk[1]}" filter="url(#b110)" opacity=".55"/>'
    bx, by = f.get('blushpos', (560, 300))
    ba = f.get('blusha', 0.55)
    for s in (-1, 1):
        base += f'<ellipse cx="{C0+s*bx}" cy="{C0+by}" rx="190" ry="125" fill="{bl}" filter="url(#b70)" opacity="{ba}"/>'
        if f.get('hatch', True):
            for i in range(3):
                base += f'<line x1="{C0+s*(bx-46+i*42)+12}" y1="{C0+by-30}" x2="{C0+s*(bx-46+i*42)-12}" y2="{C0+by+22}" stroke="{bl}" stroke-width="11" stroke-linecap="round" opacity=".62"/>'
    base += f'<ellipse cx="{C0}" cy="{C0+262}" rx="26" ry="11" fill="{bl}" opacity=".55" filter="url(#b8)"/><ellipse cx="{C0-4}" cy="{C0+222}" rx="13" ry="10" fill="#fff" opacity=".55" filter="url(#b4)"/>'
    marks = f.get('marks', '')
    brows = ''.join(brow_svg(f['brow'], s) for s in (-1, 1))
    mouth = mouth_svg(f['mouth'])
    eyes = ''.join(eye_svg({1: e, -1: f.get('eyeR', e)}[s], 'LR'[s > 0], s, 'color') for s in (-1, 1))
    col = head + base + marks + eyes + mouth + brows + '</svg>'
    blink = head + base + marks + ''.join(closed_svg(e, s, f.get('closed', 'happy')) for s in (-1, 1)) + mouth + brows + '</svg>'
    gl = f.get('glowmarks', marks)
    warm = f'<rect width="{S}" height="{S}" fill="{f.get("inner", "#3a1c10")}"/>' + ''.join(
        f'<ellipse cx="{C0+s*bx}" cy="{C0+by}" rx="190" ry="125" fill="{bl}" filter="url(#b70)" opacity=".16"/>' for s in (-1, 1)
    )
    glow = head + warm + gl + ''.join(eye_svg({1: e, -1: f.get('eyeR', e)}[s], 'LR'[s > 0], s, 'glow') for s in (-1, 1)) + '</svg>'
    ro = f.get('rough', 0.42)
    g = int(ro * 255)
    mask = ''.join(eye_svg({1: e, -1: f.get('eyeR', e)}[s], 'LR'[s > 0], s, 'mask') for s in (-1, 1)).replace('#fff', 'rgb(255,58,0)')
    orm = head + f'<rect width="{S}" height="{S}" fill="rgb(255,{g},0)"/>' + mask + '</svg>'
    return dict(color=col, glow=glow, orm=orm, blink=blink)
