"""Generate tileable floor textures for the board (run: python3 tools/textures.py). Output: src/assets/tex/*.jpg"""
import numpy as np
from PIL import Image
rng = np.random.default_rng(7)
N = 192
OUT = 'src/assets/tex/'

def pnoise(beta, n=N, aniso=(1, 1)):
    """Periodic 1/f^beta noise, tileable by construction."""
    w = rng.standard_normal((n, n))
    F = np.fft.fft2(w)
    fy = np.fft.fftfreq(n)[:, None] * aniso[1]
    fx = np.fft.fftfreq(n)[None, :] * aniso[0]
    f = np.sqrt(fx**2 + fy**2); f[0, 0] = 1
    r = np.real(np.fft.ifft2(F / f**beta))
    return (r - r.min()) / (r.max() - r.min())

def save(name, rgb):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(OUT + name + '.jpg', quality=88)

def tint(base, v, amp):
    return np.stack([base[i] + (v - .5) * amp[i] for i in range(3)], -1)

yy, xx = np.mgrid[0:N, 0:N]

# asphalt: fine grit + speckles
a = .6 * pnoise(.3) + .4 * pnoise(1.2)
img = tint((20, 21, 24), a, (18, 18, 20))
spk = rng.random((N, N)) > .985
img[spk] += 22
save('asphalt', img)

# concrete: soft blotches + grit
c = .55 * pnoise(1.6) + .45 * pnoise(.4)
save('concrete', tint((46, 47, 51), c, (22, 22, 24)))

# dark marble checker with veins and grout
m = pnoise(2.2)
vein = np.abs(np.sin((xx * 2 * np.pi / N) * 2 + (yy * 2 * np.pi / N) + m * 10.0))
veins = np.exp(-(vein / .07) ** 2) * .55 + np.exp(-(vein / .02) ** 2) * .35
check = ((xx // (N // 2) + yy // (N // 2)) % 2).astype(float)
base = np.where(check[..., None] > 0, np.array([38, 40, 46]), np.array([31, 33, 38])).astype(float)
img = base + (pnoise(.8)[..., None] - .5) * 10 + veins[..., None] * np.array([70, 70, 74])
grout = ((xx % (N // 2) == 0) | (yy % (N // 2) == 0))
img[grout] = (12, 12, 14)
save('marble', img)

# wood planks
plank_h = N // 8
img = np.zeros((N, N, 3))
grain_n = pnoise(1.8, aniso=(0.15, 1))
for i in range(8):
    y0 = i * plank_h
    tone = rng.uniform(-10, 10)
    off = rng.integers(0, N)
    rows = slice(y0, y0 + plank_h)
    g = np.roll(grain_n[rows], off, axis=1)
    grain = np.sin((yy[rows] * 1.2 + g * 30)) * .5 + .5
    img[rows] = np.stack([58 + tone + grain * 14, 38 + tone * .7 + grain * 9, 26 + tone * .5 + grain * 6], -1)
    img[y0, :] = (20, 13, 9)
    jx = (off * 3) % N
    img[rows, jx:jx + 1] = (22, 15, 10)
save('wood', img)

# lighter office wood
save('woodlight', img * 1.35 + 6)

# carpet: deep wine, fine fibre noise, diamond lattice
f = pnoise(.15)
d = ((np.abs((xx % 48) - 24) + np.abs((yy % 48) - 24)) < 2).astype(float)
img = tint((44, 16, 26), f, (16, 8, 10)) + d[..., None] * np.array([18, 8, 10])
save('carpet', img)

# brushed steel plates with rivets
b = pnoise(1.2, aniso=(0.05, 1))
img = tint((46, 49, 56), b, (16, 16, 18))
seam = (xx % (N // 2) == 0) | (yy % (N // 2) == 0)
img[seam] = (18, 19, 23)
for cx in (8, N // 2 - 8, N // 2 + 8, N - 8):
    for cy in (8, N // 2 - 8, N // 2 + 8, N - 8):
        r = (xx - cx) ** 2 + (yy - cy) ** 2
        img[r < 6] = (82, 86, 96)
        img[(r < 6) & (yy > cy)] = (30, 32, 38)
save('steel', img)

# small kitchen tiles
t = pnoise(.6)
img = tint((44, 47, 53), t, (8, 8, 8))
g = (xx % 24 < 1) | (yy % 24 < 1)
img[g] = (22, 23, 27)
save('tile', img)

# studded rubber floor
img = tint((32, 34, 39), pnoise(.5), (8, 8, 9))
r = ((xx % 24) - 12) ** 2 + ((yy % 24) - 12) ** 2
img[r < 10] += 14
img[(r < 10) & ((yy % 24) > 12)] -= 10
save('rubber', img)

# noise overlay (grayscale, used at low opacity over everything)
n = pnoise(.2)
Image.fromarray((n * 255).astype(np.uint8)).save(OUT + 'noise.png')
print('ok')
