"""Bakes the landscape: ridged uplift, droplet erosion, a coastal plain with
irregular rice paddies, then height, normal and field maps.
Run: python3 tools/bake_terrain.py  (numpy, scipy, numba, pillow)"""
import heapq
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, zoom, distance_transform_edt
from scipy.spatial import cKDTree
from PIL import Image
N, SIZE = 1024, 180.0
rng = np.random.default_rng(11)

def noise(freq, seed):
    r = np.random.default_rng(seed); g = r.random((freq + 3, freq + 3)) * 2 * np.pi
    y, x = np.mgrid[0:N, 0:N] * (freq / N)
    xi, yi = x.astype(int), y.astype(int); xf, yf = x - xi, y - yi
    d = lambda a, b: np.cos(g[yi + b, xi + a]) * (xf - a) + np.sin(g[yi + b, xi + a]) * (yf - b)
    f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    u, v = f(xf), f(yf)
    return ((d(0,0)*(1-u)+d(1,0)*u)*(1-v) + (d(0,1)*(1-u)+d(1,1)*u)*v) * 1.5

def fbm(f, o, s): return sum(noise(int(f * 2**i), s + i) * .5**i for i in range(o))
def ridged(f, o, s):
    out, w = 0, 1.0
    for i in range(o):
        n = np.clip(1 - np.abs(noise(int(f * 2**i), s + i)), 0, 1) ** 2.2 * w
        out = out + n * .5**i; w = np.clip(n * 1.6, 0, 1)
    return out

v, u = np.mgrid[0:N, 0:N] / (N - 1)
X, Z = (u - .5) * SIZE, 50 - v * SIZE
ss = lambda a, b, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - a) / (b - a), 0, 1))

warp = fbm(3, 4, 40) * 9
mount = ss(-56, -14, Z + warp + X * .10)                 # 1 inland, 0 on the plain

# Uplift against river incision (implicit stream-power law on flood-ordered drainage).
@njit
def carve(h, up, k, fixed, steps, dt, m):
    n = h.shape[0]; T = n * n
    H = h.copy().ravel(); U = up.ravel(); K = k.ravel(); F = fixed.ravel()
    for s in range(steps):
        done = np.zeros(T, np.uint8); rec = np.arange(T); order = np.empty(T, np.int64); c = 0
        fill = H.copy(); heap = [(0.0, 0)]; heap.pop()
        for i in range(T):
            if F[i]: heapq.heappush(heap, (H[i], i)); done[i] = 1
        while heap:
            z, i = heapq.heappop(heap); order[c] = i; c += 1
            y, x = i // n, i % n
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if yy < 0 or xx < 0 or yy >= n or xx >= n: continue
                    j = yy * n + xx
                    if done[j]: continue
                    done[j] = 1; rec[j] = i
                    fill[j] = max(H[j], z + 1e-5); heapq.heappush(heap, (fill[j], j))
        for q in range(c):                       # steepest descent where it exists
            i = order[q]
            if F[i]: continue
            y, x = i // n, i % n; best = 0.0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if yy < 0 or xx < 0 or yy >= n or xx >= n: continue
                    j = yy * n + xx
                    g = (fill[i] - fill[j]) / (1.41421 if dx and dy else 1.0)
                    if g > best: best = g; rec[i] = j
        A = np.ones(T)
        for q in range(c - 1, -1, -1):
            i = order[q]
            if rec[i] != i: A[rec[i]] += A[i]
        for q in range(c):
            i = order[q]
            if F[i]: continue
            r = rec[i]; f = K[i] * dt * A[i] ** m
            H[i] = (H[i] + U[i] * dt + f * H[r]) / (1 + f)
    return H.reshape(n, n), A.reshape(n, n)

lo = lambda a, n: zoom(a, n / a.shape[0], order=1)
valley = np.exp(-((X - 7 - 9 * np.sin(Z * .06)) / 13) ** 2)
up = mount * (.55 + .45 * ss(-30, 25, Z)) * np.clip(.75 + .55 * fbm(3, 3, 7), .15, 2)
kk = np.clip(1 + .5 * fbm(5, 3, 21), .5, 1.6) * (1 + 1.1 * valley)
z0 = None
for n, steps in ((256, 220), (512, 90), (1024, 24)):
    U, KK = lo(up, n), lo(kk, n) * .055 * (256 / n) ** .9
    fx = lo(mount, n) < .012
    z0 = (rng.random((n, n)) * .02) if z0 is None else lo(z0, n) + (rng.random((n, n)) - .5) * .004
    z0, area = carve(z0, U, KK, fx, steps, 1.0, .45)
    z0 = gaussian_filter(z0, .45); z0[fx] = 0
z0 *= 25 / np.percentile(z0, 99.7)
# Hillslope creep, plus a warp that hides the grid the rivers were solved on.
from scipy.ndimage import map_coordinates
gyy, gxx = np.mgrid[0:N, 0:N].astype(float)
wa = 11 * np.clip(mount * 3, 0, 1)
z0 = map_coordinates(z0, [gyy + fbm(9, 4, 300) * wa, gxx + fbm(9, 4, 400) * wa], order=1, mode="nearest")
z0 = .62 * gaussian_filter(z0, 2.6) + .38 * gaussian_filter(z0, .9)
h = z0 + 1.2 + (1 - mount) * fbm(5, 3, 90) * .5 + mount * fbm(28, 4, 130) * .35

# Coastline and shelf
coast = -92 + 5 * np.sin(X * .055 + .6) + fbm(6, 3, 70) * 4 + 6 * np.exp(-((X + 30) / 14) ** 2)
sea = ss(2.5, -34, Z - coast)
h = h * ss(-3, 7, Z - coast) + .02 - 9 * sea - .5 * ss(1.5, -3, Z - coast)

# River
rx = 7 + 9 * np.sin(Z * .06) + 3 * np.sin(Z * .19 + 1)
river = np.exp(-((X - rx) / 1.1) ** 2) * ss(-40, -52, Z)
h -= river * .75 * ss(-100, -90, Z)

# Paddies: warped Voronoi stretched along the contours
pts = np.c_[rng.uniform(-92, 92, 1700), rng.uniform(-96, -36, 1700)]
wx, wz = X + fbm(9, 2, 5) * 2.2, Z + fbm(9, 2, 6) * 2.2
T = cKDTree(pts * [.62, 1.0]); d, idx = T.query(np.c_[(wx * .62).ravel(), wz.ravel()], k=2)
edge = ((d[:, 1] - d[:, 0]).reshape(N, N)); cell = rng.random(1700)[idx[:, 0]].reshape(N, N)
town = ss(-40, -35, X) * ss(16, 11, X) * ss(10.5, 9, Z - coast)
plain = (1 - town) * ss(.16, .03, mount) * ss(2.5, 6, Z - coast) * (1 - np.clip(river * 2.2, 0, 1)) * ss(3.4, 2.2, h)
bund = 1 - ss(.24, .56, edge)
h = h * (1 - plain * .8) + (1.05 + (cell - .5) * .16) * plain * .8
h += bund * plain * .10

gy, gx = np.gradient(h, SIZE / (N - 1))
nrm = np.dstack([-gx, gy, np.ones_like(h)]); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
ao = np.clip(1 - sum(np.clip(gaussian_filter(h, s) - h, 0, None) / s * k for s, k in ((4, 2.6), (12, 3.2), (34, 3.6))) * 1.0, 0, 1)
print('raw', np.percentile(h, [0, 1, 50, 99, 100])); h = np.clip(h, -11.9, 39.9); hn = (h + 12) / 52; assert 0 <= hn.min() and hn.max() <= 1, (h.min(), h.max())
q16 = (hn[::1, ::1] * 65535).astype(np.uint32)
small = (zoom(gaussian_filter(hn, .8), 512 / N, order=1) * 65535).astype(np.uint32)
aos = zoom(ao, 512 / N, order=1)
O = "public/terrain/"
Image.fromarray(np.dstack([small >> 8, small & 255, aos * 255]).astype(np.uint8)).save(O + "height.png", optimize=True)
Image.fromarray(np.dstack([nrm[..., 0] * .5 + .5, nrm[..., 1] * .5 + .5, ao]).clip(0, 1).__mul__(255).astype(np.uint8)).save(O + "normal.webp", quality=88, method=6)
Image.fromarray(np.dstack([cell, bund, plain]).clip(0, 1).__mul__(255).astype(np.uint8)).save(O + "fields.webp", lossless=True, method=6)
print("height", h.min(), h.max())
# Long dusk shadows, marched through the height field toward the key light
K = np.array([-.75, .31, -.70]); K /= np.linalg.norm(K)
sx, sz, sy = K[0] / SIZE * (N - 1), -K[2] / SIZE * (N - 1), K[1]
lit = np.ones_like(h); t = .25
while t < 46:
    ray = h + .06 + sy * t
    hit = map_coordinates(h, [gyy + sz * t, gxx + sx * t], order=1, mode="nearest")
    lit = np.minimum(lit, np.clip(.5 + (ray - hit) / (.10 + t * .055), 0, 1)); t *= 1.09
lit = gaussian_filter(lit, .8)
Image.fromarray((np.dstack([lit, ao, np.clip(gaussian_filter(h, 26) - h, 0, 8) / 8]) * 255).astype(np.uint8)).save(O + "shade.webp", quality=84, method=6)
# contact sheet for review
L = np.array([-.75, .35, .45]); L /= np.linalg.norm(L); sh = np.clip(nrm @ L, 0, 1) * ao
Image.fromarray((np.hstack([sh, plain * (.3 + .7 * cell) * (1 - bund), np.clip(hn * 1.4, 0, 1)]) * 255).astype(np.uint8)).resize((1800, 600)).save("/tmp/bake.png")
