// 三维燃烧流体模拟：算出真实的火焰运动，再拍成一帧帧的图，给游戏里的火苗当贴图用。
// 3D combustion fluid simulation: computes real flame motion and films it frame by frame, to be used as flame textures in the game.
//
// 编译 | Build:  g++ -O3 -march=native -ffast-math -fopenmp firesim.cpp -o firesim
// 运行 | Run:    ./firesim <flame|sea|torch|burst> <网格宽度 grid width> <帧数 frames> <输出文件 output.raw>
//
// 输出：每帧每像素 5 个 float32，依次是 亮度、遮光度、烟、横向运动、纵向运动（运动以“每帧移动多少个画面宽度”计）。
// Output: 5 float32 per pixel per frame: radiance, opacity, smoke, motion x, motion y (motion in picture widths per frame).
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
using std::max; using std::min; using std::vector;
typedef vector<float> Field;

static int nx, ny, nz, NX, NY, NZ;            // 格子数；数组每个方向多留一层放边界面 | Cell counts; arrays keep one extra layer per axis for boundary faces
static size_t N;
static bool per = false;                      // true：左右前后首尾相接，拍出来的火墙可以无缝横向平铺 | true: sides wrap around, so the filmed wall of fire tiles seamlessly in x
static inline size_t ix(int i, int j, int k) { return (size_t)i + (size_t)NX * (j + (size_t)NY * k); }
static inline float clampf(float x, float a, float b) { return x < a ? a : (x > b ? b : x); }
static inline float smooth(float a, float b, float x) { x = clampf((x - a) / (b - a), 0.f, 1.f); return x * x * (3 - 2 * x); }

// ---------- 随时间变化的噪声，用来让火源忽大忽小 | Time-varying noise that makes the fire source wax and wane ----------
static inline float hash3(int x, int y, int z) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777215.f; }
static float vnoise(float x, float y, float z, int wrap = 0) {
  int xi = (int)floorf(x), yi = (int)floorf(y), zi = (int)floorf(z); auto w = [&](int q) { return wrap ? ((q % wrap) + wrap) % wrap : q; }; float f = x - xi, g = y - yi, h = z - zi;
  f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h); float r = 0;
  for (int c = 0; c < 8; c++) { int a = c & 1, b = (c >> 1) & 1, d = c >> 2; r += hash3(w(xi + a), yi + b, w(zi + d)) * (a ? f : 1 - f) * (b ? g : 1 - g) * (d ? h : 1 - h); }
  return r;
}
static float fbm(float x, float y, float z) { return .55f * vnoise(x, y, z) + .30f * vnoise(x * 2.1f + 7, y * 2.1f, z * 2.1f + 3) + .15f * vnoise(x * 4.3f, y * 4.3f + 5, z * 4.3f); }

// ---------- 三线性取样 | Trilinear sampling ----------
struct Cell { size_t q[8]; float a, b, c; };
static inline void cell(Cell& s, float x, float y, float z, int mx, int my, int mz) {
  int i, j, k, i1, k1; y = clampf(y, 0.f, my - 1.001f); j = (int)y;
  if (per) { x -= floorf(x / nx) * nx; z -= floorf(z / nz) * nz; i = (int)x; k = (int)z; if (i >= nx) { i = 0; x = 0; } if (k >= nz) { k = 0; z = 0; } i1 = i + 1 == nx ? 0 : i + 1; k1 = k + 1 == nz ? 0 : k + 1; }
  else { x = clampf(x, 0.f, mx - 1.001f); z = clampf(z, 0.f, mz - 1.001f); i = (int)x; k = (int)z; i1 = i + 1; k1 = k + 1; }
  s.a = x - i; s.b = y - j; s.c = z - k; size_t r0 = ix(0, j, k), r1 = ix(0, j + 1, k), r2 = ix(0, j, k1), r3 = ix(0, j + 1, k1);
  s.q[0] = r0 + i; s.q[1] = r0 + i1; s.q[2] = r1 + i; s.q[3] = r1 + i1; s.q[4] = r2 + i; s.q[5] = r2 + i1; s.q[6] = r3 + i; s.q[7] = r3 + i1;
}
static inline float get(const float* f, const Cell& s) {
  float a = s.a, b = s.b, e = (f[s.q[0]] * (1 - a) + f[s.q[1]] * a) * (1 - b) + (f[s.q[2]] * (1 - a) + f[s.q[3]] * a) * b, g = (f[s.q[4]] * (1 - a) + f[s.q[5]] * a) * (1 - b) + (f[s.q[6]] * (1 - a) + f[s.q[7]] * a) * b; return e * (1 - s.c) + g * s.c;
}
static inline float samp(const float* f, float x, float y, float z, int mx, int my, int mz) { Cell s; cell(s, x, y, z, mx, my, mz); return get(f, s); }

static Field U, V, W, U0, V0, W0, uc, vc, wc, T, Y, S, A1, A2, Prs, Div, cx, cy, cz, cm;

static void centre() { // 面上的速度换算到格子中心 | Face velocities averaged to cell centres
#pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { size_t q = ix(i, j, k); uc[q] = .5f * (U[q] + U[q + 1]); vc[q] = .5f * (V[q] + V[ix(i, j + 1, k)]); wc[q] = .5f * (W[q] + W[ix(i, j, k + 1)]); }
}
// 带误差修正的输运（MacCormack），尽量不把细小的火舌抹糊 | Advection with error correction (MacCormack), so that thin flame tongues are not smeared out
static void advect(Field& f, float ox, float oy, float oz, int mx, int my, int mz, float dt, float fix = .5f) {
  const float* u = uc.data(); const float* v = vc.data(); const float* w = wc.data(); const float* s = f.data(); float* a = A1.data(); float* b = A2.data();
  auto back = [&](float x, float y, float z, float h, float& X, float& Yy, float& Z) { // 中点法追踪 | Midpoint tracing
    float px = x + ox, py = y + oy, pz = z + oz; Cell c; cell(c, px, py, pz, nx, ny, nz); float qx = px - .5f * h * get(u, c), qy = py - .5f * h * get(v, c), qz = pz - .5f * h * get(w, c);
    cell(c, qx, qy, qz, nx, ny, nz); X = x - h * get(u, c); Yy = y - h * get(v, c); Z = z - h * get(w, c); };
#pragma omp parallel for schedule(dynamic, 2)
  for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) for (int i = 0; i < mx; i++) { float X, Yy, Z; back(i, j, k, dt, X, Yy, Z); a[ix(i, j, k)] = samp(s, X, Yy, Z, mx, my, mz); }
#pragma omp parallel for schedule(dynamic, 2)
  for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) for (int i = 0; i < mx; i++) {
    size_t q = ix(i, j, k); float X, Yy, Z; back(i, j, k, -dt, X, Yy, Z); float r = samp(a, X, Yy, Z, mx, my, mz); back(i, j, k, dt, X, Yy, Z); Cell c; cell(c, X, Yy, Z, mx, my, mz);
    float lo = s[c.q[0]], hi = lo; for (int e = 1; e < 8; e++) { float g = s[c.q[e]]; lo = min(lo, g); hi = max(hi, g); } b[q] = clampf(a[q] + fix * (s[q] - r), lo, hi); }
  std::swap(f, A2);
  if (per) { if (mx > nx) for (int k = 0; k < mz; k++) for (int j = 0; j < my; j++) f[ix(nx, j, k)] = f[ix(0, j, k)]; if (mz > nz) for (int j = 0; j < my; j++) for (int i = 0; i < mx; i++) f[ix(i, j, nz)] = f[ix(i, j, 0)]; }
}
static void project(int iters, float expand, float dt) { // 让流动不可压缩；燃烧的地方允许膨胀 | Make the flow incompressible, letting burning regions expand
#pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { size_t q = ix(i, j, k); float e = Y[q] > 0 ? expand * smooth(0.f, .5f, Y[q]) : 0; Div[q] = U[q + 1] - U[q] + V[ix(i, j + 1, k)] - V[q] + W[ix(i, j, k + 1)] - W[q] - e; }
  const size_t DY = NX;
  for (int it = 0; it < iters + 4; it++) for (int c = 0; c < 2; c++) { const float om = it < iters ? 1.78f : 1.f; // 最后几遍不加速，避免留下棋盘格 | The last passes are not over-relaxed, so no checkerboard is left behind

#pragma omp parallel for
    for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = (j + k + c) & 1; i < nx; i += 2) {
      size_t q = ix(i, j, k); float s = 0; int n = 6; // 四周和顶上是敞开的（或首尾相接），地面是实的 | Sides and top are open (or wrap around), the floor is solid
      s += i > 0 ? Prs[q - 1] : per ? Prs[ix(nx - 1, j, k)] : 0; s += i < nx - 1 ? Prs[q + 1] : per ? Prs[ix(0, j, k)] : 0; s += j < ny - 1 ? Prs[q + DY] : 0; if (j > 0) s += Prs[q - DY]; else n--;
      s += k > 0 ? Prs[ix(i, j, k - 1)] : per ? Prs[ix(i, j, nz - 1)] : 0; s += k < nz - 1 ? Prs[ix(i, j, k + 1)] : per ? Prs[ix(i, j, 0)] : 0; Prs[q] += om * ((s - Div[q]) / n - Prs[q]); } }
#pragma omp parallel for
  for (int k = 0; k <= nz; k++) for (int j = 0; j <= ny; j++) for (int i = 0; i <= nx; i++) { auto P = [&](int a, int b, int d) { if (per) { a = (a + nx) % nx; d = (d + nz) % nz; } return (a < 0 || a >= nx || b >= ny || d < 0 || d >= nz) ? 0.f : Prs[ix(a, b, d)]; }; size_t q = ix(i, j, k);
    if (j < ny && k < nz) U[q] -= P(i, j, k) - P(i - 1, j, k); if (i < nx && k < nz) { if (j == 0) V[q] = 0; else V[q] -= P(i, j, k) - P(i, j - 1, k); } if (i < nx && j < ny) W[q] -= P(i, j, k) - P(i, j, k - 1); }
}
static void swirl(float eps, float dt) { // 补回被网格抹掉的小漩涡 | Vorticity confinement: puts back the small eddies lost to the grid
#pragma omp parallel for
  for (int k = 1; k < nz - 1; k++) for (int j = 1; j < ny - 1; j++) for (int i = 1; i < nx - 1; i++) { size_t q = ix(i, j, k), dy = NX, dz = (size_t)NX * NY;
    cx[q] = .5f * (wc[q + dy] - wc[q - dy] - vc[q + dz] + vc[q - dz]); cy[q] = .5f * (uc[q + dz] - uc[q - dz] - wc[q + 1] + wc[q - 1]); cz[q] = .5f * (vc[q + 1] - vc[q - 1] - uc[q + dy] + uc[q - dy]); cm[q] = sqrtf(cx[q] * cx[q] + cy[q] * cy[q] + cz[q] * cz[q]); }
#pragma omp parallel for
  for (int k = 2; k < nz - 2; k++) for (int j = 2; j < ny - 2; j++) for (int i = 2; i < nx - 2; i++) { size_t q = ix(i, j, k), dy = NX, dz = (size_t)NX * NY;
    float gx = cm[q + 1] - cm[q - 1], gy = cm[q + dy] - cm[q - dy], gz = cm[q + dz] - cm[q - dz], l = 1.f / (sqrtf(gx * gx + gy * gy + gz * gz) + 1e-3f); gx *= l; gy *= l; gz *= l; float h = eps * dt * (.15f + .85f * clampf(T[q] * 1.6f, 0.f, 1.f));
    U[q] += h * (gy * cz[q] - gz * cy[q]); V[q] += h * (gz * cx[q] - gx * cz[q]); W[q] += h * (gx * cy[q] - gy * cx[q]); }
}

// 发光：刚离开火源的燃料偏暗，充分燃烧时最亮，快烧尽时骤然熄灭，火舌的尖就是这样来的
// Emission: fresh fuel is dim, full combustion is brightest, and it goes out abruptly when nearly spent, which is what gives tongues their sharp tips
static inline float glow(float y) { return smooth(.0f, .30f, y) * (1.f - .62f * smooth(.70f, 1.f, y)); }

int main(int argc, char** argv) {
  std::string mode = argc > 1 ? argv[1] : "flame"; int R = argc > 2 ? atoi(argv[2]) : 64, frames = argc > 3 ? atoi(argv[3]) : 80; const char* out = argc > 4 ? argv[4] : "out.raw";
  bool burst = mode == "burst", torch = mode == "torch"; per = mode == "sea"; nx = nz = R; ny = burst ? R : torch ? R * 2 : R * 5 / 4; if (torch) nz = nx; NX = nx + 1; NY = ny + 1; NZ = nz + 1; N = (size_t)NX * NY * NZ;
  for (Field* f : { &U, &V, &W, &uc, &vc, &wc, &T, &Y, &S, &A1, &A2, &Prs, &Div, &cx, &cy, &cz, &cm }) f->assign(N, 0.f);
  const int sub = burst ? 5 : 4, warm = burst ? 0 : 46; const float dt = 1.f / 30 / sub; // 每帧 1/30 秒 | 1/30 s per frame
  const float buoy = burst ? 3.2f : torch ? 9.0f : 7.6f, burn = burst ? .30f : per ? .80f : torch ? 1.25f : 1.05f, cool = burst ? 1.0f : 2.2f; // 以“画面宽度”为 1 | Units: picture width = 1
  const int pw = 256, ph = burst ? 256 : torch ? 512 : 320; vector<float> img((size_t)pw * ph * 5); FILE* fo = fopen(out, "wb"); float time = 0; fprintf(stderr, "%s %dx%dx%d -> %dx%d\n", mode.c_str(), nx, ny, nz, pw, ph);
  for (int fr = -warm; fr < frames; fr++) {
    for (int s = 0; s < sub; s++) {
      time += dt; const float h = 1.f / nx;
      // 火源 | Fire source
      if (burst) { if (time < .10f) {
#pragma omp parallel for
          for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { float x = (i + .5f) * h - .5f, y = (j + .5f) * h - .34f, z = (k + .5f) * h - .5f, r = sqrtf(x * x + y * y + z * z); if (r > .24f) continue; float ir = 1 / (r + 1e-4f); float n = fbm(x * ir * 2.6f + 9, y * ir * 2.6f + 4, z * ir * 2.6f + 2); float rr = .055f + .13f * powf(n, 1.6f) * 1.6f; if (r < rr) { size_t q = ix(i, j, k); float f = fbm(x * 21 + 5, y * 21 + time * 9, z * 21 + 8); Y[q] = max(Y[q], clampf(.10f + .55f * n + .75f * f, .2f, 1.15f)); T[q] = max(T[q], .8f + .6f * n); float v = (2.0f + 6.5f * n * n) * smooth(0.f, .05f, r) * nx; U[q] = x * ir * v; V[q] = y * ir * v + .35f * nx; W[q] = z * ir * v; } }
        }
      } else {
        const float rad = torch ? .150f : .330f, hh = torch ? .055f : .030f, rise = torch ? 1.1f : .35f;
#pragma omp parallel for
        for (int k = 0; k < nz; k++) for (int j = 1; j < (int)(hh * 2 * nx) + 2; j++) for (int i = 0; i < nx; i++) { float x = (i + .5f) * h - .5f, y = (j + .5f) * h, z = (k + .5f) * h - .5f; float n = fbm(x * (torch ? 9 : 6.f) + 20, z * (torch ? 9 : 6.f) + 20, time * (torch ? 2.6f : 1.7f)); float r = sqrtf(x * x + z * z) / rad; float m = r * (torch ? 1.f : .62f) + (torch ? (n - .5f) * .9f : 1.02f - n * 1.20f);
          if (per) { const float TAU = 6.2831853f; float cx1 = cosf(x * TAU), sx1 = sinf(x * TAU), cz1 = cosf(z * TAU), sz1 = sinf(z * TAU); n = fbm(cx1 * 1.0f + 9 + cz1 * .9f, sx1 * 1.0f + 5 + sz1 * 1.1f, time * 1.2f + cz1 * .8f); m = 1.66f - n * 1.75f; } if (m > 1 || y > hh * (1.25f - m * .6f)) continue; size_t q = ix(i, j, k); float a = smooth(1.f, .7f, m); Y[q] = max(Y[q], a * (.78f + .22f * n)); T[q] = max(T[q], a); V[q] += (rise * nx * (.6f + .8f * n) - V[q]) * .35f * a; }
      }
      centre(); swirl(.45f, dt);
      // 浮力与热空气里的细小扰动 | Buoyancy, plus small disturbances in the hot air
#pragma omp parallel for
      for (int k = 0; k < nz; k++) for (int j = 1; j < ny; j++) for (int i = 0; i < nx; i++) { size_t q = ix(i, j, k); float t = .5f * (T[q] + T[ix(i, j - 1, k)]); if (t < .01f) continue; V[q] += dt * buoy * t * nx;
          float x = i * h, y = j * h, z = k * h, e = dt * (burst ? 5.f : 13.f) * nx * t, f1 = per ? 8.f : 5.5f, f2 = 13.f; const int p1 = per ? 8 : 0, p2 = per ? 13 : 0; // 大团的摇摆加细碎的抖动 | Broad swaying plus finer flutter
          U[q] += e * (vnoise(x * f1, y * f1 - time * 5, z * f1, p1) + .6f * vnoise(x * f2, y * f2 - time * 9, z * f2, p2) - .8f); W[q] += e * (vnoise(x * f1 + 31, y * f1 - time * 5, z * f1 + 17, p1) + .6f * vnoise(x * f2 + 7, y * f2 - time * 9, z * f2 + 3, p2) - .8f); }
      project(fr < 0 ? 26 : 34, burst ? .030f * exp(-time * 9) + .002f : .012f, dt); centre();
      U0 = U; advect(U, -.5f, 0, 0, NX, ny, nz, dt); advect(V, 0, -.5f, 0, nx, NY, nz, dt); advect(W, 0, 0, -.5f, nx, ny, NZ, dt); advect(Y, 0, 0, 0, nx, ny, nz, dt, burst ? .12f : .5f); advect(T, 0, 0, 0, nx, ny, nz, dt); advect(S, 0, 0, 0, nx, ny, nz, dt);
#pragma omp parallel for
      for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) { size_t q = ix(i, j, k); float y = Y[q]; float y1 = max(0.f, y - dt * burn * (y > .02f ? 1.f : 4.f)); Y[q] = y1; T[q] = y1 > .05f ? max(T[q], .55f + .6f * smooth(0.f, .5f, y1)) : T[q] * (1 - dt * cool * (.5f + T[q])); S[q] = S[q] * (1 - dt * (burst ? .28f : .9f)) + (y > .01f && y < (burst ? .55f : .30f) ? dt * (burst ? 3.6f : 2.6f) : 0.f);
          float ex = min(min(i, nx - 1 - i), min(k, nz - 1 - k)) * h, ey = (ny - 1 - j) * h; float d = smooth(0.f, .06f, min(ex, ey)); if (per) d = smooth(0.f, .06f, ey); if (d < 1) { Y[q] *= .8f + .2f * d; T[q] *= .85f + .15f * d; S[q] *= .85f + .15f * d; } }
    }
    if (fr < 0) continue;
    // 从侧面拍一张：沿视线累加发光，再被沿途的烟和火本身挡掉一部分 | Film it from the side: add up the emission along each ray, partly blocked by the smoke and fire in front
    const int sz = nz; const float ds = 1.f / nz; centre();
#pragma omp parallel for schedule(dynamic, 4)
    for (int py = 0; py < ph; py++) for (int px = 0; px < pw; px++) {
      float gx = (px + .5f) / pw * nx - .5f, gy = (ph - .5f - py) / pw * nx - .5f, L = 0, tau = 0, sm = 0, mx = 0, my = 0, mw = 1e-5f;
      for (int k = 0; k < sz; k++) { float y = samp(Y.data(), gx, gy, k, nx, ny, nz), s = samp(S.data(), gx, gy, k, nx, ny, nz); if (y < .004f && s < .004f) continue; float e = glow(y); float tr = exp(-tau); float t = samp(T.data(), gx, gy, k, nx, ny, nz); float l = e * (.45f + .75f * t); L += tr * l * ds; tau += (e * (burst ? 9.f : 3.2f) + s * (burst ? 13.f : 2.2f)) * ds; sm += tr * s * ds;
        float w = tr * (l + .1f * s); mx += w * samp(uc.data(), gx, gy, k, nx, ny, nz); my += w * samp(vc.data(), gx, gy, k, nx, ny, nz); mw += w; }
      float* o = &img[((size_t)py * pw + px) * 5]; o[0] = L; o[1] = 1 - exp(-tau); o[2] = sm; o[3] = mx / mw / nx / 30.f; o[4] = my / mw / nx / 30.f; }
    fwrite(img.data(), 4, img.size(), fo); if (fr % 8 == 0) { float mv = 0; for (size_t q = 0; q < N; q += 7) mv = max(mv, fabsf(vc[q])); float mL = 0; for (size_t q = 0; q < img.size(); q += 5) mL = max(mL, img[q]); fprintf(stderr, "frame %d  vmax %.2f w/s  Lmax %.3f\n", fr, mv / nx, mL); }
  }
  fclose(fo); return 0;
}
