"""Arboles nevados con volumen: copas en 'cojines' (cara de arriba con nieve abultada,
cara frontal de la nieve con flecos, follaje en sombra debajo) + tronco con raices.
Luz desde arriba a la izquierda. Las copas de arriba proyectan sombra sobre las de abajo."""
import numpy as np
from px import *

FOL = ['f0', 'f1', 'f2', 'f3', 'f4']


def _tone(pal, v):
    v = min(max(v, 0.0), 0.999)
    return P[pal[int(v * len(pal))]]


def _segments(rnd, n, wmin, wmax):
    """divide [0,n) en tramos de ancho aleatorio -> lista (x0, x1)"""
    out, x = [], 0
    while x < n:
        wd = rnd.randint(wmin, wmax + 1)
        out.append((x, min(n, x + wd))); x += wd
    return out


RAMP_T = ['sn3', 'sn4', 'sn5', 'f0']      # transicion nieve -> follaje
RAMP_F = ['f1', 'f2', 'f3', 'f4']


def cushion(cv, cx, cy, rx, ry, seed, shade_mask=None, snow=0.5):
    """Cojin de follaje nevado: nieve arriba que pasa al follaje con un degradado
    de tonos en dientes (como llamas), follaje cada vez mas oscuro hacia abajo."""
    w, h = cv.w, cv.h
    rnd = np.random.RandomState(seed)
    x0i, x1i = int(np.floor(cx - rx)), int(np.ceil(cx + rx))
    n = x1i - x0i + 1
    lump = np.zeros(n); lside = np.zeros(n)
    for (a, b) in _segments(rnd, n, max(6, int(rx * .2)), max(9, int(rx * .45))):
        amp = rnd.uniform(1.5, 3.5)
        for i in range(a, b):
            t = (i + .5 - a) / (b - a)
            lump[i] = amp * np.sin(np.pi * t)
            lside[i] = 1 - 2 * t
    scal = np.zeros(n)
    for (a, b) in _segments(rnd, n, 4, 7):
        tip = rnd.uniform(1.5, 3.5)
        for i in range(a, b):
            t = (i + .5 - a) / (b - a)
            scal[i] = tip * (1 - abs(2 * t - 1)) ** 1.5
    # dientes por columna, distintos para cada frontera de tono
    def teeth(k, amp):
        r = np.random.RandomState(seed * 13 + k)
        out = np.zeros(n)
        for (a, b) in _segments(r, n, 2, 6):
            sgn = r.choice([-1, 1]); A = r.uniform(.4, 1) * amp
            for i in range(a, b):
                t = (i + .5 - a) / (b - a)
                out[i] = sgn * A * ((1 - abs(2 * t - 1)) - .5)
        return out
    tz = [teeth(k, 0.11) for k in range(10)]
    asym = rnd.uniform(-0.12, 0.12)
    top = np.full(w, 1e9); bot = np.full(w, -1e9)
    for x in range(max(0, x0i), min(w, x1i + 1)):
        i = x - x0i
        u = (x + .5 - cx) / rx
        if abs(u) > 1.0:
            continue
        env = np.sqrt(1 - u * u)
        top[x] = cy - ry * 0.9 * env ** 0.85 * (1 + asym * u) - lump[i] * env ** 0.5
        bot[x] = cy + ry * 0.8 * env ** 0.7 + scal[i] * env ** 0.3
    ys = np.arange(h)[:, None] + .5
    M = (ys >= top[None, :]) & (ys <= bot[None, :])
    E = edge(M)
    S = np.zeros_like(M)
    b0 = snow
    bands = [b0, b0 + .045, b0 + .09, b0 + .135, b0 + .18]   # limites de la transicion
    for y, x in zip(*np.nonzero(M)):
        u = (x + .5 - cx) / rx
        i = x - x0i
        z = ((y + .5) - top[x]) / max(1.0, bot[x] - top[x])
        zz = z + 0.1 * u
        if zz + tz[0][i] < bands[0]:
            S[y, x] = True
            if E[y, x]:
                c = P['sn4'] if u < 0.3 else P['sn5']
            else:
                q = zz / bands[0]
                L = 0.65 - 1.25 * q - 0.75 * u + 0.3 * lside[i] * (1 - q)
                L += (vnoise(x, y, 2.5, seed) - .5) * 0.35
                c = P['sn0'] if L > 0.25 else P['sn1'] if L > -0.4 else P['sn2'] if L > -0.95 else P['sn3']
        else:
            k = 0
            while k < 4 and zz + tz[k + 1][i] >= bands[k + 1]:
                k += 1
            if k < 4:
                c = P[RAMP_T[k]]
            else:
                f = (zz - bands[4]) / max(0.05, 1 - bands[4])
                f += 0.25 * u
                j = 0
                for lim, tt in zip((0.22, 0.5, 0.78), tz[5:8]):
                    if f + tt[i] * 3 >= lim:
                        j += 1
                c = P[RAMP_F[j]]
            if E[y, x]:
                c = P['fo']
        cv.a[y, x] = c
    if shade_mask is not None:
        sh = shift(shade_mask, 3, 5) & S & ~shade_mask
        darker = {P['sn0']: P['sn2'], P['sn1']: P['sn2'], P['sn2']: P['sn3'], P['sn3']: P['sn4']}
        for y, x in zip(*np.nonzero(sh)):
            c = tuple(cv.a[y, x])
            if c in darker:
                cv.a[y, x] = darker[c]
    return M


def bark(cv, M, seed, lit_edge=True):
    """sombreado cilindrico del tronco/raiz + vetas verticales"""
    E = edge(M)
    for y, x in zip(*np.nonzero(M)):
        if E[y, x]:
            cv.a[y, x] = P['to']
            continue
        # posicion en el ancho de esa fila
        xl = x
        while xl - 1 >= 0 and M[y, xl - 1]:
            xl -= 1
        xr = x
        while xr + 1 < cv.w and M[y, xr + 1]:
            xr += 1
        t = (x - xl) / max(1, xr - xl)
        v = 0.15 + t * 0.75
        if (x + seed) % 4 == 0 and hsh(x, y // 5, seed) < .6:
            v += 0.22   # veta oscura
        if (x + seed) % 7 == 3 and hsh(x, y // 4, seed + 1) < .5:
            v -= 0.2    # veta clara
        v += (hsh(x, y, seed) - .5) * 0.1
        cv.a[y, x] = _tone(['t0', 't1', 't2', 't3'], v)


def taper(w, h, x0, y0, x1, y1, t0, t1):
    ang = np.arctan2(y1 - y0, x1 - x0)
    nx, ny = -np.sin(ang), np.cos(ang)
    return poly(w, h, [(x0 + nx * t0, y0 + ny * t0), (x1 + nx * t1, y1 + ny * t1),
                       (x1 - nx * t1, y1 - ny * t1), (x0 - nx * t0, y0 - ny * t0)])


def trunk(cv, bx, by, top_y, wb, wt, branches, seed):
    w, h = cv.w, cv.h
    hb, ht = wb / 2, wt / 2
    # tronco con leve curva
    pts_l, pts_r = [], []
    n = 8
    for i in range(n + 1):
        t = i / n
        y = by - 3 - (by - 3 - top_y) * t
        half = hb + (ht - hb) * t ** 0.7
        off = np.sin(t * 2.4 + seed) * 1.5
        pts_l.append((bx - half + off, y)); pts_r.append((bx + half + off, y))
    M = poly(w, h, pts_l + pts_r[::-1])
    # raices
    roots = [(-1, 0.55, 0.0), (1, 0.6, 0.0), (-1, 0.15, 2.5), (1, 0.2, 2.0)]
    R = empty(w, h)
    for sgn, start, drop in roots:
        x0 = bx + sgn * hb * start
        y0 = by - 10
        x1 = bx + sgn * (hb + wb * 0.75)
        y1 = by - 1 + drop * 0
        R |= taper(w, h, x0, y0, x1, y1, max(3.0, wb * 0.3), 1.4)
    for sgn in (-1, 1):  # raiz frontal
        R |= taper(w, h, bx + sgn * 2, by - 8, bx + sgn * hb * 0.9, by + 0.5, 2.5, 1.2)
    B = empty(w, h)
    for (x0, y0, x1, y1, t) in branches:
        B |= taper(w, h, x0, y0, x1, y1, t + 1.5, 1.0)
    bark(cv, B & ~M, seed + 3)
    bark(cv, M | R, seed)
    cv.trunk_mask = M | R | B
    # nieve sobre las raices (bordes de arriba de cada raiz)
    top = R & ~shift(R, 0, 1) & ~M
    for y, x in zip(*np.nonzero(top)):
        cv.a[y, x] = P['sn1'] if hsh(x, y, 7) < .7 else P['sn0']
        if y + 1 < h and R[y + 1, x] and hsh(x, y, 9) < .5:
            cv.a[y + 1, x] = P['sn3']
    # nieve al pie (montoncito irregular)
    for x in range(int(bx - hb - wb * 0.8), int(bx + hb + wb * 0.8) + 1):
        if 0 <= x < w and (M | R)[by - 1, x] and hsh(x, 1, seed) < .45:
            cv.a[by - 1, x] = P['sn2']
            if hsh(x, 2, seed) < .4 and (M | R)[by - 2, x]:
                cv.a[by - 2, x] = P['sn1']
    return M | R


TREE_LAYOUTS = {
    1: dict(w=148, h=164, base=(74, 162), top=76, clumps=[
        (74, 32, 42, 24),
        (38, 66, 35, 21), (110, 64, 35, 21),
        (42, 102, 32, 19), (106, 100, 34, 20)],
        branches=[(74, 112, 42, 98, 4), (74, 108, 104, 96, 4), (72, 96, 40, 62, 3), (76, 94, 108, 60, 3),
                  (74, 90, 74, 36, 3)]),
    2: dict(w=152, h=160, base=(76, 158), top=80, clumps=[
        (76, 30, 42, 23),
        (38, 64, 35, 20), (114, 62, 35, 21),
        (44, 98, 35, 19), (108, 96, 37, 20)],
        branches=[(76, 112, 46, 96, 4), (76, 110, 106, 94, 4), (74, 98, 40, 62, 3), (78, 96, 112, 60, 3),
                  (76, 92, 76, 34, 3)]),
    3: dict(w=126, h=140, base=(63, 138), top=72, clumps=[
        (63, 32, 35, 21),
        (34, 62, 29, 18), (92, 60, 30, 18),
        (63, 86, 31, 17)],
        branches=[(63, 100, 36, 62, 3), (63, 98, 90, 60, 3), (63, 90, 63, 34, 3)]),
}


def scaled_layout(v, k=1.0):
    """El diseno del arbol v a otra escala (k): se vuelve a dibujar, no se estira el pixel art."""
    L = TREE_LAYOUTS[v]
    if k == 1.0:
        return L
    r = lambda n: int(round(n * k))
    bx, by = r(L['base'][0]), r(L['base'][1])
    return dict(w=r(L['w']), h=by + (L['h'] - L['base'][1]), base=(bx, by), top=r(L['top']),
                clumps=[(r(cx), r(cy), max(6, r(rx)), max(4, r(ry))) for cx, cy, rx, ry in L['clumps']],
                branches=[(r(x0), r(y0), r(x1), r(y1), max(2, r(t))) for x0, y0, x1, y1, t in L['branches']])


def trunk_width(k=1.0):
    """ancho del tronco abajo (wb) y arriba (wt) para la escala k"""
    return max(9, int(round(16 * k))), max(5, int(round(9 * k)))


def make_tree(v, k=1.0):
    L = scaled_layout(v, k)
    cv = C(L['w'], L['h'])
    bx, by = L['base']
    wb, wt = trunk_width(k)
    trunk(cv, bx, by, L['top'], wb, wt, L['branches'], seed=v)
    acc = empty(cv.w, cv.h)
    for i, (cx, cy, rx, ry) in enumerate(sorted(L['clumps'], key=lambda c: c[1])):
        m = cushion(cv, cx, cy, rx, ry, seed=v * 31 + i, shade_mask=acc.copy())
        acc |= m
    # sombra de la copa sobre el tronco
    near = empty(cv.w, cv.h)
    for kk in range(1, max(4, int(8 * k_or1(k))) + 1):
        near |= shift(acc, 0, kk)
    darker = {P['t0']: P['t2'], P['t1']: P['t2'], P['t2']: P['t3'], P['t3']: P['to']}
    for y, x in zip(*np.nonzero(cv.trunk_mask & near & ~acc)):
        c = tuple(cv.a[y, x])
        if c in darker:
            cv.a[y, x] = darker[c]
    return cv


def k_or1(k):
    return k if k else 1.0


def canopy_bounds(v, k=1.0):
    """x minima y maxima de la copa (para la zona de choque)"""
    cv = make_tree(v, k)
    a = cv.a[..., 3] > 0
    xs = np.nonzero(a.any(axis=0))[0]
    return int(xs.min()), int(xs.max())


# ---- version vieja, la siguen usando los arbustos
def snow_clump(cv, cx, cy, rx, ry, seed, body=True, snow_frac=0.55, pal='f'):
    return cushion(cv, cx, cy, rx, ry * 1.25, seed)


if __name__ == '__main__':
    from PIL import Image
    ims = [make_tree(v).img() for v in (1, 2, 3)]
    W = sum(i.width for i in ims) + 40
    bg = Image.new('RGBA', (W, 180), P['sn1'])
    x = 10
    for i in ims:
        bg.alpha_composite(i, (x, 180 - i.height - 6)); x += i.width + 10
    zoom(bg, 3).save('prev_tree.png')
