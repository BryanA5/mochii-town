"""Colas de animal (grises: el juego las tiñe), completas: la raiz esta detras de la cadera de parado.png y el
dibujo sigue entero por detras del cuerpo. El punto mas bajo queda a pocos pixeles de la raiz, asi al sentarse
o acostarse la cola baja junto con la cadera sin chocar con el suelo ni despegarse.
python tools/accesorios/colas.py              escribe assets/sprites/ropa/colas/"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mechon import Lienzo, campo, tonos, PX, PY

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GRIS = {1: (50, 50, 50), 2: (128, 128, 128), 3: (160, 160, 160), 4: (190, 190, 190), 5: (218, 218, 218), 6: (255, 255, 255)}
R = (41, 51)                                        # raiz: detras de la cadera (cuadro de parado)


def tubo(L, pts, anchos, base=(5, 4, 3), cortes=(0.1, -0.45), pinta=None, borde=1):
    m, t, s, luz = campo(pts, anchos)
    n = tonos(luz, cortes, base)
    if pinta:
        n = pinta(n, t, s, luz)
    L.poner(m, n, borde)
    return m, t, s, luz


def punta_blanca(t0, diente=0.05, k=5.5):
    """la punta clara, con borde en zigzag"""
    def f(n, t, s, luz):
        z = t0 + diente * np.abs(((s * k / 2) % 2) - 1) * 2
        return np.where(t > z, np.where(luz > -0.25, 6, 5), n)
    return f


def pelaje(anchos, mechones, alto=0.2, t0=0.2, t1=0.92):
    """anchos con dientes de sierra suaves: el borde de una cola peluda"""
    u = np.linspace(0, 1, 121)
    w = np.interp(u, np.linspace(0, 1, len(anchos)), anchos)
    d = (u * mechones) % 1
    return list(np.where((u > t0) & (u < t1), w * (1 + alto * (d - 0.35)), w))


def ardilla():
    L = Lienzo()
    pts = [R, (33, 57), (25, 54), (22, 45), (24, 36), (20, 29), (12, 30), (10, 37), (15, 40)]
    tubo(L, pts, [3, 4, 5.4, 6.2, 6.6, 6.6, 6, 4.6, 3], base=(5, 4, 3), cortes=(0.0, -0.5))
    # espiral de la punta
    cx, cy = 16, 35
    dx, dy = PX - cx, PY - cy
    rr, th = np.hypot(dx, dy), np.arctan2(dy, dx)
    esp = (np.abs(((rr - th / (2 * np.pi) * 3.6) % 3.6) - 1.8) < 0.62) & (rr < 7.4)
    L.pintar(rr < 7.2, 6)
    L.pintar(esp, 4)
    L.pintar((np.abs(PX - 27.5) < 0.8) & (PY > 38) & (PY < 52), 3)
    L.contorno(); L.limpiar()
    return L


def zorro():
    L = Lienzo()
    pts = [R, (34, 55), (26, 56), (17, 53), (11, 46), (9, 37)]
    an = [2.4, 3.6, 5.2, 6, 4.8, 0.5]
    tubo(L, pts, pelaje(an, 6, 0.42, 0.3), pinta=punta_blanca(0.62))
    L.contorno(); L.limpiar()
    return L


def diablo():
    """espinas en el lomo y punta de flecha"""
    from mechon import curva
    L = Lienzo()
    pts = [R, (34, 56), (25, 57), (17, 53), (13, 45), (14, 37)]
    an = [4.2, 4, 3.4, 2.9, 2.4, 2.2]
    q, tg, t = curva(pts)
    for u in (0.24, 0.4, 0.56, 0.72):
        k = int(np.argmin(np.abs(t - u)))
        ww = np.interp(u, np.linspace(0, 1, 6), an)
        nx, ny = -tg[k, 1], tg[k, 0]
        if ny > 0:
            nx, ny = -nx, -ny                       # siempre por arriba (adentro de la curva)
        x, y = q[k, 0] + nx * (ww - 2), q[k, 1] + ny * (ww - 2)
        tubo(L, [(x, y), (x + nx * 3 + tg[k, 0], y + ny * 3 + tg[k, 1]), (x + nx * 6 + tg[k, 0] * 3, y + ny * 6 + tg[k, 1] * 3)], [2.6, 1.9, 0.3], base=(6, 5, 4))
    from mechon import poligono
    m = poligono([(14.5, 24), (22.5, 40), (15, 36.5), (7, 39)])
    tubo(L, pts, an, base=(6, 5, 4), cortes=(0.0, -0.45))
    L.poner(m, np.where(PX < 14.6, 6, 4))
    L.contorno(); L.limpiar()
    return L


def esponjada():
    """gato: gruesa, con rayas"""
    L = Lienzo()
    rayas = lambda n, t, s, luz: np.where(((t * 7.2 + s * 0.12) % 1 < 0.42) & (t > 0.18), np.maximum(n - 2, 2), n)
    tubo(L, [R, (34, 56), (26, 57), (18, 53), (14, 45), (15, 38)], [3, 4, 4.8, 5, 5, 4.4], base=(6, 5, 4), pinta=rayas)
    L.contorno(); L.limpiar()
    return L


def nueve():
    """nueve colas en abanico, las de atras primero"""
    L = Lienzo()
    orden = [(-62, 31), (-118, 33), (-80, 34), (-100, 35), (-137, 34), (-43, 28), (-156, 34), (-24, 27), (186, 33)]
    for ang, largo in orden:
        a = np.radians(ang)
        ux, uy = np.cos(a), np.sin(a)
        lado = -1 if ux < 0 else 1
        px, py = -uy * lado, ux * lado              # curva hacia abajo y afuera, punta hacia arriba
        p = [R, (R[0] + ux * largo * 0.4 + px * 2, R[1] + uy * largo * 0.4 + py * 2.6),
             (R[0] + ux * largo * 0.75 + px * 1.6, R[1] + uy * largo * 0.75 + py * 2),
             (R[0] + ux * largo - px * 3, R[1] + uy * largo - py * 3)]
        tubo(L, p, [1.8, 3.6, 5, 0.4], base=(6, 5, 4), cortes=(-0.15, -0.6),
             pinta=lambda n, t, s, luz: np.where(t > 0.66 + 0.07 * np.abs(((s * 2.6) % 2) - 1) * 2, np.where(luz > 0, 4, 3), n))
    L.contorno(); L.limpiar()
    return L


def dragon():
    """remolino: sube, se dobla sobre si misma y termina en rizo"""
    L = Lienzo()
    tubo(L, [(26, 54), (21, 58), (13, 57), (9, 51), (12, 46.5), (16, 49)], [4.2, 3.9, 3.2, 2.6, 2, 1.4], base=(6, 5, 3), cortes=(0.0, -0.5))
    tubo(L, [R, (37, 43), (29, 38), (21, 41), (20, 48), (25, 53), (24, 58)], [3, 4.4, 5, 5, 4.8, 4.4, 2.6], base=(6, 5, 3), cortes=(0.0, -0.5))
    L.contorno(); L.limpiar()
    return L


def gato():
    """fina, con manchas y punta en gancho"""
    L = Lienzo()
    manchas = lambda n, t, s, luz: np.where((t > 0.12) & (t < 0.84) & (np.sin(t * 62) + np.sin(t * 27 + s * 3.2) > 0.75), 3, np.where(t > 0.86, 6, n))
    tubo(L, [R, (34, 57), (25, 59), (16, 56), (11, 48), (11, 40), (16, 35), (21, 38)], [2.4, 2.6, 2.7, 2.7, 2.7, 2.7, 2.7, 2.6],
         base=(6, 5, 4), pinta=manchas)
    L.contorno(); L.limpiar()
    return L


def zorro_blanca():
    """zorro grande y esponjosa"""
    L = Lienzo()
    pts = [R, (34, 53), (25, 53), (15, 49), (8, 41), (6, 30)]
    an = [2.6, 4.6, 7, 7.8, 6.2, 0.5]
    tubo(L, pts, pelaje(an, 7, 0.42, 0.22), cortes=(0.05, -0.5), pinta=punta_blanca(0.55, 0.06, 6.5))
    L.contorno(); L.limpiar()
    return L


def pavo():
    """pavo real: abanico entero de plumas detras del cuerpo"""
    L = Lienzo()
    def pluma(ang, largo, w):
        a = np.radians(ang)
        ux, uy = np.cos(a), np.sin(a)
        e = (R[0] + ux * largo, R[1] + uy * largo)
        tubo(L, [R, (R[0] + ux * largo * 0.6, R[1] + uy * largo * 0.6), e], [1.2, w * 0.72, w], base=(5, 4, 4), cortes=(-0.3, -0.7))
        L.pintar(((PX - R[0]) * uy - (PY - R[1]) * ux) ** 2 < 0.36, 3)
        for r, niv in ((w * 0.78, 6), (w * 0.52, 3), (w * 0.24, 2)):
            c = (e[0] - ux * 0.2, e[1] - uy * 0.2)
            L.pintar((PX - c[0]) ** 2 + (PY - c[1]) ** 2 <= r * r, niv)
    for ang in np.linspace(-187, 7, 13):
        pluma(ang, 32, 4.2)
    for ang in np.linspace(-178, -2, 10):
        pluma(ang, 23, 3.6)
    L.contorno(); L.limpiar()
    return L


def sirena():
    L = Lienzo()
    pts = [R, (34, 57), (25, 58), (17, 53), (13, 45), (13, 39)]
    aleta = dict(base=(6, 5, 4), cortes=(0.0, -0.5))
    tubo(L, [(13, 40), (7, 36), (2, 31), (1, 25)], [1.4, 3.4, 3.4, 0.4], **aleta)
    tubo(L, [(13, 40), (18, 35), (22, 31), (24, 25)], [1.4, 3.4, 3.4, 0.4], **aleta)
    escamas = lambda n, t, s, luz: np.where((t < 0.72) & (((t * 26) % 2 < 1) & (np.abs(((s * 1.7 + np.floor(t * 13)) % 2) - 1) < 0.28)), 3, n)
    tubo(L, pts, [4.6, 5, 4.8, 3.8, 2.7, 2.1], cortes=(0.05, -0.45), base=(6, 5, 4), pinta=escamas)
    L.contorno(); L.limpiar()
    return L


def enroscada():
    """perro: enroscada en un solo rizo"""
    L = Lienzo()
    pts = [R, (34, 54), (26, 54), (19, 48), (20, 39), (28, 36), (33, 41), (30, 46), (26, 45)]
    tubo(L, pts, [2.6, 3.8, 5, 5.4, 5.2, 4.6, 3.6, 2.4, 1], base=(6, 5, 4), cortes=(0.05, -0.5))
    L.contorno(); L.limpiar()
    return L


def lagarto():
    L = Lienzo()
    tubo(L, [(41, 50), (34, 56), (25, 58), (15, 54), (10, 46), (12, 37), (17, 31), (14, 25)], [5, 5, 4.4, 3.5, 2.7, 2.1, 1.8, 1.3],
         base=(6, 5, 3), cortes=(0.1, -0.35), pinta=lambda n, t, s, luz: np.where(luz < -0.72, 2, n))
    L.contorno(); L.limpiar()
    return L


def nubecita():
    """chica y esponjosa, con el borde de abajo en ondas"""
    L = Lienzo()
    pts = [R, (34, 53), (27, 53), (21, 48), (20, 40), (24, 36)]
    an = [2.6, 3.8, 5, 5.4, 4.4, 1.6]
    tubo(L, pts, pelaje(an, 8, 0.5, 0.15), base=(6, 5, 4), cortes=(0.35, -0.45))
    L.contorno(); L.limpiar()
    return L


COLAS = [('1-ardilla', ardilla), ('2-zorro', zorro), ('3-diablo', diablo), ('4-gato-esponjada', esponjada), ('5-nueve-colas', nueve),
         ('6-dragon', dragon), ('7-gato', gato), ('8-zorro-blanca', zorro_blanca), ('9-pavo-real', pavo), ('10-sirena', sirena),
         ('11-perro-enroscada', enroscada), ('12-lagarto', lagarto), ('13-esponjosa-chica', nubecita)]

if __name__ == '__main__':
    out = os.path.join(ROOT, 'assets', 'sprites', 'ropa', 'colas')
    os.makedirs(out, exist_ok=True)
    for n, f in COLAS:
        L = f()
        ys = np.nonzero(L.n)[0]
        L.img(GRIS).save(os.path.join(out, n + '.png'))
        print(n, 'fila mas baja', ys.max() - 28)
