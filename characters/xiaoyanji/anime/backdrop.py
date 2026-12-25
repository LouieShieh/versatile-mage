"""每种画风自己的背景 | One backdrop per style, drawn as vectors."""

import numpy as np
from raster import OUT, raster


def flame(x, y, s, a, cs, op=1, rot=0):
    """小火苗 | small flame: three nested tongues."""
    p = 'M0,0 C-34,-6 -44,-44 -22,-74 C-20,-58 -10,-54 -6,-62 C-12,-92 4,-112 14,-126 C14,-98 42,-78 40,-42 C39,-16 22,-2 0,0Z'
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s*a},{s})" opacity="{op}"><path d="{p}" fill="{cs[0]}"/><path d="{p}" fill="{cs[1]}" transform="translate(0,-4) scale(.68)"/><path d="{p}" fill="{cs[2]}" transform="translate(1,-6) scale(.36)"/></g>'


FL = [
    'M0,0 C-34,-6 -44,-44 -22,-74 C-20,-58 -10,-54 -6,-62 C-12,-92 4,-112 14,-126 C14,-98 42,-78 40,-42 C39,-16 22,-2 0,0Z',
    'M0,0 C-30,-4 -40,-34 -26,-58 C-14,-78 -22,-100 -8,-128 C2,-108 22,-96 20,-72 C26,-78 28,-86 27,-94 C42,-70 42,-10 0,0Z',
    'M0,0 C-28,-2 -36,-30 -20,-54 C-8,-72 4,-84 -2,-112 C22,-96 40,-60 32,-30 C27,-10 16,0 0,0Z',
]


def flame2(x, y, s, i, c, rot, soft):
    """三种火苗外形，可选渐变 | three flame silhouettes, optional gradients."""
    p = FL[i % 3]
    f = (lambda k: f'url(#f{k})') if soft else (lambda k: c[k])
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})"><path d="{p}" fill="{f(0)}"/><path d="{p}" fill="{f(1)}" transform="translate(0,-4) scale(.68)"/><path d="{p}" fill="{f(2)}" transform="translate(1,-6) scale(.36)"/><path d="{p}" fill="{c[0]}" transform="translate(6,-140) scale(.13)" opacity=".9"/><circle cx="-22" cy="-112" r="4.5" fill="{c[1]}"/></g>'


def cloud(R, x, y, w, c1, c2):
    o = []
    b = [
        (
            x + w * (t - 0.5) * 1.0,
            y - w * 0.22 * np.sin(np.pi * t) * R.uniform(0.5, 1.15),
            w * R.uniform(0.09, 0.17) * (0.55 + np.sin(np.pi * t)),
        )
        for t in np.linspace(0.03, 0.97, 11)
    ]
    o += [f'<circle cx="{a:.0f}" cy="{b_:.0f}" r="{r:.0f}" fill="{c1}"/>' for a, b_, r in b]
    o += [f'<circle cx="{a+r*.18:.0f}" cy="{b_+r*.38:.0f}" r="{r*.86:.0f}" fill="{c2}"/>' for a, b_, r in b]
    return f'<g>{"".join(o)}<rect x="{x-w*.55:.0f}" y="{y:.0f}" width="{w*1.1:.0f}" height="{w*.12:.0f}" rx="{w*.06:.0f}" fill="{c2}"/></g>'


def street(W, H):
    """黄昏的住宅街 | a residential street at dusk."""
    R = np.random.RandomState(4)
    o = [
        '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a8fd6"/><stop offset=".34" stop-color="#a9c8ea"/><stop offset=".60" stop-color="#ffe0bd"/><stop offset=".80" stop-color="#ffb98a"/></linearGradient><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98f86"/><stop offset="1" stop-color="#8e6c86"/></linearGradient></defs>',
        f'<rect width="{W}" height="{H}" fill="url(#s)"/>',
    ]
    o += [
        cloud(R, W * 0.16, H * 0.40, W * 0.62, '#fff6ea', '#f7cdb8'),
        cloud(R, W * 0.90, H * 0.31, W * 0.60, '#fffaf0', '#f9d6c0'),
        cloud(R, W * 0.52, H * 0.15, W * 0.36, '#ffffff', '#dfe6f4'),
    ]
    y0 = H * 0.80
    for x, w, h, c, rf in [
        (-0.06, 0.30, 0.20, '#e9cdb6', '#8f5a5c'),
        (0.20, 0.20, 0.13, '#dcb9a8', '#6f5670'),
        (0.72, 0.22, 0.15, '#e6c6b2', '#7a5268'),
        (0.88, 0.24, 0.23, '#f0d6bd', '#94595a'),
    ]:
        a, b, t = x * W, (x + w) * W, y0 - h * H * 0.62
        o.append(
            f'<rect x="{a}" y="{t}" width="{b-a}" height="{H}" fill="{c}"/><path d="M{a-W*.02},{t} L{a+(b-a)*.22},{t-h*H*.38} H{b-(b-a)*.22} L{b+W*.02},{t}Z" fill="{rf}"/>'
        )
        for i in range(3):
            for j in range(2):
                o.append(
                    f'<rect x="{a+(b-a)*(.14+.28*i)}" y="{t+H*.022+j*H*.055}" width="{(b-a)*.16}" height="{H*.032}" fill="{"#ffe9a6" if (i+j) % 2 else "#8b8fae"}"/>'
                )
    o.append(
        f'<path d="M0,{y0} H{W} V{H} H0Z" fill="url(#gr)"/><path d="M{W*.30},{H} L{W*.45},{y0} H{W*.56} L{W*.78},{H}Z" fill="#b98a92"/><path d="M0,{y0} H{W*.44} L{W*.24},{H} H0Z" fill="#a8b184" opacity=".85"/><path d="M{W},{y0} H{W*.57} L{W*.86},{H} H{W}Z" fill="#a8b184" opacity=".85"/>'
    )
    for x, h in ((0.10, 0.62), (0.93, 0.56)):
        o.append(
            f'<rect x="{x*W-W*.007}" y="{y0-h*H}" width="{W*.014}" height="{h*H}" fill="#54455e"/><rect x="{x*W-W*.075}" y="{y0-h*H+H*.02}" width="{W*.15}" height="{H*.006}" fill="#54455e"/><rect x="{x*W-W*.055}" y="{y0-h*H+H*.05}" width="{W*.11}" height="{H*.005}" fill="#54455e"/>'
        )
    for k, (dy, sg) in enumerate(((0.02, 0.05), (0.022, 0.075), (0.05, 0.10))):
        o.append(
            f'<path d="M{-W*.2},{y0-(.60-dy)*H} Q{-W*.05},{y0-(.55-dy)*H} {.10*W},{y0-(.62-dy)*H} Q{.5*W},{y0-(.59-dy-sg)*H} {.93*W},{y0-(.56-dy)*H} T{W*1.3},{y0-(.55-dy)*H}" stroke="#54455e" stroke-width="{W*.0022}" fill="none"/>'
        )
    return ''.join(o)


def bokeh(W, H):
    R = np.random.RandomState(9)
    o = [
        '<defs><linearGradient id="s" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#ffe9c4"/><stop offset=".45" stop-color="#f6b98e"/><stop offset="1" stop-color="#8c4a5e"/></linearGradient><filter id="b"><feGaussianBlur stdDeviation="55"/></filter><filter id="b2"><feGaussianBlur stdDeviation="3"/></filter></defs>',
        f'<rect width="{W}" height="{H}" fill="url(#s)"/><g filter="url(#b)">',
    ]
    for i in range(30):
        o.append(
            f'<ellipse cx="{R.uniform(0, W):.0f}" cy="{H*R.uniform(.45, 1.05):.0f}" rx="{R.uniform(60, 200):.0f}" ry="{R.uniform(50, 150):.0f}" fill="{R.choice(["#7d9a5e", "#a7b36a", "#c96a4e", "#5c6f58", "#e58a5a", "#8a3f55"])}" opacity=".75"/>'
        )
    o.append(f'<circle cx="{W*.18}" cy="{H*.12}" r="{W*.28}" fill="#fffbe6"/></g><g filter="url(#b2)">')
    for i in range(46):
        r = R.uniform(14, 70)
        o.append(
            f'<circle cx="{R.uniform(0, W):.0f}" cy="{R.uniform(0, H):.0f}" r="{r:.0f}" fill="{R.choice(["#fff3c4", "#ffd79a", "#ffb48a", "#fff"])}" opacity="{R.uniform(.10, .34):.2f}" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>'
        )
    return ''.join(o) + '</g>'


def star(x, y, r, c='#fff', op=1):
    return f'<path d="M{x},{y-r} Q{x+r*.08},{y-r*.08} {x+r*.62},{y} Q{x+r*.08},{y+r*.08} {x},{y+r} Q{x-r*.08},{y+r*.08} {x-r*.62},{y} Q{x-r*.08},{y-r*.08} {x},{y-r}Z" fill="{c}" opacity="{op}"/>'


def shoujo(W, H):
    R = np.random.RandomState(3)
    o = [
        '<defs><linearGradient id="s" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#4b4a86"/><stop offset=".45" stop-color="#a878a8"/><stop offset="1" stop-color="#f0b39c"/></linearGradient><radialGradient id="m"><stop offset="0" stop-color="#fff3cf"/><stop offset=".8" stop-color="#ffe0a4"/><stop offset="1" stop-color="#ffcf90"/></radialGradient></defs>',
        f'<rect width="{W}" height="{H}" fill="url(#s)"/><circle cx="{W*.5}" cy="{H*.34}" r="{W*.43}" fill="url(#m)"/>',
    ]
    o += [
        cloud(R, W * 0.10, H * 0.66, W * 0.7, '#f6cfc4', '#d79bb0'),
        cloud(R, W * 0.92, H * 0.72, W * 0.8, '#f9d6c2', '#dba0ae'),
        cloud(R, W * 0.5, H * 0.93, W * 1.2, '#fbe0c8', '#e6ae ae'.replace(' ', '')),
    ]
    for i in range(34):
        o.append(star(R.uniform(0, W), R.uniform(0, H * 0.75), R.uniform(8, 46), '#fffbe8', R.uniform(0.55, 1)))
    return ''.join(o)


def paper(W, H):
    R = np.random.RandomState(12)
    o = [f'<rect width="{W}" height="{H}" fill="#fff"/>']

    def blob(x, y, r, c, op):
        n = 16
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        q = r * R.uniform(0.72, 1.15, n)
        P = np.stack([x + np.cos(a) * q * 1.15, y + np.sin(a) * q], 1)
        M = (P + np.roll(P, -1, 0)) / 2
        return (
            f'<path d="M{M[-1][0]:.0f},{M[-1][1]:.0f} '
            + ' '.join(f'Q{p[0]:.0f},{p[1]:.0f} {m[0]:.0f},{m[1]:.0f}' for p, m in zip(P, M))
            + f'Z" fill="{c}" opacity="{op}"/>'
        )

    o += [
        blob(W * 0.36, H * 0.32, W * 0.36, '#ffd9a6', 0.75),
        blob(W * 0.68, H * 0.42, W * 0.34, '#ffc3ae', 0.7),
        blob(W * 0.30, H * 0.66, W * 0.30, '#cfe3c4', 0.7),
        blob(W * 0.72, H * 0.74, W * 0.28, '#bfe0dc', 0.7),
        blob(W * 0.5, H * 0.52, W * 0.34, '#ffe9b8', 0.7),
    ]
    for i in range(26):
        o.append(
            blob(
                R.uniform(0.04, 0.96) * W,
                R.uniform(0.03, 0.97) * H,
                R.uniform(5, 20),
                R.choice(['#f7a07c', '#ffc46a', '#a9cfa4', '#e98a86']),
                0.75,
            )
        )
    for x, y, s, r in [
        (0.10, 0.90, 1.5, -10),
        (0.20, 0.955, 1.0, 8),
        (0.89, 0.92, 1.4, 12),
        (0.80, 0.965, 0.9, -6),
        (0.95, 0.80, 0.8, 4),
        (0.06, 0.77, 0.8, -5),
    ]:
        o.append(
            f'<path d="M{x*W},{y*H} q{8*s},{40*s} {-4*s},{100*s}" stroke="#8fb27e" stroke-width="{7*s}" fill="none"/>'
            + ''.join(
                f'<path d="M0,0 C{-22*s},{-14*s} {-18*s},{-48*s} 0,{-56*s} C{18*s},{-48*s} {22*s},{-14*s} 0,0Z" transform="translate({x*W},{y*H}) rotate({r+k*72})" fill="#f27a5e" opacity=".8"/>'
                for k in range(5)
            )
            + f'<circle cx="{x*W}" cy="{y*H}" r="{10*s}" fill="#ffd36a"/>'
        )
    return ''.join(o)


def stage(W, H):
    R = np.random.RandomState(5)
    cx, cy = W / 2, H * 0.40
    o = [
        '<defs><radialGradient id="s" cx=".5" cy=".38" r=".85"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".30" stop-color="#e98a56"/><stop offset=".62" stop-color="#8a3040"/><stop offset="1" stop-color="#2b1230"/></radialGradient><filter id="b"><feGaussianBlur stdDeviation="22"/></filter></defs>',
        f'<rect width="{W}" height="{H}" fill="url(#s)"/><g filter="url(#b)" opacity=".42">',
    ]
    for a in (-34, -20, -7, 9, 22, 37):
        o.append(
            f'<path d="M{cx},{-H*.1} L{cx+np.tan(np.radians(a-3))*H*1.2},{H*1.1} L{cx+np.tan(np.radians(a+3))*H*1.2},{H*1.1}Z" fill="#ffe7b8" opacity=".55"/>'
        )
    o.append('</g><g fill="none" stroke="#ffe6b0">')
    for r, w, op in ((0.47, 3, 0.8), (0.45, 1.5, 0.7), (0.36, 2, 0.55), (0.24, 1.5, 0.4)):
        o.append(f'<circle cx="{cx}" cy="{cy}" r="{W*r}" stroke-width="{w}" opacity="{op}"/>')
    for i in range(60):
        a = i / 60 * 2 * np.pi
        r0, r1 = W * 0.455, W * (0.468 if i % 5 else 0.485)
        o.append(
            f'<path d="M{cx+np.cos(a)*r0},{cy+np.sin(a)*r0} L{cx+np.cos(a)*r1},{cy+np.sin(a)*r1}" stroke-width="3" opacity=".7"/>'
        )
    for k in range(5):
        o.append(
            f'<path d="M0,0 C{-W*.13},{-W*.10} {-W*.10},{-W*.30} 0,{-W*.36} C{W*.10},{-W*.30} {W*.13},{-W*.10} 0,0Z" transform="translate({cx},{cy}) rotate({k*72})" stroke-width="3" opacity=".55" fill="#ffcf8a" fill-opacity=".07"/>'
        )
    o.append('</g>')
    for i in range(70):
        o.append(
            f'<circle cx="{R.uniform(0, W):.0f}" cy="{R.uniform(0, H):.0f}" r="{R.uniform(1.5, 6):.1f}" fill="#ffe2a0" opacity="{R.uniform(.3, .95):.2f}"/>'
        )
    return ''.join(o)


def dots(W, H):
    o = [f'<rect width="{W}" height="{H}" fill="#ffe3a3"/>']
    for j in range(-1, 14):
        for i in range(-1, 11):
            x, y = (i + 0.5 * (j % 2)) * W / 8.2, j * H / 11
            o.append(
                flame(x, y + 40, 0.55, 1, ('#ffcf78', '#ffd88c', '#ffe3a3'))
                if (i + j) % 2
                else f'<circle cx="{x}" cy="{y}" r="14" fill="#fff" opacity=".7"/>'
            )
    o.append(f'<ellipse cx="{W/2}" cy="{H*.90}" rx="{W*.27}" ry="{H*.022}" fill="#e79a4e" opacity=".55"/>')
    return ''.join(o)


def wrap(W, H, s):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{s}</svg>'


def make(W, H):
    it = [
        (W, H, wrap(W, H, f(W, H)), f'bg/{n}.png')
        for n, f in dict(street=street, bokeh=bokeh, shoujo=shoujo, paper=paper, stage=stage, dots=dots).items()
    ]
    pos = [
        (0.12, 0.27, 1.0, -8),
        (0.89, 0.37, 0.95, 9),
        (0.075, 0.56, 0.70, 8),
        (0.93, 0.62, 1.05, -6),
        (0.84, 0.13, 0.50, -10),
    ]
    for n, c in dict(
        std=('#ff6a35', '#ffb23f', '#fff1b0'),
        soft=('#ff5a2c', '#ffae3c', '#fff6cc'),
        deep=('#d8402e', '#f28a3a', '#ffe08a'),
        pale=('#f58a62', '#ffc070', '#fff0c0'),
    ).items():
        so = n == 'soft'
        d = (
            '<defs>'
            + ''.join(
                f'<radialGradient id="f{k}" cx=".5" cy=".78" r=".8"><stop offset="0" stop-color="{c[min(k+1, 2)]}"/><stop offset=".55" stop-color="{c[k]}"/><stop offset="1" stop-color="{c[k]}" stop-opacity="{.35 if k == 0 else .6}"/></radialGradient>'
                for k in range(3)
            )
            + '<filter id="z" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>'
        )
        it.append(
            (
                W,
                H,
                wrap(
                    W,
                    H,
                    d
                    + f'<g{" filter=" + chr(34) + "url(#z)" + chr(34) if so else ""}>'
                    + ''.join(
                        flame2(x * W, y * H, q * W / 1000 * 0.92, i, c, r, so) for i, (x, y, q, r) in enumerate(pos)
                    )
                    + '</g>',
                ),
                f'bg/fl_{n}.png',
            )
        )
    (OUT / 'bg').mkdir(parents=True, exist_ok=True)
    raster([dict(width=w, height=h, svg=s, out=str(OUT / o)) for w, h, s, o in it])


if __name__ == '__main__':
    make(1500, 2000)
