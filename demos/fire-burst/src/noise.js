import * as THREE from 'three';
// 可平铺的 3D 噪声：R 柔和云团，G 菜花状团块，B 另一组云团，A 细碎火舌 | Tileable 3D noise: R soft clouds, G cauliflower-like clumps, B a second set of clouds, A fine fire tongues
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
function perlin(seed) {
  const r = rng(seed), p = new Uint8Array(512);
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const g = (h, x, y, z) => { const v = G[h % 12]; return v[0] * x + v[1] * y + v[2] * z; };
  return (x, y, z, per) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi, u = f(xf), v = f(yf), w = f(zf);
    const x0 = xi % per, x1 = (xi + 1) % per, y0 = yi % per, y1 = (yi + 1) % per, z0 = zi % per, z1 = (zi + 1) % per;
    const A0 = p[p[x0] + y0], A1 = p[p[x0] + y1], B0 = p[p[x1] + y0], B1 = p[p[x1] + y1];
    const L = (a, b, t) => a + (b - a) * t;
    return L(L(L(g(p[A0 + z0], xf, yf, zf), g(p[B0 + z0], xf - 1, yf, zf), u), L(g(p[A1 + z0], xf, yf - 1, zf), g(p[B1 + z0], xf - 1, yf - 1, zf), u), v),
      L(L(g(p[A0 + z1], xf, yf, zf - 1), g(p[B0 + z1], xf - 1, yf, zf - 1), u), L(g(p[A1 + z1], xf, yf - 1, zf - 1), g(p[B1 + z1], xf - 1, yf - 1, zf - 1), u), v), w);
  };
}
function worley(seed, per) {
  const r = rng(seed), pts = new Float32Array(per * per * per * 3);
  for (let i = 0; i < pts.length; i++) pts[i] = r();
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let m = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const X = xi + a, Y = yi + b, Z = zi + c;
      const k = (((Z + per) % per) * per * per + ((Y + per) % per) * per + ((X + per) % per)) * 3;
      const dx = X + pts[k] - x, dy = Y + pts[k + 1] - y, dz = Z + pts[k + 2] - z, d = dx * dx + dy * dy + dz * dz;
      if (d < m) m = d;
    }
    return Math.sqrt(m);
  };
}
export function makeNoise(N = 64) {
  const data = new Uint8Array(N * N * N * 4);
  const p1 = perlin(11), p2 = perlin(47), p3 = perlin(91);
  const w1 = worley(5, 4), w2 = worley(6, 9), w3 = worley(7, 18);
  let k = 0; const cl = (v) => Math.max(0, Math.min(255, v * 255));
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x / N, Y = y / N, Z = z / N;
    const a = p1(X * 4, Y * 4, Z * 4, 4) * 0.62 + p1(X * 8, Y * 8, Z * 8, 8) * 0.31 + p1(X * 16, Y * 16, Z * 16, 16) * 0.16;
    const b = p2(X * 4, Y * 4, Z * 4, 4) * 0.62 + p2(X * 8, Y * 8, Z * 8, 8) * 0.31 + p2(X * 16, Y * 16, Z * 16, 16) * 0.16;
    const c = 1 - (w1(X * 4, Y * 4, Z * 4) * 0.62 + w2(X * 9, Y * 9, Z * 9) * 0.27 + w3(X * 18, Y * 18, Z * 18) * 0.13);
    const d = 1 - Math.abs(p3(X * 6, Y * 6, Z * 6, 6)) * 1.5 - Math.abs(p3(X * 12, Y * 12, Z * 12, 12)) * 0.75;
    data[k++] = cl(a * 0.85 + 0.5); data[k++] = cl((c - 0.25) * 1.5); data[k++] = cl(b * 0.85 + 0.5); data[k++] = cl(d);
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
