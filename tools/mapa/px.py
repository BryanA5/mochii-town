"""Mini libreria de pixel art (1x, sin suavizado)."""
import numpy as np
from PIL import Image, ImageDraw


def hx(s):
    s = s.lstrip('#')
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)


def hsh(x, y, s=0):
    h = (x * 374761393 + y * 668265263 + s * 974634151) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 4294967296.0


def vnoise(x, y, scale, s=0):
    """value noise suave en [0,1]"""
    fx, fy = x / scale, y / scale
    x0, y0 = int(np.floor(fx)), int(np.floor(fy))
    tx, ty = fx - x0, fy - y0
    tx = tx * tx * (3 - 2 * tx)
    ty = ty * ty * (3 - 2 * ty)
    a = hsh(x0, y0, s); b = hsh(x0 + 1, y0, s)
    c = hsh(x0, y0 + 1, s); d = hsh(x0 + 1, y0 + 1, s)
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


# ---------------------------------------------------------------- paleta invierno
P = dict(
    # nieve
    sn0=hx('#f7faff'), sn1=hx('#e9f0ff'), sn2=hx('#d7e3fa'), sn3=hx('#bccdee'),
    sn4=hx('#a3b6de'), sn5=hx('#8aa4c5'), sn6=hx('#6f88ad'),
    # follaje azul noche
    f0=hx('#577c9e'), f1=hx('#3d5f80'), f2=hx('#2f4966'), f3=hx('#233a55'),
    f4=hx('#1b2c45'), fo=hx('#121d33'),
    # madera oscura (troncos)
    t0=hx('#5c5a6e'), t1=hx('#45445a'), t2=hx('#343447'), t3=hx('#262637'), to=hx('#181826'),
    # madera calida (carteles, cestas)
    w0=hx('#e3b073'), w1=hx('#c98f5c'), w2=hx('#a06c45'), w3=hx('#7a4e33'), wo=hx('#4a2e22'),
    # piedra
    r0=hx('#c3c8d4'), r1=hx('#a5abb8'), r2=hx('#8b909c'), r3=hx('#6d7180'), r4=hx('#525564'), ro=hx('#363846'),
    # metal farol
    m0=hx('#6a6478'), m1=hx('#4a4558'), m2=hx('#34303f'), mo=hx('#1e1b26'),
    # luz
    l0=hx('#fff6c8'), l1=hx('#ffe07a'), l2=hx('#ffb83d'), l3=hx('#f27a24'), l4=hx('#d4471c'), l5=hx('#9e2a1a'),
    # rojos / verdes navidad
    rd0=hx('#ff6b6b'), rd1=hx('#e0303a'), rd2=hx('#b01f30'), rd3=hx('#7a1426'),
    g0=hx('#6fcf6a'), g1=hx('#3e9e4a'), g2=hx('#2a7438'), g3=hx('#1a4a28'),
    y0=hx('#ffe98a'), y1=hx('#f5c542'), y2=hx('#c9902a'),
    k=hx('#121212'), wh=hx('#ffffff'),
    pk0=hx('#ffd1dc'), pk1=hx('#f4a0b5'), pk2=hx('#d9607e'), pk3=hx('#a83a5a'),
)
T = (0, 0, 0, 0)


class C:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.a = np.zeros((h, w, 4), np.uint8)

    def put(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h and c is not None:
            s.a[y, x] = c

    def get(s, x, y):
        if 0 <= x < s.w and 0 <= y < s.h:
            return tuple(s.a[y, x])
        return T

    def on(s, x, y):
        return 0 <= x < s.w and 0 <= y < s.h and s.a[y, x, 3] > 0

    def paint(s, mask, fn):
        ys, xs = np.nonzero(mask)
        for y, x in zip(ys, xs):
            c = fn(int(x), int(y))
            if c is not None:
                s.a[y, x] = c

    def img(s):
        return Image.fromarray(s.a, 'RGBA')

    def save(s, p):
        s.img().save(p)


def empty(w, h):
    return np.zeros((h, w), bool)


def ell(w, h, cx, cy, rx, ry, wob=0.0, seed=0, wscale=4.0):
    m = empty(w, h)
    ys, xs = np.mgrid[0:h, 0:w]
    dx = (xs + 0.5 - cx) / rx
    dy = (ys + 0.5 - cy) / ry
    d = np.sqrt(dx * dx + dy * dy)
    if wob:
        ang = np.arctan2(dy, dx)
        n = np.zeros_like(d)
        for y in range(h):
            for x in range(w):
                if d[y, x] < 1.5:
                    a = ang[y, x]
                    n[y, x] = vnoise(np.cos(a) * 8 + 50, np.sin(a) * 8 + 50, wscale / 4, seed) - 0.5
        d = d - n * wob
    return d <= 1.0


def poly(w, h, pts):
    im = Image.new('1', (w, h), 0)
    ImageDraw.Draw(im).polygon(pts, fill=1)
    return np.array(im, bool)


def edge(mask, diag=False):
    """pixeles del mask cuyo vecino (4 u 8) esta fuera"""
    m = mask
    p = np.pad(m, 1)
    out = ~p[:-2, 1:-1] | ~p[2:, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]
    if diag:
        out |= ~p[:-2, :-2] | ~p[:-2, 2:] | ~p[2:, :-2] | ~p[2:, 2:]
    return m & out


def shift(m, dx, dy):
    out = np.zeros_like(m)
    h, w = m.shape
    xs0, xs1 = max(0, dx), min(w, w + dx)
    ys0, ys1 = max(0, dy), min(h, h + dy)
    out[ys0:ys1, xs0:xs1] = m[ys0 - dy:ys1 - dy, xs0 - dx:xs1 - dx]
    return out


def zoom(img, k):
    return img.resize((img.width * k, img.height * k), Image.NEAREST)
