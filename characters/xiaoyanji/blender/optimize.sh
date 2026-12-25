#!/bin/bash
# 压缩 GLB：焊接顶点、减面、脸部贴图转 webp、meshopt | Compress a GLB: weld, simplify, webp face maps, meshopt
# 用法 | Usage: ./optimize.sh 01_zhuxin
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
gt="$here/../node_modules/.bin/gltf-transform"
tmp=$(mktemp -d)
trap 'rm -r "$tmp"' EXIT
"$gt" weld "$here/out/glb/$1.glb" "$tmp/a.glb" >/dev/null
"$gt" simplify "$tmp/a.glb" "$tmp/b.glb" --ratio 0.30 --error 0.0009 >/dev/null
"$gt" resize "$tmp/b.glb" "$tmp/c.glb" --width 1280 --height 1280 --pattern "*_f_*" >/dev/null
"$gt" webp "$tmp/c.glb" "$tmp/d.glb" --quality 88 --pattern "*_f_*" >/dev/null
"$gt" meshopt "$tmp/d.glb" "$here/../models/$1.glb" --level medium >/dev/null
ls -l "$here/../models/$1.glb" | awk '{print $5, $9}'
