"""把模拟输出的 raw 帧拼成贴图：亮度、遮光度、运动各一张灰度 WebP，8×8 共 64 帧。
Packs raw simulation frames into textures: radiance, opacity and motion as greyscale WebP sheets, 8x8 = 64 frames each.

用法 | Usage: python3 pack.py <raw 所在文件夹 folder with raw files> <输出文件夹 output folder>
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

W, H, N = 256, 320, 64                    # 每帧大小、帧数 | Size of each frame, number of frames
MV_W, MV_H, MV_RANGE = 64, 80, 0.30       # 运动贴图更小；数值范围 ±0.15 个画面宽 | Motion sheets are smaller; range is +-0.15 picture widths
# 名字: (宽, 高, 是否循环, 裁剪框 x0 y0 x1 y1，占画面的比例) | name: (width, height, looping, crop box as fractions of the picture)
SETS = {
    'flame': (256, 320, True, (0.10, 0.22, 0.90, 0.968)),
    'sea':   (256, 320, True, (0.0, 0.40, 1.0, 0.972)),
    'torch': (256, 512, True, (0.14, 0.36, 0.86, 0.972)),
    'burst': (256, 256, False, (0.0, 0.0, 1.0, 1.0)),
}

def resize(a, w, h, how=Image.BICUBIC):
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), how))

def blur(a, r):
    """盒式模糊两遍，用来把运动场抹平并扩散到火焰外 | Two box-blur passes that smooth the motion field and spread it beyond the flame."""
    for ax in (0, 1):
        for _ in range(2):
            c = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'), axis=ax)
            hi = [slice(None)] * 2; lo = [slice(None)] * 2; hi[ax] = slice(2 * r + 1, None); lo[ax] = slice(None, -(2 * r + 1)); a = (c[tuple(hi)] - c[tuple(lo)]) / (2 * r + 1)
    return a

def sheet(frames, w, h):
    out = np.zeros((h * 8, w * 8), np.uint8)
    for i, f in enumerate(frames):
        y, x = divmod(i, 8); out[y * h:(y + 1) * h, x * w:(x + 1) * w] = np.clip(np.rint(f * 255), 0, 255).astype(np.uint8)
    return Image.fromarray(out, 'L')

def main(src, dst):
    dst.mkdir(parents=True, exist_ok=True); info = {}
    for name, (w, h, loop, box) in SETS.items():
        raw = np.memmap(src / f'{name}.raw', np.float32, 'r').reshape(-1, h, w, 5); n = len(raw)
        x0, y0, x1, y1 = (int(round(v)) for v in (box[0] * w, box[1] * h, box[2] * w, box[3] * h)); cw, ch = x1 - x0, y1 - y0
        peak = float(np.percentile(raw[:N, y0:y1, x0:x1, 0], 99.9)); radiance, opacity, mx, my = [], [], [], []
        fade = n - N if loop else 0       # 循环：开头几帧和结尾之后的几帧交叉淡化 | Looping: cross-fade the first frames with those past the end
        ex = np.clip(np.minimum(np.arange(cw), np.arange(cw)[::-1]) / (cw * .06), 0, 1); et = np.clip(np.arange(ch) / (ch * .08), 0, 1)
        mask = (np.ones(cw) if name == 'sea' else ex * ex * (3 - 2 * ex))[None, :] * et[:, None]  # 边缘淡出，看不出方框 | Fade the edges so no rectangle shows
        for i in range(N):
            a = np.array(raw[i, y0:y1, x0:x1])
            if i < fade:
                k = (i + .5) / fade; a = a * k + np.array(raw[N + i, y0:y1, x0:x1]) * (1 - k)
            lum = np.clip(a[..., 0], 0, None) * mask; op = np.clip(a[..., 1], 0, 1) * mask
            radiance.append(np.clip(resize(lum, W, H), 0, None)); opacity.append(np.clip(resize(op, W // 2, H // 2, Image.BOX), 0, 1))
            wt = lum + .02 * op + 1e-5; r = max(2, w // 40); d = blur(wt, r)
            mx.append(resize(blur(a[..., 3] * wt, r) / d * w / cw, MV_W, MV_H, Image.BOX)); my.append(resize(blur(a[..., 4] * wt, r) / d * w / ch, MV_W, MV_H, Image.BOX))
        sheet([np.clip(f / peak, 0, 1) ** (1 / 2.2) for f in radiance], W, H).save(dst / f'{name}_i.webp', quality=82, method=6)
        sheet(opacity, W // 2, H // 2).save(dst / f'{name}_a.webp', quality=78, method=6)
        both = np.concatenate([np.asarray(sheet([.5 + f / MV_RANGE for f in m], MV_W, MV_H)) for m in (mx, my)]); Image.fromarray(both, 'L').save(dst / f'{name}_m.webp', quality=88, method=6)
        info[name] = {'peak': round(peak, 4), 'aspect': round(cw / ch, 4)}; print(name, info[name], [round((dst / f'{name}_{c}.webp').stat().st_size / 1024) for c in 'iam'], 'KB')
    (dst / 'flipbooks.json').write_text(json.dumps(info, indent=2) + '\n')

if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
