"""Objetos nuevos del mapa (escala del personaje nuevo, ~61 px de alto)."""
import numpy as np
from px import C, hsh, vnoise, edge, shift, poly
from pal2 import S
from shade import *

WOOD = ['w4', 'w3', 'w2', 'w1', 'w0']
REDW = ['r4', 'r3', 'r2', 'r1', 'r0']
STONE = ['p4', 'p3', 'p2', 'p1', 'p0']
METAL = ['m3', 'm2', 'm1', 'm0']


def fill_cyl(cv, m, cx, half, pal, seed, streak=True, base_v=0.55, vgrad=0.0, y0=0, y1=1):
    """cilindro vertical (poste, tronco): claro a la izquierda"""
    for y, x in zip(*np.nonzero(m)):
        u = (x + .5 - cx) / max(1, half)
        v = base_v - 0.55 * u
        if streak:
            v += 0.35 * (vnoise(x * 3, y * 0.3, 1, seed) - .5)
        v += vgrad * (y - y0) / max(1, y1 - y0)
        cv.a[y, x] = ramp(v + dither(x, y, seed, .08), pal)


def outl(cv, m, col, mode='all'):
    p = np.pad(m, 1)
    o = m & (~p[2:, 1:-1] | ~p[:-2, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:])
    cv.a[o] = col
    return o


def snow_cap(cv, w, h, x0, x1, y, depth, seed, drip=True):
    """capa de nieve sobre una superficie horizontal (x0..x1 en la fila y)"""
    m = np.zeros((h, w), bool)
    for x in range(int(x0) - 1, int(x1) + 2):
        if not (0 <= x < w):
            continue
        top = y - depth + int(2 * vnoise(x, 0, 4, seed))
        bot = y + (1 if drip and hsh(x // 2, 5, seed) < .3 else 0) + (2 if drip and hsh(x, 6, seed) < .08 else 0)
        for yy in range(max(0, top), min(h, bot + 1)):
            m[yy, x] = True
    ys, xs = np.nonzero(m)
    for y_, x_ in zip(ys, xs):
        t = (y_ - (y - depth)) / max(1, depth + 1)
        v = 0.95 - 0.6 * t - 0.15 * (x_ - x0) / max(1, x1 - x0) + dither(x_, y_, seed, .1)
        cv.a[y_, x_] = ramp(v, SNOW)
    p = np.pad(m, 1)
    cv.a[m & ~p[2:, 1:-1]] = S['n4']
    cv.a[m & (~p[:-2, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]) & p[2:, 1:-1]] = S['no']
    return m


# ---------------------------------------------------------------- tocon
def tocon(seed=2):
    w, h = 56, 46
    cv = C(w, h)
    cx = w / 2
    # cuerpo con raices
    m = np.zeros((h, w), bool)
    top_c, rx, ry = 15, 17, 7
    for y in range(top_c, h - 4):
        t = (y - top_c) / (h - 4 - top_c)
        hw = rx + 9 * t ** 2.5
        m[y, int(cx - hw):int(cx + hw) + 1] = True
    for xn in (cx - 9, cx + 1, cx + 11):
        m &= ~poly(w, h, [(xn - 3, h - 3), (xn + 3, h - 3), (xn, h - 10)])
    fill_cyl(cv, m, cx, rx + 4, ['b4', 'b3', 'b2', 'b1', 'b0'], seed)
    outl(cv, m, S['bo'])
    # cara de arriba con anillos
    ys, xs = np.mgrid[0:h, 0:w] + .5
    top = ((xs - cx) / rx) ** 2 + ((ys - top_c) / ry) ** 2 <= 1
    for y, x in zip(*np.nonzero(top)):
        r = np.hypot((x + .5 - cx) / rx, (y + .5 - top_c) / ry)
        ring = (r * 4.5 + 0.4 * vnoise(x, y, 3, seed)) % 1
        v = 0.75 - 0.25 * r + (0.18 if ring < 0.3 else 0) - 0.1 * (x - cx) / rx
        cv.a[y, x] = ramp(v, WOOD)
    cv.a[edge(top)] = S['w3']
    # nieve al pie
    for x in range(w):
        col = np.nonzero(m[:, x])[0]
        if len(col) and vnoise(x, 1, 5, seed) > .45:
            yb = col.max()
            for yy in range(yb - int(2 + 3 * vnoise(x, 2, 3, seed)), yb + 1):
                cv.a[yy, x] = S['n1'] if yy < yb else S['n3']
    return cv, (6, h - 18, w - 12, 14)


# ---------------------------------------------------------------- banca (vista desde arriba)
def banca(seed=4):
    w, h = 112, 66
    cv = C(w, h)
    # respaldo (2 tablas) y asiento (2 tablas)
    planks = [(10, 9, REDW, -0.12), (20, 9, REDW, -0.08), (34, 12, REDW, 0.12), (47, 11, REDW, 0.08)]
    for i, (y0, ph, pal, b) in enumerate(planks):
        m = np.zeros((h, w), bool)
        m[y0:y0 + ph, 6:w - 6] = True
        for y, x in zip(*np.nonzero(m)):
            g = vnoise(x * 0.25, y * 1.5, 1, seed + i) - .5
            v = 0.55 + b + 0.35 * g - 0.25 * (y - y0) / ph + dither(x, y, seed, .06)
            cv.a[y, x] = ramp(v, pal)
        outl(cv, m, S['ro'])
        # clavos
        for nx in (20, w - 21):
            cv.a[y0 + ph // 2, nx] = S['r4']; cv.a[y0 + ph // 2, nx + 1] = S['r4']
    # patas/soportes oscuros entre respaldo y asiento
    for nx in (18, w - 22):
        cv.a[30:34, nx:nx + 5] = S['mo']
    snow_cap(cv, w, h, 6, w - 7, 10, 5, seed)
    for y0 in (20,):
        for x in range(8, 16):
            if hsh(x, 1, 3) < .6: cv.a[y0 - 1:y0 + 2, x] = S['n2']
    snow_cap(cv, w, h, 8, w - 9, h - 6, 3, seed + 1, drip=False)
    return cv, (6, 8, w - 12, h - 14)


# ---------------------------------------------------------------- faroles
def lantern(cv, cx, top, seed):
    """farol colgante: aro, techo, vidrio con llama"""
    w, h = cv.w, cv.h
    # aro
    for (y, x) in [(top, cx - 2), (top, cx - 1), (top, cx), (top, cx + 1), (top + 1, cx - 3), (top + 1, cx + 2),
                   (top + 2, cx - 3), (top + 2, cx + 2)]:
        cv.put(int(x), int(y), S['mo'])
    t = top + 3
    body = np.zeros((h, w), bool)
    body[t:t + 4, int(cx - 7):int(cx + 7)] = True            # techo
    body[t + 4:t + 15, int(cx - 6):int(cx + 6)] = True       # cuerpo
    body[t + 15:t + 18, int(cx - 7):int(cx + 7)] = True      # base
    for y, x in zip(*np.nonzero(body)):
        u = (x + .5 - cx) / 7
        cv.a[y, x] = ramp(0.6 - 0.6 * u + dither(x, y, seed, .1), METAL)
    outl(cv, body, S['mo'])
    glass = np.zeros((h, w), bool)
    glass[t + 5:t + 14, int(cx - 4):int(cx + 4)] = True
    for y, x in zip(*np.nonzero(glass)):
        d = np.hypot((x + .5 - cx) / 4, (y - (t + 10.5)) / 4.5)
        cv.a[y, x] = ramp(1 - d * 0.9, ['f5', 'f4', 'f3', 'f2', 'f1', 'f0'])
    # marco laton
    cv.a[t + 4, int(cx - 6):int(cx + 6)] = S['g1']
    cv.a[t + 14, int(cx - 6):int(cx + 6)] = S['g1']
    return (cx, t + 10)


def poste_farol_doble(seed=5):
    w, h = 104, 124
    cv = C(w, h)
    cx = w / 2
    # poste
    m = np.zeros((h, w), bool)
    m[14:h - 4, int(cx - 5):int(cx + 5)] = True
    fill_cyl(cv, m, cx, 5, WOOD, seed)
    outl(cv, m, S['wo'])
    # travesano con tornapuntas
    bar = np.zeros((h, w), bool)
    bar[22:29, 8:w - 8] = True
    bar |= poly(w, h, [(cx - 5, 28), (cx - 22, 28), (cx - 5, 46)])
    bar |= poly(w, h, [(cx + 5, 28), (cx + 22, 28), (cx + 5, 46)])
    for y, x in zip(*np.nonzero(bar)):
        v = 0.62 - 0.3 * (y - 22) / 24 + 0.25 * (vnoise(x * 0.3, y * 2, 1, seed) - .5)
        cv.a[y, x] = ramp(v, WOOD)
    outl(cv, bar, S['wo'])
    # cuerda atada
    for y in range(27, 32):
        for x in range(int(cx - 5), int(cx + 5)):
            if (x + y) % 3 == 0: cv.a[y, x] = S['c1']
    snow_cap(cv, w, h, 8, w - 9, 22, 5, seed)
    snow_cap(cv, w, h, cx - 5, cx + 4, 14, 5, seed + 2)
    snow_cap(cv, w, h, cx - 5, cx + 4, 72, 3, seed + 4, drip=False)
    lights = []
    for lx in (16, w - 17):
        for y in range(29, 36):
            cv.a[y, lx - 1:lx + 1] = S['c1']
        lights.append(lantern(cv, lx, 36, seed))
    # pie
    cv.a[h - 5:h - 3, int(cx - 7):int(cx + 7)] = S['n2']
    col = (int(cx - 9), h - 14, 18, 12)
    return cv, col, lights


def poste_farol(seed=6):
    w, h = 64, 120
    cv = C(w, h)
    px_ = 40
    # base de piedra
    st = np.zeros((h, w), bool)
    for y in range(h - 26, h - 3):
        t = (y - (h - 26)) / 23
        hw = 9 + 5 * t
        st[y, int(px_ - hw):int(px_ + hw)] = True
    for y, x in zip(*np.nonzero(st)):
        blk = vnoise(x * 0.35, y * 0.35, 1, seed) 
        v = 0.6 - 0.45 * (x - px_) / 14 + 0.4 * (blk - .5)
        cv.a[y, x] = ramp(v + dither(x, y, seed, .1), STONE)
    outl(cv, st, S['po'])
    # grietas entre piedras
    for y, x in zip(*np.nonzero(st)):
        if abs(vnoise(x * 0.35, y * 0.35, 1, seed) - 0.5) < 0.03:
            cv.a[y, x] = S['p4']
    # poste
    m = np.zeros((h, w), bool)
    m[12:h - 24, px_ - 5:px_ + 5] = True
    fill_cyl(cv, m, px_, 5, WOOD, seed)
    outl(cv, m, S['wo'])
    bar = np.zeros((h, w), bool)
    bar[20:27, 6:px_ + 9] = True
    bar |= poly(w, h, [(px_ - 5, 26), (px_ - 20, 26), (px_ - 5, 42)])
    for y, x in zip(*np.nonzero(bar)):
        v = 0.62 - 0.3 * (y - 20) / 22 + 0.25 * (vnoise(x * 0.3, y * 2, 1, seed) - .5)
        cv.a[y, x] = ramp(v, WOOD)
    outl(cv, bar, S['wo'])
    snow_cap(cv, w, h, 6, px_ + 8, 20, 5, seed)
    snow_cap(cv, w, h, px_ - 5, px_ + 4, 12, 5, seed + 2)
    snow_cap(cv, w, h, px_ - 13, px_ + 13, h - 26, 4, seed + 5)
    lx = 12
    for y in range(27, 34):
        cv.a[y, lx - 1:lx + 1] = S['c1']
    lights = [lantern(cv, lx, 34, seed)]
    col = (px_ - 13, h - 18, 27, 15)
    return cv, col, lights


# ---------------------------------------------------------------- antorcha (animada)
def antorcha(frame=0, seed=7):
    w, h = 22, 64
    cv = C(w, h)
    cx = w / 2
    m = np.zeros((h, w), bool)
    m[22:h - 3, int(cx - 3):int(cx + 3)] = True
    fill_cyl(cv, m, cx, 3, WOOD, seed)
    outl(cv, m, S['wo'])
    for y in (30, 40, 50):
        cv.a[y, int(cx - 3):int(cx + 3)] = S['w4']
    # cabeza envuelta
    hd = np.zeros((h, w), bool)
    hd[16:24, int(cx - 4):int(cx + 4)] = True
    for y, x in zip(*np.nonzero(hd)):
        cv.a[y, x] = ramp(0.5 - 0.4 * (x - cx) / 4 + dither(x, y, 3, .2), ['b4', 'b3', 'b2', 'c2'])
    outl(cv, hd, S['bo'])
    # llama
    rnd = np.random.RandomState(frame * 13 + 1)
    sway = [0, 1, 0, -1][frame % 4]
    fl = np.zeros((h, w), bool)
    for y in range(2, 18):
        t = (18 - y) / 16
        hw = 5.2 * np.sin(np.pi * min(1, (1 - t) * 0.9 + 0.1)) * (1 - t * 0.4)
        c = cx + sway * t * 1.5 + 0.6 * np.sin(y * 0.9 + frame)
        fl[y, int(round(c - hw)):int(round(c + hw)) + 1] = True
    fl &= ~((np.random.RandomState(frame).rand(h, w) < 0.15) & (np.arange(h)[:, None] < 7))
    for y, x in zip(*np.nonzero(fl)):
        d = abs(x + .5 - (cx + sway)) / 5 + (18 - y) / 22
        cv.a[y, x] = ramp(1 - d, ['f4', 'f3', 'f2', 'f1', 'f0'])
    cv.a[edge(fl) & (np.arange(h)[:, None] < 16)] = S['f4']
    # chispa
    sy = [4, 1, 3, 0][frame % 4]
    cv.put(int(cx + [2, -2, 3, -1][frame % 4]), sy, S['f2'])
    return cv


# ---------------------------------------------------------------- roca nevada
def roca_nevada(seed=8, W=86, Hh=64):
    w, h = W + 6, Hh + 6
    cv = C(w, h)
    m, nx, ny = blob_mask(w, h, w / 2, h * 0.56, W / 2, Hh * 0.46, seed, wob=0.1, freq=6)
    # facetas de piedra
    for y, x in zip(*np.nonzero(m)):
        f = vnoise(x * 0.18, y * 0.18, 1, seed)
        fac = np.floor(f * 5) / 5
        v = float(lit(np.array(nx[y, x]), np.array(ny[y, x]), 0.3)) * 0.8 + 0.3 * (fac - .5) + dither(x, y, seed, .05)
        cv.a[y, x] = ramp(v, STONE)
    # nieve: placas sobre las caras de arriba
    sn = m & (ny < -0.05 + 0.5 * (np.vectorize(lambda a, b: vnoise(a * 0.15, b * 0.15, 1, seed + 3))(*np.mgrid[0:h, 0:w][::-1]) - 0.5))
    sn |= m & (ny < -0.45)
    for y, x in zip(*np.nonzero(sn)):
        v = float(lit(np.array(nx[y, x]), np.array(ny[y, x]), 0.2)) * 1.1 + dither(x, y, seed, .06)
        cv.a[y, x] = ramp(v, SNOW)
    p = np.pad(sn, 1)
    cv.a[sn & ~p[2:, 1:-1] & m] = S['n4']
    o = outl(cv, m, S['po'])
    cv.a[o & sn] = S['no']
    return cv, (4, int(h * 0.45), w - 8, int(h * 0.5))


# ---------------------------------------------------------------- arbusto nevado
def arbusto_nevado(seed=9, W=70, Hh=60):
    w, h = W + 6, Hh + 8
    cv = C(w, h)
    cx = w / 2
    fm, fx, fy = blob_mask(w, h, cx, h * 0.55, W / 2, Hh * 0.45, seed, wob=0.12, freq=9)
    jag = np.zeros((h, w), bool)
    for x in range(w):
        col = np.nonzero(fm[:, x])[0]
        if len(col):
            jag[col.max():col.max() + int(hsh(x // 2, 1, seed) * 4), x] = True
    fm |= jag
    for y, x in zip(*np.nonzero(fm)):
        v = 0.75 - 0.9 * (y / h) + 0.4 * (vnoise(x, y * 1.2, 2.2, seed) - .5) - 0.25 * (x - cx) / (W / 2)
        cv.a[y, x] = ramp(v + dither(x, y, seed, .1), FOL)
    p = np.pad(fm, 1)
    cv.a[fm & ~p[2:, 1:-1]] = S['vo']
    # nieve encima: dos o tres bultos
    rnd = np.random.RandomState(seed)
    sn_all = np.zeros((h, w), bool)
    for (bx, by, rx, ry) in [(cx - W * 0.12, h * 0.35, W * 0.34, Hh * 0.27), (cx + W * 0.16, h * 0.42, W * 0.3, Hh * 0.24),
                             (cx - W * 0.25, h * 0.55, W * 0.2, Hh * 0.15)]:
        m, nx, ny = blob_mask(w, h, bx, by, rx, ry, seed + int(bx), wob=0.15, freq=7)
        m &= fm | shift(fm, 0, -3)
        paint_snow(cv, m, nx, ny * 0.8 - 0.2, seed, bright=0.02)
        pp = np.pad(m, 1)
        cv.a[m & ~pp[2:, 1:-1]] = S['n5']
        cv.a[m & ~pp[:-2, 1:-1] & shift(sn_all, 0, 1)] = S['n3']
        sn_all |= m
    allm = cv.a[..., 3] > 0
    p = np.pad(allm, 1)
    ext = allm & (~p[:-2, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]) & sn_all
    cv.a[ext] = S['no']
    return cv, (4, int(h * 0.55), w - 8, int(h * 0.38))


# ---------------------------------------------------------------- piedras nevadas (grupo)
def piedras_nevadas(seed=10):
    w, h = 70, 58
    cv = C(w, h)
    rnd = np.random.RandomState(seed)
    allm = np.zeros((h, w), bool)
    stones = []
    for i in range(9):
        a = i / 9 * 6.28 + rnd.uniform(-.3, .3)
        r = 0 if i == 0 else rnd.uniform(11, 21)
        stones.append((w / 2 + np.cos(a) * r, h / 2 + 3 + np.sin(a) * r * 0.75, rnd.uniform(8.5, 12), rnd.uniform(6.5, 9)))
    stones.sort(key=lambda s: s[1])
    for i, (bx, by, rx, ry) in enumerate(stones):
        m, nx, ny = blob_mask(w, h, bx, by, rx, ry, seed + i, wob=0.18, freq=4)
        for y, x in zip(*np.nonzero(m)):
            l = float(lit(np.array(nx[y, x]), np.array(ny[y, x]), 0.3))
            if ny[y, x] < 0.05:
                cv.a[y, x] = ramp(l * 1.1 + dither(x, y, i, .05), SNOW)
            else:
                cv.a[y, x] = ramp(l * 0.7 + 0.1, ['vo', 'v5', 'v4', 'v3'])
        outl(cv, m, S['vo'])
        pp = np.pad(m, 1)
        top = m & ~pp[:-2, 1:-1]
        cv.a[top] = S['no']
        allm |= m
    return cv, (6, 18, w - 12, h - 22)


# ---------------------------------------------------------------- cojin
def cojin(seed=11, pal=('t3', 't2', 't1', 't0')):
    """cojin cuadrado acolchado visto desde arriba, con las esquinas en punta"""
    w, h = 46, 34
    cv = C(w, h)
    ys, xs = np.mgrid[0:h, 0:w] + .5
    u = (xs - w / 2) / (w / 2 - 2); v = (ys - h / 2) / (h / 2 - 3)
    # cuadrado con lados hundidos (las esquinas sobresalen)
    side = np.maximum(np.abs(u), np.abs(v))
    pinch = 0.10 * (1 - np.abs(u)) * (np.abs(v) > 0.7) + 0.12 * (1 - np.abs(v)) * (np.abs(u) > 0.7)
    m = side + pinch <= 1.0
    for y, x in zip(*np.nonzero(m)):
        nx, ny = u[y, x] * 0.8, v[y, x] * 0.8
        l = float(lit(np.array(nx), np.array(ny), 0.35))
        tuft = np.hypot(u[y, x], v[y, x])
        cross = min(abs(u[y, x] - v[y, x]), abs(u[y, x] + v[y, x]))
        val = l * 1.05 - (0.3 if (cross < 0.1 and tuft < 0.55) else 0) - (0.2 if tuft < 0.12 else 0) + dither(x, y, seed, .05)
        cv.a[y, x] = ramp(val, list(pal))
    outl(cv, m, S['to'])
    return cv


# ---------------------------------------------------------------- cerca de madera
def cerca(seed=12, rota=False, n=4):
    gap = 40
    w = gap * (n - 1) + 16
    h = 58
    cv = C(w, h)
    posts = [8 + i * gap for i in range(n)]
    # travesanos
    rails = [(16, 6), (34, 6)]
    for k, (ry, rh) in enumerate(rails):
        for i in range(n - 1):
            x0, x1 = posts[i] + 5, posts[i + 1] - 5
            m = np.zeros((h, w), bool)
            if rota and i == n - 2 and k == 1:
                m |= poly(w, h, [(x0, ry), (x0 + 12, ry), (x0 + 22, ry + 16), (x0 + 17, ry + 18), (x0, ry + rh)])
                m[ry:ry + rh, x1 - 7:x1 + 1] = True
            else:
                m[ry:ry + rh, x0:x1 + 1] = True
            for y, x in zip(*np.nonzero(m)):
                v = 0.65 - 0.5 * (y - ry) / rh + 0.3 * (vnoise(x * 0.3, y * 2, 1, seed + k) - .5)
                cv.a[y, x] = ramp(v + dither(x, y, seed, .06), WOOD)
            outl(cv, m, S['wo'])
            snow_cap(cv, w, h, x0, x1, ry, 3 if k == 0 else 2, seed + i + k * 7, drip=True) if not (rota and i == n - 2 and k == 1) else None
    for px_ in posts:
        m = np.zeros((h, w), bool)
        m[6:h - 4, px_ - 6:px_ + 6] = True
        fill_cyl(cv, m, px_, 6, WOOD, seed + px_)
        outl(cv, m, S['wo'])
        snow_cap(cv, w, h, px_ - 6, px_ + 5, 7, 5, seed + px_)
    col = (2, h - 16, w - 4, 12)
    return cv, col


if __name__ == '__main__':
    from PIL import Image
    ims = [tocon()[0], banca()[0], poste_farol_doble()[0], poste_farol()[0], antorcha(0), antorcha(1), roca_nevada()[0],
           arbusto_nevado()[0], piedras_nevadas()[0], cojin(), cerca()[0], cerca(rota=True)[0]]
    ims = [i.img() for i in ims]
    W = sum(i.width for i in ims) + 12 * len(ims) + 80; H = max(i.height for i in ims) + 10
    bg = Image.new('RGBA', (W, H), (205, 214, 232, 255))
    x = 5
    for im in ims:
        bg.alpha_composite(im, (x, H - im.height - 5)); x += im.width + 12
    ch = Image.open('/home/claude/nm/out/cuerpo/parado.png').convert('RGBA')
    bg.alpha_composite(ch, (x - 10, H - 85))
    bg.resize((W * 2, H * 2), Image.NEAREST).save('t_objs.png')
