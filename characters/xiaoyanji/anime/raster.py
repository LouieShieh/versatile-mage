"""调用 raster.js，把矢量图变成位图 | Call raster.js to turn vector art into bitmaps."""

import json
import pathlib
import subprocess
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / 'out'  # 生成的文件都放这里，不进仓库 | generated files, not committed


def raster(jobs):
    """jobs: [{width, height, svg 或 page | svg or page, out}]"""
    with tempfile.NamedTemporaryFile('w', suffix='.json', encoding='utf-8') as f:
        json.dump(jobs, f)
        f.flush()
        subprocess.run(['node', str(HERE / 'raster.js'), f.name], check=True)
