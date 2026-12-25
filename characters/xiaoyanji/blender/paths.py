"""所有路径集中在这里 | Every path lives here."""

import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # characters/xiaoyanji
FONTS = f'{ROOT}/node_modules/@fontsource'
VIEWER = f'{ROOT}/viewer'
MODELS = f'{ROOT}/models'  # 压缩后的成品模型 | finished, compressed models
SHEETS = f'{ROOT}/sheets'  # 设计图 | design sheets
OUT = f'{HERE}/out'  # 中间文件，不进仓库 | intermediate files, not committed
TEX, GLB, BLEND, RAW, TMP = (f'{OUT}/{n}' for n in ('tex', 'glb', 'blend', 'raw', 'tmp'))
for _p in (MODELS, SHEETS, TEX, GLB, BLEND, RAW, TMP):
    os.makedirs(_p, exist_ok=True)
