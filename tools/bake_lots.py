"""Picks four paddies in front of the farmland camera and gives each a pixel map:
. outside the lot, h healthy, d damaged. Percentages on the site are counted from these.
Run after bake_terrain.py: python3 tools/bake_lots.py"""
import json, numpy as np
from PIL import Image
from scipy.ndimage import label, gaussian_filter
N, SIZE, PX = 1024, 180.0, .14
f = np.asarray(Image.open("public/terrain/fields.webp").convert("RGB")).astype(int)
ok = (f[..., 1] < 150) & (f[..., 2] > 128)
u = lambda x: (x + 90) / SIZE * (N - 1)
v = lambda z: (50 - z) / SIZE * (N - 1)
found = []
for val in np.unique(f[..., 0]):
    lab, n = label(ok & (f[..., 0] == val))
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(ys) < 60: continue
        cx, cz = xs.mean() / (N - 1) * SIZE - 90, 50 - ys.mean() / (N - 1) * SIZE
        if -4 < cx < 9 and -66 < cz < -53.5: found.append((len(ys), cx, cz, lab == i))
found.sort(key=lambda t: -t[0])
picks = []
for c in found:
    if all(np.hypot(c[1] - p[1], c[2] - p[2]) > 2.6 for p in picks): picks.append(c)
    if len(picks) == 4: break
picks.sort(key=lambda t: (round(t[2] / 3), t[1]))
goal = [.07, .46, .88, .95]; order = [1, 0, 3, 2]          # damaged share aimed for, by lot
rng = np.random.default_rng(5); out = []
for k, (n, cx, cz, m) in enumerate(picks):
    ys, xs = np.where(m); x0, x1 = xs.min() / (N-1) * SIZE - 90, xs.max() / (N-1) * SIZE - 90
    z1, z0 = 50 - ys.min() / (N-1) * SIZE, 50 - ys.max() / (N-1) * SIZE
    W, H = int(np.ceil((x1 - x0) / PX)), int(np.ceil((z1 - z0) / PX))
    soft = gaussian_filter(m.astype(float), .7)
    gx, gz = np.meshgrid(x0 + (np.arange(W) + .5) * PX, z1 - (np.arange(H) + .5) * PX)
    ins = soft[np.rint(v(gz)).astype(int), np.rint(u(gx)).astype(int)] > .5
    noise = gaussian_filter(rng.random((H + 24, W + 24)), 3.2)[12:12+H, 12:12+W]; noise = (noise - noise.min()) / np.ptp(noise) + rng.random((H, W)) * .10
    g = goal[order[k]]; dmg = noise < np.quantile(noise[ins], g)
    rows = ["".join("." if not a else "d" if b else "h" for a, b in zip(r, d)) for r, d in zip(ins, dmg)]
    out.append(dict(x=round(x0, 3), z=round(z1, 3), px=PX, cx=round(cx, 2), cz=round(cz, 2), rows=rows))
    print(k + 1, "centre", round(cx, 1), round(cz, 1), W, "x", H, "damaged", round((dmg & ins).sum() / ins.sum() * 100, 1))
json.dump(out, open("src/data/lots.json", "w"))
