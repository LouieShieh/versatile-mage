"""网页素材：眨眼贴图、头像、标题字体 | Web assets: blink maps, thumbnails, title font."""

import json
import subprocess
import sys

from PIL import Image

from paths import FONTS, MODELS, RAW, TEX, VIEWER

INFO = json.load(open(f'{VIEWER}/info.json', encoding='utf-8'))
for d in INFO:
    k = d['key']
    blink = Image.open(f'{TEX}/{k}_f_blink.png').convert('RGB').resize((1280, 1280), Image.LANCZOS)
    blink.save(f'{MODELS}/{k}_blink.webp', quality=86)
    Image.open(f'{RAW}/{k}_face.png').convert('RGBA').resize((168, 168), Image.LANCZOS).save(f'{MODELS}/{k}_thumb.webp', quality=84)

# 标题只用到十几个字，字体按需裁剪 | the titles use a handful of characters, so the font is subset to them
text = ''.join(sorted(set('小炎姬六种形象' + ''.join(d['zh'] for d in INFO))))
font = f'{FONTS}/noto-serif-sc/files/noto-serif-sc-chinese-simplified-900-normal.woff2'
args = [font, f'--text={text}', '--flavor=woff2', f'--output-file={MODELS}/title.woff2']
subprocess.run([sys.executable, '-m', 'fontTools.subset', *args], check=True)
