"""Render top-down 3D props as lit sprites (heightfield + normals + specular + AO + soft shadow).
Run: python3 tools/props.py  ->  src/assets/props/*.webp
Every prop is modelled as parts: a 2D signed-distance shape, a height profile, a material.
"""
import numpy as np
from PIL import Image

rng = np.random.default_rng(11)
S = 160               # pixels per tile
OUT = 'src/assets/props/'
LIGHT = np.array([-0.55, -0.75, 1.1]); LIGHT /= np.linalg.norm(LIGHT)
VIEW = np.array([0, 0, 1.0])
HALF = LIGHT + VIEW; HALF /= np.linalg.norm(HALF)


# ── shapes (signed distance, negative inside) ───────────────────────────────
def grid(w, h):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    return xx, yy

def rbox(xx, yy, cx, cy, hw, hh, r):
    qx = np.abs(xx - cx) - hw + r
    qy = np.abs(yy - cy) - hh + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

def circ(xx, yy, cx, cy, r):
    return np.hypot(xx - cx, yy - cy) - r

def ellipse(xx, yy, cx, cy, rx, ry, ang=0):
    c, s = np.cos(ang), np.sin(ang)
    x, y = (xx - cx) * c + (yy - cy) * s, -(xx - cx) * s + (yy - cy) * c
    k = np.hypot(x / rx, y / ry)
    return (k - 1) * min(rx, ry)


# ── height profiles ─────────────────────────────────────────────────────────
def flat(d, h, bevel=2.5):
    return np.where(d < 0, h * np.clip(-d / bevel, 0, 1), -1)

def dome(d, h, soft=8.0):
    t = np.clip(-d / soft, 0, 1)
    return np.where(d < 0, h * np.sqrt(1 - (1 - t) ** 2), -1)

def pillow(d, base, h, soft=10.0):
    t = np.clip(-d / soft, 0, 1)
    return np.where(d < 0, base + h * np.sqrt(1 - (1 - t) ** 2), -1)


# ── materials ───────────────────────────────────────────────────────────────
def noise(w, h, beta=1.0):
    n = rng.standard_normal((h, w))
    F = np.fft.fft2(n)
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    f = np.hypot(fx, fy); f[0, 0] = 1
    r = np.real(np.fft.ifft2(F / f ** beta))
    return (r - r.mean()) / (r.std() + 1e-9)

def mat(color, spec=0.15, shine=16, var=6, beta=1.0, emissive=0.0, grain=None):
    return dict(color=np.array(color, float), spec=spec, shine=shine, var=var, beta=beta, emissive=emissive, grain=grain)

LEATHER = mat((122, 66, 38), spec=.35, shine=22, var=7, beta=1.4)
LEATHER_D = mat((92, 48, 28), spec=.3, shine=20, var=6, beta=1.4)
FABRIC = mat((58, 62, 78), spec=.05, shine=6, var=5, beta=.3)
WOOD = mat((112, 72, 44), spec=.2, shine=14, var=10, beta=1.8, grain='x')
WOOD_D = mat((64, 40, 26), spec=.25, shine=18, var=8, beta=1.8, grain='x')
WOOD_L = mat((150, 104, 64), spec=.2, shine=14, var=10, beta=1.8, grain='x')
STEEL = mat((128, 134, 144), spec=.6, shine=40, var=5, beta=2.0, grain='x')
CHROME = mat((205, 210, 218), spec=1.0, shine=60, var=1.5)
DARKMET = mat((44, 47, 55), spec=.45, shine=30, var=4)
BLACK = mat((20, 21, 25), spec=.5, shine=40, var=2)
GLASS = mat((34, 52, 70), spec=1.2, shine=80, var=1)
CARD = mat((176, 136, 86), spec=.05, shine=6, var=8, beta=1.0)
TAPE = mat((196, 160, 104), spec=.25, shine=16, var=3)
CERAMIC = mat((222, 214, 200), spec=.45, shine=30, var=4)
SOIL = mat((44, 30, 20), spec=0, shine=4, var=10, beta=.2)
LEAF = mat((52, 128, 66), spec=.35, shine=18, var=14, beta=1.2)
PINK = mat((255, 77, 126), spec=.4, shine=20, var=3)
SCREEN = mat((255, 110, 150), spec=.6, shine=60, var=3, emissive=1.0)
SCREEN_B = mat((120, 190, 255), spec=.6, shine=60, var=3, emissive=.9)
WARM = mat((255, 222, 160), spec=.2, shine=10, var=2, emissive=1.0)
RED = mat((255, 40, 60), spec=.3, shine=10, var=2, emissive=1.0)
WHITE_PAINT = mat((226, 228, 232), spec=.55, shine=36, var=1.5)
BRASS = mat((196, 150, 70), spec=.8, shine=40, var=4)
FELT = mat((24, 92, 64), spec=.05, shine=4, var=4, beta=.3)


class Prop:
    def __init__(self, w=S, h=S):
        self.w, self.h = w, h
        self.xx, self.yy = grid(w, h)
        self.H = np.full((h, w), -1.0)
        self.M = np.full((h, w), -1, int)
        self.mats = []

    def add(self, height, m):
        """Paint a part: wherever its height is above what's there, it wins."""
        ids = [id(x) for x in self.mats]
        if id(m) not in ids: self.mats.append(m); ids.append(id(m))
        mi = ids.index(id(m))
        win = height > self.H
        self.H = np.where(win, height, self.H)
        self.M = np.where(win, mi, self.M)
        return self

    def render(self, shadow=(7, 10), shadow_blur=7, shadow_alpha=.6, bump=1.0):
        H = np.maximum(self.H, 0)
        inside = self.H >= 0
        # per-material colour with texture
        col = np.zeros((self.h, self.w, 3))
        spec = np.zeros((self.h, self.w)); shine = np.ones((self.h, self.w)); emis = np.zeros((self.h, self.w))
        bumpmap = np.zeros((self.h, self.w))
        for i, m in enumerate(self.mats):
            sel = self.M == i
            n = noise(self.w, self.h, m['beta'])
            if m['grain'] == 'x':
                g = noise(self.w, self.h, 1.6)
                g = np.cumsum(g, axis=1) * .04
                n = n * .4 + np.sin(self.yy * .9 + g * 6) * 1.1
            col[sel] = m['color'] + n[sel, None] * m['var']
            spec[sel] = m['spec']; shine[sel] = m['shine']; emis[sel] = m['emissive']
            bumpmap[sel] = blur(n, 2)[sel] * m['var'] * .03 * (1 if m['spec'] < .5 else .3)
        Hb = H + bumpmap * bump * inside
        gy, gx = np.gradient(Hb)
        nrm = np.dstack([-gx, -gy, np.ones_like(H) * 1.0])
        nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
        diff = np.clip(nrm @ LIGHT, 0, 1)
        sp = np.clip(nrm @ HALF, 0, 1) ** shine * spec
        # ambient occlusion: lower than the blurred neighbourhood = darker
        blurH = blur(H, 6)
        ao = 1 - np.clip((blurH - H) * .06, 0, .55)
        shade = (.38 + .78 * diff) * ao
        rgb = col * shade[..., None] + sp[..., None] * 255
        rgb = rgb * (1 - emis[..., None]) + (col * (.9 + .25 * diff[..., None]) + sp[..., None] * 120) * emis[..., None]
        # soft drop shadow, cast away from the light
        a = inside.astype(float)
        sh = np.roll(np.roll(a, shadow[1], 0), shadow[0], 1)
        sh = blur(sh, shadow_blur) * shadow_alpha
        alpha = np.maximum(a, sh)
        out_rgb = np.where(inside[..., None], rgb, 0)
        rgba = np.dstack([np.clip(out_rgb, 0, 255), alpha * 255])
        # soft edge on the object silhouette
        return rgba.astype(np.uint8)


def blur(a, r):
    if r <= 0: return a
    k = np.exp(-np.arange(-3 * r, 3 * r + 1) ** 2 / (2 * r * r)); k /= k.sum()
    a = np.apply_along_axis(lambda m: np.convolve(m, k, mode='same'), 0, a)
    return np.apply_along_axis(lambda m: np.convolve(m, k, mode='same'), 1, a)


def save(name, rgba):
    Image.fromarray(rgba, 'RGBA').save(OUT + name + '.webp', quality=88, method=6)


# ── props (160x160 = one tile, light from top-left, front faces "south") ─────
def sofa():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 82, 66, 46, 14), 12, 4), LEATHER_D)
    p.add(pillow(rbox(x, y, 80, 48, 62, 14, 12), 14, 18, 10), LEATHER)          # back
    p.add(pillow(rbox(x, y, 22, 86, 10, 40, 9), 12, 14, 8), LEATHER)            # arms
    p.add(pillow(rbox(x, y, 138, 86, 10, 40, 9), 12, 14, 8), LEATHER)
    p.add(pillow(rbox(x, y, 58, 96, 25, 28, 10), 12, 10, 12), LEATHER)          # seats
    p.add(pillow(rbox(x, y, 102, 96, 25, 28, 10), 12, 10, 12), LEATHER)
    p.add(pillow(ellipse(x, y, 108, 72, 15, 11, .4), 18, 10, 9), PINK)          # cushion
    return p.render()

def table():
    p = Prop(); x, y = p.xx, p.yy
    for cx, cy, a in [(80, 26, 0), (80, 134, 0), (26, 80, 1), (134, 80, 1)]:
        hw, hh = (17, 14) if a == 0 else (14, 17)
        p.add(pillow(rbox(x, y, cx, cy, hw, hh, 6), 6, 8, 6), FABRIC)
        bx, by = (cx, cy - 12 if cy < 80 else cy + 12) if a == 0 else (cx - 12 if cx < 80 else cx + 12, cy)
        p.add(pillow(rbox(x, y, bx, by, 16 if a == 0 else 5, 5 if a == 0 else 16, 4), 10, 8, 4), FABRIC)
    p.add(flat(circ(x, y, 80, 80, 44), 20, 3), WOOD_D)
    p.add(flat(circ(x, y, 80, 80, 40), 22, 2), GLASS)
    p.add(flat(circ(x, y, 92, 70, 7), 25, 2), CERAMIC)                         # cup
    p.add(flat(circ(x, y, 92, 70, 4.5), 22, 1), WOOD_D)
    return p.render()

def plant():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(circ(x, y, 80, 82, 30), 18, 6), CERAMIC)
    p.add(flat(circ(x, y, 80, 82, 25), 16, 2), SOIL)
    for i in range(9):
        a = i * 2 * np.pi / 9 + .2
        L = 46 + 8 * np.sin(i * 2.3)
        cx, cy = 80 + np.cos(a) * L * .5, 80 + np.sin(a) * L * .5
        d = ellipse(x, y, cx, cy, L * .52, 9, a)
        t = np.clip(np.hypot(x - 80, y - 80) / (L + 4), 0, 1)
        h = np.where(d < 0, 30 - t * 14 + np.clip(-d, 0, 4) * 1.2, -1)
        p.add(h, LEAF)
    p.add(dome(circ(x, y, 80, 80, 9), 34, 6), LEAF)
    return p.render(shadow=(9, 12), shadow_blur=9)

def desk():
    p = Prop(); x, y = p.xx, p.yy
    p.add(pillow(circ(x, y, 74, 132, 20), 6, 8, 9), FABRIC)                     # chair
    p.add(pillow(rbox(x, y, 74, 150, 18, 6, 5), 10, 8, 4), FABRIC)
    p.add(flat(rbox(x, y, 80, 70, 70, 40, 5), 20, 3), WOOD_L)
    p.add(flat(rbox(x, y, 66, 44, 30, 5, 2), 36, 2), BLACK)                    # monitor
    p.add(flat(rbox(x, y, 66, 48, 28, 2, 1), 37, 1), SCREEN_B)
    p.add(flat(rbox(x, y, 66, 72, 24, 8, 2), 23, 1.5), DARKMET)                # keyboard
    p.add(flat(rbox(x, y, 104, 82, 7, 9, 3), 23, 1.5), DARKMET)                # mouse pad
    p.add(dome(circ(x, y, 126, 50, 14), 40, 7), BRASS)                         # lamp
    p.add(dome(circ(x, y, 126, 50, 7), 42, 4), WARM)
    p.add(flat(rbox(x, y, 112, 94, 14, 10, 1), 22, 1), CERAMIC)                # papers
    return p.render()

def shelf():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 80, 72, 34, 3), 12, 2), WOOD_D)
    p.add(flat(np.maximum(rbox(x, y, 80, 80, 72, 34, 3), -rbox(x, y, 80, 80, 66, 28, 1)), 34, 2), WOOD_D)
    colors = [(170, 50, 60), (40, 90, 150), (220, 180, 80), (60, 130, 90), (200, 200, 200), (120, 60, 140), (230, 110, 60), (30, 30, 34)]
    xx0 = 16
    while xx0 < 142:
        w = rng.integers(5, 10)
        c = colors[rng.integers(0, len(colors))]
        hgt = rng.integers(22, 31)
        p.add(flat(rbox(x, y, xx0 + w / 2, 80, w / 2 - .5, 25, 1), hgt, 1), mat(c, spec=.25, shine=14, var=6))
        xx0 += w + 1
    return p.render()

def bar():
    p = Prop(); x, y = p.xx, p.yy
    for cx in (36, 80, 124):
        p.add(pillow(circ(x, y, cx, 132, 14), 8, 8, 8), LEATHER)
        p.add(flat(circ(x, y, cx, 132, 5), 17, 1), CHROME)
    p.add(flat(rbox(x, y, 80, 74, 76, 36, 8), 26, 3), WOOD_D)
    p.add(flat(rbox(x, y, 80, 92, 72, 12, 6), 28, 2), WOOD_L)                  # bar top lip
    bottles = [(255, 77, 126), (245, 181, 74), (90, 200, 120), (200, 230, 255), (255, 77, 126), (120, 170, 255), (245, 181, 74)]
    for i, c in enumerate(bottles):
        cx = 22 + i * 19
        p.add(dome(circ(x, y, cx, 56, 7), 44, 5), mat(c, spec=1.1, shine=70, var=3))
        p.add(flat(circ(x, y, cx, 56, 2.5), 47, 1), BLACK)
    return p.render()

def slots():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 82, 52, 64, 10), 44, 4), DARKMET)
    p.add(flat(rbox(x, y, 80, 22, 50, 6, 4), 48, 2), mat((255, 77, 126), emissive=.9, var=2))
    p.add(flat(rbox(x, y, 80, 66, 42, 24, 4), 40, 2), BLACK)
    for i in range(3):
        p.add(flat(rbox(x, y, 52 + i * 28, 66, 11, 20, 3), 41, 1), SCREEN)
    p.add(flat(rbox(x, y, 80, 114, 42, 10, 3), 46, 2), CHROME)
    for i in range(4):
        p.add(dome(circ(x, y, 50 + i * 20, 114, 5), 50, 3), mat((245, 181, 74) if i % 2 else (255, 77, 126), emissive=.6, var=2))
    p.add(dome(circ(x, y, 136, 56, 6), 58, 4), mat((230, 40, 60), spec=.9, shine=50, var=2))   # lever knob
    return p.render()

def counter():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 80, 74, 40, 4), 30, 2), STEEL)
    p.add(flat(rbox(x, y, 116, 80, 26, 22, 6), 20, 3), DARKMET)               # sink basin (recessed)
    p.add(flat(circ(x, y, 116, 52, 4), 38, 1), CHROME)                         # tap
    for cx, cy in [(36, 62), (36, 98), (72, 62), (72, 98)]:
        p.add(flat(circ(x, y, cx, cy, 13), 31, 1), BLACK)
        p.add(flat(circ(x, y, cx, cy, 9) * -1 + 0 if False else circ(x, y, cx, cy, 9), 32, 1), DARKMET)
    return p.render()

def monitors():
    p = Prop(); x, y = p.xx, p.yy
    p.add(pillow(circ(x, y, 80, 138, 18), 6, 8, 9), FABRIC)
    p.add(flat(rbox(x, y, 80, 74, 74, 36, 5), 22, 3), DARKMET)
    for i, cx in enumerate((32, 80, 128)):
        p.add(flat(rbox(x, y, cx, 50, 21, 5, 2), 40, 2), BLACK)
        p.add(flat(rbox(x, y, cx, 54, 19, 2, 1), 41, 1), SCREEN_B if i != 1 else SCREEN)
    p.add(flat(rbox(x, y, 80, 82, 30, 8, 2), 25, 1.5), BLACK)
    p.add(dome(circ(x, y, 132, 88, 6), 28, 3), RED)
    return p.render()

def pallet():
    p = Prop(); x, y = p.xx, p.yy
    for i in range(6):
        p.add(flat(rbox(x, y, 80, 22 + i * 23, 72, 9, 2), 8, 1.5), WOOD_L)
    p.add(flat(rbox(x, y, 56, 64, 34, 34, 3), 34, 2.5), CARD)
    p.add(flat(rbox(x, y, 56, 64, 4, 34, 1), 35, 1), TAPE)
    p.add(flat(rbox(x, y, 112, 104, 28, 28, 3), 26, 2.5), CARD)
    p.add(flat(rbox(x, y, 112, 104, 28, 4, 1), 27, 1), TAPE)
    return p.render()

def boxes():
    p = Prop(); x, y = p.xx, p.yy
    for cx, cy, s, h, tape_v in [(52, 96, 34, 26, True), (108, 104, 30, 20, False), (74, 46, 30, 38, True)]:
        p.add(flat(rbox(x, y, cx, cy, s, s, 3), h, 2.5), CARD)
        p.add(flat(rbox(x, y, cx, cy, 4 if tape_v else s, s if tape_v else 4, 1), h + 1, 1), TAPE)
    return p.render()

def crate():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 80, 62, 62, 4), 34, 3), WOOD)
    for i in range(5):
        p.add(flat(rbox(x, y, 80, 30 + i * 25, 60, 1, 0.5), 33.5, .5), WOOD_D)
    ang = np.pi / 4
    for a in (ang, -ang):
        d = ellipse(x, y, 80, 80, 80, 8, a)
        p.add(flat(np.maximum(d, rbox(x, y, 80, 80, 60, 60, 2)), 38, 2), WOOD_D)
    for cx in (22, 138):
        for cy in (22, 138):
            p.add(flat(rbox(x, y, cx, cy, 8, 8, 2), 37, 1.5), DARKMET)
    return p.render()

def vault():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 80, 74, 74, 8), 30, 4), DARKMET)
    p.add(flat(circ(x, y, 80, 80, 62), 34, 4), STEEL)
    p.add(flat(circ(x, y, 80, 80, 54), 36, 2), CHROME)
    p.add(flat(circ(x, y, 80, 80, 44), 36, 3), STEEL)
    for i in range(12):
        a = i * np.pi / 6
        p.add(dome(circ(x, y, 80 + np.cos(a) * 58, 80 + np.sin(a) * 58, 4), 40, 3), CHROME)
    for i in range(6):
        a = i * np.pi / 3
        d = ellipse(x, y, 80 + np.cos(a) * 18, 80 + np.sin(a) * 18, 20, 4, a)
        p.add(flat(d, 44, 2), CHROME)
    p.add(dome(circ(x, y, 80, 80, 12), 50, 7), mat((255, 77, 126), spec=.9, shine=50, var=3))
    for cx, cy in [(14, 14), (146, 14), (14, 146), (146, 146)]:
        p.add(dome(circ(x, y, cx, cy, 4), 33, 2), CHROME)
    return p.render(shadow=(8, 11))

def van():
    p = Prop(160, 260); x, y = p.xx, p.yy
    for cx, cy in [(28, 62), (132, 62), (28, 202), (132, 202)]:
        p.add(flat(rbox(x, y, cx, cy, 10, 22, 6), 12, 3), BLACK)
    p.add(flat(rbox(x, y, 80, 132, 58, 122, 26), 34, 10), WHITE_PAINT)
    p.add(flat(rbox(x, y, 80, 46, 48, 20, 12), 30, 6), GLASS)                 # windscreen
    p.add(flat(rbox(x, y, 80, 160, 50, 82, 14), 40, 6), WHITE_PAINT)            # roof
    for cx in (44, 116):
        p.add(flat(rbox(x, y, cx, 160, 3, 74, 2), 43, 1.5), DARKMET)            # roof rails
    p.add(flat(rbox(x, y, 80, 160, 46, 3, 1), 41, 1), PINK)                     # stripe
    for cx in (20, 140):
        p.add(flat(rbox(x, y, cx, 66, 6, 9, 3), 30, 2), DARKMET)                # mirrors
    for cx in (40, 120):
        p.add(flat(rbox(x, y, cx, 14, 14, 5, 3), 30, 2), WARM)                  # headlights
        p.add(flat(rbox(x, y, cx, 250, 12, 4, 2), 30, 2), RED)                  # tail lights
    return p.render(shadow=(8, 12), shadow_blur=9)

def camera():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(circ(x, y, 80, 112, 26), 10, 3), DARKMET)
    p.add(flat(rbox(x, y, 80, 92, 10, 20, 4), 18, 3), DARKMET)
    p.add(flat(rbox(x, y, 80, 64, 28, 38, 12), 32, 8), WHITE_PAINT)
    p.add(flat(circ(x, y, 80, 34, 14), 36, 3), BLACK)
    p.add(dome(circ(x, y, 80, 34, 10), 38, 5), GLASS)
    p.add(dome(circ(x, y, 100, 86, 4), 36, 2), RED)
    return p.render()


def laptop():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 104, 62, 38, 8), 10, 3), DARKMET)                         # base
    for i in range(4):
        for j in range(10):
            p.add(flat(rbox(x, y, 34 + j * 10.2, 90 + i * 9, 3.6, 3.2, 1), 12, 1), BLACK)  # keys
    p.add(flat(rbox(x, y, 80, 128, 16, 7, 3), 11, 1), mat((70, 74, 84), spec=.4, shine=30, var=2))
    p.add(flat(rbox(x, y, 80, 46, 62, 30, 8), 26, 3), DARKMET)                          # lid (open, seen from above)
    p.add(flat(rbox(x, y, 80, 46, 56, 24, 4), 27, 1), SCREEN)
    for i in range(4):
        p.add(flat(rbox(x, y, 58 + i * 12, 40 + (i % 2) * 8, 4, 2, 1), 28, .5), mat((255, 235, 245), emissive=1, var=1))
    return p.render()

def smoke():
    p = Prop(); x, y = p.xx, p.yy
    p.add(dome(rbox(x, y, 80, 88, 30, 44, 26), 40, 18), mat((70, 84, 74), spec=.35, shine=20, var=4))
    p.add(flat(rbox(x, y, 80, 48, 18, 10, 3), 46, 2), STEEL)
    p.add(flat(rbox(x, y, 104, 52, 22, 5, 2), 48, 2), STEEL)                            # spoon lever
    p.add(flat(np.maximum(circ(x, y, 64, 40, 10), -circ(x, y, 64, 40, 6)), 49, 1), CHROME)  # pin ring
    p.add(flat(rbox(x, y, 80, 92, 31, 5, 2), 41, 1), mat((245, 181, 74), spec=.3, var=2))
    return p.render(shadow=(8, 11))

def tranq():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 72, 112, 14, 30, 6), 22, 4), BLACK)                           # grip
    p.add(flat(rbox(x, y, 84, 64, 56, 15, 6), 28, 4), DARKMET)                          # slide
    p.add(flat(rbox(x, y, 128, 64, 22, 7, 3), 26, 2), BLACK)                            # barrel
    p.add(flat(np.maximum(circ(x, y, 90, 92, 13), -circ(x, y, 90, 92, 8)), 22, 2), DARKMET)  # trigger guard
    p.add(dome(rbox(x, y, 60, 30, 24, 5, 4), 24, 3), mat((90, 200, 140), spec=.6, shine=40, var=2))   # dart
    p.add(dome(circ(x, y, 38, 30, 6), 26, 3), PINK)
    return p.render()

def emp():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 84, 54, 46, 10), 26, 4), DARKMET)
    p.add(flat(circ(x, y, 80, 84, 30), 30, 3), STEEL)
    p.add(dome(circ(x, y, 80, 84, 20), 40, 10), mat((120, 190, 255), spec=.9, shine=50, var=2, emissive=.7))
    for cx in (34, 126):
        p.add(flat(rbox(x, y, cx, 84, 6, 30, 2), 32, 2), mat((245, 181, 74), spec=.6, shine=30, var=2))
    p.add(dome(circ(x, y, 124, 46, 6), 34, 3), RED)
    return p.render()

def drill():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 66, 118, 16, 30, 7), 22, 4), mat((230, 120, 40), spec=.4, shine=24, var=4))   # handle
    p.add(dome(rbox(x, y, 76, 66, 38, 22, 14), 34, 12), mat((230, 120, 40), spec=.45, shine=24, var=4))  # body
    p.add(flat(rbox(x, y, 76, 66, 12, 18, 4), 38, 2), BLACK)
    p.add(flat(rbox(x, y, 126, 66, 14, 8, 3), 30, 2), BLACK)                            # chuck
    p.add(flat(rbox(x, y, 148, 66, 12, 3, 1), 30, 1), CHROME)                           # bit
    p.add(flat(rbox(x, y, 66, 150, 22, 9, 3), 26, 2), BLACK)                            # battery
    return p.render()

def cash():
    p = Prop(); x, y = p.xx, p.yy
    BILL = mat((110, 160, 110), spec=.2, shine=14, var=5)
    BAND = mat((245, 181, 74), spec=.4, shine=20, var=2)
    for i, (cx, cy, h) in enumerate([(62, 96, 16), (102, 100, 16), (82, 64, 30)]):
        p.add(flat(rbox(x, y, cx, cy, 34, 20, 3), h, 1.5), BILL)
        p.add(flat(rbox(x, y, cx, cy, 6, 20, 1), h + .5, .5), BAND)
    return p.render()

if __name__ == '__main__':
    import os; os.makedirs(OUT, exist_ok=True)
    pass


def rug_persian():
    p = Prop(320, 200); x, y = p.xx, p.yy
    base = rbox(x, y, 160, 100, 150, 90, 6)
    p.add(flat(base, 3, 2), mat((96, 24, 38), spec=.05, shine=4, var=6, beta=.2))
    p.add(flat(np.maximum(base, -rbox(x, y, 160, 100, 136, 76, 4)), 3.4, 1), mat((150, 108, 58), spec=.05, shine=4, var=6, beta=.2))
    p.add(flat(np.maximum(rbox(x, y, 160, 100, 128, 68, 4), -rbox(x, y, 160, 100, 122, 62, 4)), 3.4, 1), mat((30, 40, 70), spec=.05, var=5, beta=.2))
    p.add(flat(ellipse(x, y, 160, 100, 50, 32), 3.6, 1), mat((196, 150, 84), spec=.05, var=6, beta=.2))
    p.add(flat(ellipse(x, y, 160, 100, 34, 20), 3.8, 1), mat((30, 40, 70), spec=.05, var=5, beta=.2))
    p.add(flat(ellipse(x, y, 160, 100, 12, 8), 4, 1), mat((196, 150, 84), spec=.05, var=6, beta=.2))
    for cx in (52, 268):
        p.add(flat(np.maximum(np.abs(x - cx) + np.abs(y - 100) - 26, -(np.abs(x - cx) + np.abs(y - 100) - 16)), 3.6, 1), mat((196, 150, 84), spec=.05, var=6, beta=.2))
    return p.render(shadow=(2, 3), shadow_blur=3, shadow_alpha=.4)

def rug_modern():
    p = Prop(320, 200); x, y = p.xx, p.yy
    base = rbox(x, y, 160, 100, 150, 90, 12)
    p.add(flat(base, 3, 2), mat((64, 68, 78), spec=.05, shine=4, var=5, beta=.2))
    p.add(flat(np.maximum(rbox(x, y, 160, 100, 140, 80, 9), -rbox(x, y, 160, 100, 136, 76, 8)), 3.3, 1), mat((255, 77, 126), spec=.05, var=3, beta=.2))
    p.add(flat(np.maximum(circ(x, y, 160, 100, 46), -circ(x, y, 160, 100, 42)), 3.3, 1), mat((150, 154, 164), spec=.05, var=3, beta=.2))
    return p.render(shadow=(2, 3), shadow_blur=3, shadow_alpha=.4)

def guard():
    p = Prop(); x, y = p.xx, p.yy
    NAVY = mat((40, 50, 80), spec=.18, shine=10, var=5, beta=.6)
    NAVY_D = mat((24, 30, 50), spec=.35, shine=24, var=4)
    SKIN = mat((200, 154, 124), spec=.2, shine=12, var=4)
    p.add(dome(ellipse(x, y, 30, 96, 16, 26, .25), 24, 10), NAVY)          # arms
    p.add(dome(ellipse(x, y, 128, 78, 16, 26, -.45), 24, 10), NAVY)
    p.add(dome(circ(x, y, 36, 120, 10), 26, 5), SKIN)                     # hands
    p.add(dome(circ(x, y, 132, 52, 10), 28, 5), SKIN)
    p.add(flat(rbox(x, y, 134, 32, 7, 18, 3), 34, 2), BLACK)              # flashlight, pointing forward (north)
    p.add(dome(circ(x, y, 134, 15, 7), 36, 4), WARM)
    p.add(pillow(ellipse(x, y, 80, 96, 54, 34), 16, 18, 18), NAVY)         # shoulders
    p.add(flat(rbox(x, y, 108, 88, 7, 6, 1.5), 35, 1), BRASS)              # chest badge
    p.add(dome(circ(x, y, 80, 86, 26), 46, 14), NAVY_D)                   # cap
    p.add(flat(ellipse(x, y, 80, 58, 22, 12), 42, 4), BLACK)              # brim
    p.add(dome(circ(x, y, 80, 80, 7), 50, 4), BRASS)                      # cap badge
    return p.render(shadow=(7, 10), shadow_blur=7)

def laptop():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 104, 62, 38, 8), 10, 3), DARKMET)                         # base
    for i in range(4):
        for j in range(10):
            p.add(flat(rbox(x, y, 34 + j * 10.2, 90 + i * 9, 3.6, 3.2, 1), 12, 1), BLACK)  # keys
    p.add(flat(rbox(x, y, 80, 128, 16, 7, 3), 11, 1), mat((70, 74, 84), spec=.4, shine=30, var=2))
    p.add(flat(rbox(x, y, 80, 46, 62, 30, 8), 26, 3), DARKMET)                          # lid (open, seen from above)
    p.add(flat(rbox(x, y, 80, 46, 56, 24, 4), 27, 1), SCREEN)
    for i in range(4):
        p.add(flat(rbox(x, y, 58 + i * 12, 40 + (i % 2) * 8, 4, 2, 1), 28, .5), mat((255, 235, 245), emissive=1, var=1))
    return p.render()

def smoke():
    p = Prop(); x, y = p.xx, p.yy
    p.add(dome(rbox(x, y, 80, 88, 30, 44, 26), 40, 18), mat((70, 84, 74), spec=.35, shine=20, var=4))
    p.add(flat(rbox(x, y, 80, 48, 18, 10, 3), 46, 2), STEEL)
    p.add(flat(rbox(x, y, 104, 52, 22, 5, 2), 48, 2), STEEL)                            # spoon lever
    p.add(flat(np.maximum(circ(x, y, 64, 40, 10), -circ(x, y, 64, 40, 6)), 49, 1), CHROME)  # pin ring
    p.add(flat(rbox(x, y, 80, 92, 31, 5, 2), 41, 1), mat((245, 181, 74), spec=.3, var=2))
    return p.render(shadow=(8, 11))

def tranq():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 72, 112, 14, 30, 6), 22, 4), BLACK)                           # grip
    p.add(flat(rbox(x, y, 84, 64, 56, 15, 6), 28, 4), DARKMET)                          # slide
    p.add(flat(rbox(x, y, 128, 64, 22, 7, 3), 26, 2), BLACK)                            # barrel
    p.add(flat(np.maximum(circ(x, y, 90, 92, 13), -circ(x, y, 90, 92, 8)), 22, 2), DARKMET)  # trigger guard
    p.add(dome(rbox(x, y, 60, 30, 24, 5, 4), 24, 3), mat((90, 200, 140), spec=.6, shine=40, var=2))   # dart
    p.add(dome(circ(x, y, 38, 30, 6), 26, 3), PINK)
    return p.render()

def emp():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 80, 84, 54, 46, 10), 26, 4), DARKMET)
    p.add(flat(circ(x, y, 80, 84, 30), 30, 3), STEEL)
    p.add(dome(circ(x, y, 80, 84, 20), 40, 10), mat((120, 190, 255), spec=.9, shine=50, var=2, emissive=.7))
    for cx in (34, 126):
        p.add(flat(rbox(x, y, cx, 84, 6, 30, 2), 32, 2), mat((245, 181, 74), spec=.6, shine=30, var=2))
    p.add(dome(circ(x, y, 124, 46, 6), 34, 3), RED)
    return p.render()

def drill():
    p = Prop(); x, y = p.xx, p.yy
    p.add(flat(rbox(x, y, 66, 118, 16, 30, 7), 22, 4), mat((230, 120, 40), spec=.4, shine=24, var=4))   # handle
    p.add(dome(rbox(x, y, 76, 66, 38, 22, 14), 34, 12), mat((230, 120, 40), spec=.45, shine=24, var=4))  # body
    p.add(flat(rbox(x, y, 76, 66, 12, 18, 4), 38, 2), BLACK)
    p.add(flat(rbox(x, y, 126, 66, 14, 8, 3), 30, 2), BLACK)                            # chuck
    p.add(flat(rbox(x, y, 148, 66, 12, 3, 1), 30, 1), CHROME)                           # bit
    p.add(flat(rbox(x, y, 66, 150, 22, 9, 3), 26, 2), BLACK)                            # battery
    return p.render()

def cash():
    p = Prop(); x, y = p.xx, p.yy
    BILL = mat((110, 160, 110), spec=.2, shine=14, var=5)
    BAND = mat((245, 181, 74), spec=.4, shine=20, var=2)
    for i, (cx, cy, h) in enumerate([(62, 96, 16), (102, 100, 16), (82, 64, 30)]):
        p.add(flat(rbox(x, y, cx, cy, 34, 20, 3), h, 1.5), BILL)
        p.add(flat(rbox(x, y, cx, cy, 6, 20, 1), h + .5, .5), BAND)
    return p.render()

if __name__ == '__main__':
    for fn in [sofa, table, plant, desk, shelf, bar, slots, counter, monitors, pallet, boxes, crate, vault, van, camera, rug_persian, rug_modern, guard, laptop, smoke, tranq, emp, drill, cash]:
        save(fn.__name__, fn())
        print(fn.__name__)
