"""Comida (estilo 3/4 cenital, bloques limpios, contorno selectivo): frutas, pan, postres, plato y manta.
Cada comida tiene su version mordida (1 y 2 mordiscos) y migajas, para comer en la mano."""
import numpy as np
from scipy import ndimage as ndi
from pt import *
from objetos import line_mask


def shade(cv, m, ramp, cx=None, cy=None, rx=None, ry=None, shine=True):
    """volumen simple: luz arriba-izquierda (ramp[0]), base ramp[1], sombra abajo-derecha ramp[2], borde ramp[3]"""
    h, w = m.shape
    ys, xs = grid(w, h)
    yy, xx = np.nonzero(m)
    cx = xx.mean() + .5 if cx is None else cx
    cy = yy.mean() + .5 if cy is None else cy
    rx = (xx.max() - xx.min() + 1) / 2 if rx is None else rx
    ry = (yy.max() - yy.min() + 1) / 2 if ry is None else ry
    u, v = (xs - cx) / rx, (ys - cy) / ry
    cv.put(m, ramp[1])
    cv.put(m & (u * 0.7 + v > 0.45), ramp[2])
    cv.put(m & edge_bottom(m, 1), ramp[2])
    cv.put(m & (u * 0.7 + v > 0.95), ramp[3])
    cv.put(m & (u * 0.8 + v < -0.55), ramp[0])
    if shine:
        sx, sy = int(cx - rx * 0.45), int(cy - ry * 0.45)
        if 0 <= sy < h and 0 <= sx < w and m[sy, sx]:
            cv.k[sy, sx] = KID['n0']


def fin(cv):
    tidy(cv, passes=1)
    selout(cv)
    return cv


# ------------------------------------------------------------------ frutas
def manzana():
    W, H = 12, 15
    cv = Canvas(W, H)
    m = ellipse(W, H, 6, 9, 5, 5) | ellipse(W, H, 4, 8.5, 3.4, 4.3) | ellipse(W, H, 8, 8.5, 3.4, 4.3)
    m &= ~ellipse(W, H, 6, 4.2, 1.2, 1.2)
    shade(cv, m, ['k0', 'k1', 'k2', 'k3'], 6, 9, 5, 5)
    cv.put(line_mask(W, H, [(6, 5), (6.6, 2)], 0.45), 'b2')
    lf = ellipse(W, H, 8.6, 2.6, 2, 1.1)
    cv.put(lf, 'l2'); cv.put(lf & edge_top(lf, 1), 'l1')
    return fin(cv)


def naranja():
    W, H = 13, 14
    cv = Canvas(W, H)
    m = ellipse(W, H, 6.5, 8, 5.5, 5.3)
    shade(cv, m, ['x1', 'x2', 'x3', 'x4'])
    cv.k[4, 6] = KID['l3']
    cv.put(line_mask(W, H, [(6.5, 3.6), (7, 1.5)], 0.45), 'b2')
    lf = ellipse(W, H, 9, 2.2, 2, 1)
    cv.put(lf, 'l2'); cv.put(lf & edge_top(lf, 1), 'l1')
    return fin(cv)


def pera():
    W, H = 16, 12
    cv = Canvas(W, H)
    m = ellipse(W, H, 10, 7, 4.5, 4) | ellipse(W, H, 6, 5.5, 3, 2.6)
    m |= line_mask(W, H, [(6, 5.5), (10, 7)], 2.6)
    shade(cv, m, ['l0', 'l1', 'l2', 'l3'], 9, 6.5, 6, 4)
    cv.put(line_mask(W, H, [(3.6, 4.6), (1.5, 3)], 0.45), 'b2')
    return fin(cv)


def platano():
    W, H = 19, 11
    cv = Canvas(W, H)
    pts = [(2, 3), (5, 6.5), (9.5, 7.8), (14, 6.6), (17, 3.4)]
    m = np.zeros((H, W), bool)
    for (a, b) in zip(pts[:-1], pts[1:]):
        m |= line_mask(W, H, [a, b], 2.1)
    m &= ~ellipse(W, H, 9.5, 1.5, 8, 4.5)
    shade(cv, m, ['y0', 'y1', 'y2', 'y3'], 9.5, 6.5, 8, 2.5, shine=False)
    cv.put(m & edge_top(m, 1), 'y0')
    for p in ((2, 3), (17, 3.4)):
        cv.put(ellipse(W, H, p[0], p[1], 1, 1) & m, 'y4')
    return fin(cv)


def palta():
    W, H = 12, 12
    cv = Canvas(W, H)
    m = ellipse(W, H, 6, 6.5, 4.6, 5) | ellipse(W, H, 6, 4, 3.2, 3.2)
    cv.put(m, 'h3')
    inner = ndi.binary_erosion(m, iterations=1)
    cv.put(inner, 'l0'); cv.put(inner & ~ellipse(W, H, 5.5, 5.5, 3.8, 4.2), 'l1')
    pit = ellipse(W, H, 6, 7.4, 2.1, 2.1)
    cv.put(pit, 'b2'); cv.put(pit & edge_top(pit, 1), 'b1'); cv.put(pit & edge_bottom(pit, 1), 'b3')
    return fin(cv)


def sandia_tajada():
    W, H = 13, 10
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    m = ellipse(W, H, 6.5, 2, 6.2, 7) & (ys > 2)
    cv.put(m, 'k0')
    cv.put(m & ~ellipse(W, H, 6.5, 2, 5, 5.7), 'n0')
    cv.put(m & ~ellipse(W, H, 6.5, 2, 5.6, 6.4), 'l2')
    cv.put(m & edge_bottom(m, 1), 'l3')
    cv.put(m & (xs > 9) & ~ellipse(W, H, 6.5, 2, 5, 5.7), 'l3')
    for (x, y) in ((4, 4), (7, 4), (9, 3), (6, 6)):
        cv.k[y, x] = KID['m5']
    return fin(cv)


def uvas():
    W, H = 13, 14
    cv = Canvas(W, H)
    for (x, y) in ((4, 4), (7, 3.6), (10, 4.4), (5.5, 6.6), (8.6, 6.6), (4, 9), (7, 9.2), (10, 8.6), (5.6, 11.4), (8.4, 11.4)):
        b = ellipse(W, H, x, y, 1.9, 1.8)
        cv.put(b, 'l1'); cv.put(b & edge_bottom(b, 1), 'l2'); cv.put(b & edge_side(b, 'der', 1), 'l2')
        cv.k[int(y - 0.6), int(x - 0.6)] = KID['l0']
        cv.put(b & edge_bottom(b, 1) & edge_side(b, 'izq', 1), 'l3')
    cv.put(line_mask(W, H, [(7, 2.5), (8.5, 0.6)], 0.5), 'b3')
    selout(cv)
    return cv


def arvejas():
    W, H = 14, 9
    cv = Canvas(W, H)
    pod = ellipse(W, H, 7, 4.5, 6.2, 2.8)
    cv.put(pod, 'l2'); cv.put(pod & edge_top(pod, 1), 'l1')
    for x in (3.5, 6, 8.5, 11):
        b = ellipse(W, H, x, 4, 1.4, 1.4)
        cv.put(b, 'l1'); cv.k[3, int(x - .5)] = KID['l0']
    return fin(cv)


def zanahoria():
    W, H = 22, 10
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    t = np.clip((xs - 1) / 15, 0, 1)
    m = (np.abs(ys - 5.5) <= 0.6 + 2.7 * t) & (xs >= 1) & (xs < 17)
    cv.put(m, 'x2'); cv.put(m & (ys < 5), 'x1'); cv.put(m & (ys > 6.6), 'x3')
    for x in (5, 9, 13):
        cv.put(m & (np.abs(xs - x) < 0.6) & (ys > 4.5), 'x3')
    for a in (-0.8, -0.2, 0.4):
        lf = line_mask(W, H, [(16.5, 5.5), (16.5 + np.cos(a) * 4.5, 5.5 + np.sin(a) * 4.5)], 1.1)
        cv.put(lf, 'l2'); cv.put(lf & edge_top(lf, 1), 'l1')
    return fin(cv)


# ------------------------------------------------------------------ panaderia y dulces
def pan():
    W, H = 21, 13
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    m = ellipse(W, H, 10.5, 6.5, 9.6, 5.2)
    shade(cv, m, ['w0', 'w1', 'w2', 'w3'], shine=False)
    for x in (6, 10, 14):
        cut = line_mask(W, H, [(x - 1.6, 7.5), (x + 1.6, 3.5)], 0.75) & m
        cv.put(cut, 'y0'); cv.put(cut & edge_side(cut, 'der', 1), 'w3')
    return fin(cv)


def pretzel():
    W, H = 16, 13
    cv = Canvas(W, H)
    m = np.zeros((H, W), bool)
    # lazo: dos aros arriba que se cruzan y bajan a los extremos
    for (x, y) in ((5, 5), (11, 5)):
        m |= ellipse(W, H, x, y, 4.2, 3.8) & ~ellipse(W, H, x, y, 2.2, 1.9)
    m |= line_mask(W, H, [(3, 10.5), (8, 6.5), (13, 10.5)], 1.1)
    cv.put(m, 'w2')
    cv.put(m & edge_top(m, 1), 'w1')
    cv.put(m & edge_bottom(m, 1), 'w3')
    for (x, y) in ((4, 1), (11, 1), (14, 5), (2, 6), (8, 7)):
        if m[y, x]:
            cv.k[y, x] = KID['n0']
    selout(cv)
    return cv


def pastel():
    W, H = 11, 13
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    top = (xs >= 1) & (xs < 10) & (ys >= 2) & (ys < 5)
    side = (xs >= 1) & (xs < 10) & (ys >= 5) & (ys < 12)
    cv.put(side, 'y0'); cv.put(side & (xs > 7), 'y1')
    cv.put(side & (np.abs(ys - 8) < 0.6), 'n1')
    cv.put(top, 'n0'); cv.put(top & edge_bottom(top, 1), 'n1')
    cv.put(ellipse(W, H, 7, 2.5, 1.5, 1.3), 'k1')
    cv.k[2, 6] = KID['k0']
    return fin(cv)


def caramelo_palo():
    W, H = 15, 9
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    m = line_mask(W, H, [(1.5, 7), (10, 3)], 1.2) | (ellipse(W, H, 11.5, 4, 2.8, 2.8) & ~ellipse(W, H, 11.5, 4, 1.4, 1.4) & (xs > 10.5))
    cv.put(m, 'n0')
    cv.put(m & ((np.floor((xs + ys * 0.8) / 2.2) % 2) == 0), 'k1')
    return fin(cv)


# ------------------------------------------------------------------ decoracion de picnic (no se comen)
def plato():
    W, H = 24, 16
    cv = Canvas(W, H)
    o = ellipse(W, H, 12, 8, 11, 6.5)
    i = ellipse(W, H, 12, 8, 7, 4)
    cv.put(o, 'n0'); cv.put(o & edge_bottom(o, 2), 'n2'); cv.put(o & ~ellipse(W, H, 11.5, 7.4, 10.5, 6), 'n1')
    cv.put(i, 'q0'); cv.put(i & edge_top(i, 1), 'n3'); cv.put(i & edge_bottom(i, 1), 'n1')
    cv.put(i & ellipse(W, H, 10, 6.8, 3, 1.4), 'n2')
    return fin(cv)


def sandia(cortada=False):
    W, H = 27, 27
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    m = ellipse(W, H, 13.5, 14, 12.4, 12)
    cv.put(m, 'l3')
    for k in range(-3, 4):
        st = m & (np.abs(xs - 13.5 - k * 3.6 - np.sin(ys * 0.35) * 0.8 * (1 if k % 2 else -1)) < 1.0)
        cv.put(st, 'l1')
    cv.put(m & ellipse(W, H, 9, 9, 5, 4) & ~edge_bottom(m, 1), 'l0')
    cv.put(m & ~ellipse(W, H, 12.5, 13, 12, 11.6), 'l4')
    cv.put(line_mask(W, H, [(13.5, 3), (14.5, 0.8)], 0.6), 'b3')
    if cortada:
        cut = ellipse(W, H, 6, 17, 4.5, 6)
        cv.put(cut & m, 'k0'); cv.put(cut & m & ~ellipse(W, H, 6.5, 17, 3.5, 5), 'n0')
        cv.put(cut & m & ~ellipse(W, H, 6.5, 17, 4, 5.6), 'l2')
        for (x, y) in ((5, 15), (7, 18), (5, 20)):
            cv.k[y, x] = KID['m5']
    return fin(cv)


def manta_cuadros(W=112, H=82, nx=4, ny=4):
    """manta de picnic (nx x ny cuadros rojos y blancos, con borde y arrugas)"""
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    nz = smooth_noise(W, H, 9, 3)
    edge = (xs >= 2 + 1.5 * nz) & (xs < W - 2 - 1.5 * nz) & (ys >= 2 + nz) & (ys < H - 3 - nz)
    cx = np.floor((xs - 3) / ((W - 4) / nx)); cy = np.floor((ys - 3) / ((H - 4) / ny))
    red = ((cx + cy) % 2 == 0)
    cv.put(edge & red, 'k1'); cv.put(edge & ~red, 'n1')
    # arrugas suaves (bloques medios en diagonal)
    fold = np.sin((xs * 0.6 + ys) * 0.22 + nz * 3) > 0.86
    cv.put(edge & red & fold, 'k2'); cv.put(edge & ~red & fold, 'n2')
    # textura de tela: puntitos claros cortos en filas
    tex = ((xs.astype(int) * 7 + ys.astype(int) * 13) % 23 == 0)
    cv.put(edge & red & tex, 'k0'); cv.put(edge & ~red & tex, 'n0')
    # costura del borde
    seam = edge & ~ndi.binary_erosion(edge, iterations=3) & ndi.binary_erosion(edge, iterations=2)
    cv.put(seam & (((xs + ys).astype(int) % 3) == 0), 'n3')
    cv.put(edge & edge_bottom(edge, 2) & red, 'k3'); cv.put(edge & edge_bottom(edge, 2) & ~red, 'n3')
    tidy(cv, passes=1)
    selout(cv)
    return cv


COMIDAS = {  # nombre: (funcion, se puede comer)
    'manzana': manzana, 'naranja': naranja, 'pera': pera, 'platano': platano, 'palta': palta,
    'sandia-tajada': sandia_tajada, 'uvas': uvas, 'arvejas': arvejas, 'zanahoria': zanahoria,
    'pan': pan, 'pretzel': pretzel, 'pastel': pastel, 'caramelo-palo': caramelo_palo,
}


def mordida(cv, n, seed=0):
    """quita n mordiscos (semicirculos) del lado derecho-arriba (el que va a la boca)"""
    c = Canvas(cv.w, cv.h); c.k = cv.k.copy()
    a = c.k > 0
    ys, xs = np.nonzero(a)
    for i in range(n):
        bx = xs.max() + 1 - i * 2.5
        by = ys.min() + (ys.max() - ys.min()) * (0.35 + 0.25 * i)
        r = max(2.0, (xs.max() - xs.min()) * 0.22)
        bite = ellipse(c.w, c.h, bx, by, r, r)
        c.k[bite] = 0
    # el borde mordido queda claro (pulpa) y luego contorno
    inside = c.k > 0
    ring = inside & ~ndi.binary_erosion(inside) & ~(cv.k > 0)[...]  # no-op guard
    selout_fix = Canvas(c.w, c.h); selout_fix.k = c.k
    return selout_fix


def migajas(key='w1'):
    """4 migajitas sueltas (el juego las deja caer y desaparecer)"""
    cv = Canvas(9, 4)
    for (x, y) in ((0, 1), (3, 0), (5, 2), (8, 1)):
        cv.k[y, x] = KID[key]
    return cv


if __name__ == '__main__':
    from PIL import Image
    ims = [f().img() for f in COMIDAS.values()] + [plato().img(), sandia().img(), sandia(True).img()]
    ims += [mordida(f(), 1).img() for f in COMIDAS.values()] + [mordida(f(), 2).img() for f in COMIDAS.values()]
    W = sum(i.width for i in ims[:16]) + 4 * 16
    bg = Image.new('RGBA', (W, 90), (205, 213, 233, 255))
    x = 0
    for im in ims[:16]:
        bg.alpha_composite(im, (x, 30 - im.height)); x += im.width + 4
    x = 0
    for im in ims[16:29]:
        bg.alpha_composite(im, (x, 55 - im.height)); x += im.width + 4
    x = 0
    for im in ims[29:]:
        bg.alpha_composite(im, (x, 80 - im.height)); x += im.width + 4
    zoom(bg, 5).save('/tmp/t_comida.png')
    zoom(manta_cuadros().img(), 3).save('/tmp/t_manta.png')
