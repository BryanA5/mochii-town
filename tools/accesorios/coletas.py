"""Coletas (paleta de pelo de 6 tonos), completas: la raiz entra en la cabeza y el mechon sigue entero por
detras del cuerpo, asi no queda ningun hueco al caminar, sentarse o acostarse.
python tools/accesorios/coletas.py            escribe assets/sprites/coletas/{izquierda,derecha,atras}/"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mechon import Lienzo, campo, tonos, PX, PY

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PELO = {1: (0x44, 0x28, 0x25), 2: (0x58, 0x3e, 0x34), 3: (0x70, 0x53, 0x4a), 4: (0x85, 0x67, 0x5a),
        5: (0x98, 0x7a, 0x68), 6: (0xb3, 0x9a, 0x8d)}
EJE = 40.5 - 0.5                                    # centro de la cabeza (columnas 28 a 53)


def mechon(L, pts, anchos, hebras=(), base=(5, 4, 3), cortes=(-0.05, -0.6), borde=1, brillo=None):
    """hebras: lineas a lo largo (s, desde t, hasta t); brillo: (t0, t1) con el tono 6"""
    m, t, s, luz = campo(pts, anchos)
    n = tonos(luz, cortes, base)
    if brillo:
        n = np.where((t > brillo[0]) & (t < brillo[1]) & (luz > 0.15) & (luz < 0.62), 6, n)
    L.poner(m, n, borde)
    for h, t0, t1 in hebras:
        q = np.interp(t, np.linspace(0, 1, len(anchos)), anchos)
        L.pintar(m & (np.abs(s - h) * q < 0.5) & (t > t0) & (t < t1), base[-1] - 1)


def liga(L, x, y, r=2.2):
    """la liga del pelo: un aro oscuro"""
    m = ((PX - x) / r) ** 2 + ((PY - y) / (r * 0.9)) ** 2 <= 1
    L.poner(m, 2)


def mono(L, x, y):
    """mono (lazo) claro con su nudo y dos cintas"""
    for pts, w in (([(x, y + 1), (x - 2, y + 5), (x - 3, y + 9)], [1.4, 1.6, 1.2]), ([(x, y + 1), (x + 2, y + 5), (x + 1.5, y + 8)], [1.4, 1.5, 1.1])):
        m, *_ = campo(pts, w); L.poner(m, 5)
    for sx in (-1, 1):
        m, t, s, luz = campo([(x, y), (x + sx * 2.6, y - 1.0), (x + sx * 5.4, y - 2.6)], [0.9, 2.6, 4.0])
        L.poner(m, np.where(luz > -0.3, 6, 4))
    m = ((PX - x) / 1.9) ** 2 + ((PY - y) / 1.9) ** 2 <= 1
    L.poner(m, 5)


def espiral():
    """bucle en espiral: vueltas inclinadas que se achican, cada una montada sobre la de abajo"""
    L = Lienzo()
    vueltas = 7
    for i in range(vueltas - 1, -1, -1):
        u = i / (vueltas - 1)
        cx = 20.5 + (0.9 if i % 2 else -0.6) * (1 - u) + 1.0 * u
        cy = 16 + 39 * u ** 0.9
        rx, ry = 7.6 * (1 - u) ** 0.85 + 1.6, 5.6 * (1 - u) ** 0.5 + 2.4
        a = -0.62
        dx, dy = PX - cx, PY - cy
        X, Y = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        m = (X / rx) ** 2 + (Y / ry) ** 2 <= 1
        n = tonos(-(dx / rx * 0.5 + dy / ry * 0.8), (0.0, -0.5), (5, 4, 3))
        n = np.where((np.abs(Y / ry + 0.45) < 0.15) & (np.abs(X / rx + 0.1) < 0.45) & (i < 5), 6, n)
        L.poner(m, n, 1 if i in (0, vueltas - 1) else 2)
    mechon(L, [(33.5, 18), (29, 14.5), (24, 11.5), (19, 12)], [3.0, 3.4, 4, 3.4], hebras=((0.1, 0.3, 0.9),))
    liga(L, 30, 15.5, 2.8)
    L.contorno(); L.limpiar()
    return L


def puntas():
    """abanico de puntas que nace dentro de la cabeza"""
    L = Lienzo()
    R = (36, 20)
    dedos = [(-1, -7, 4.6), (178, 24, 3.6)]
    atras = [(256, 27, 3.8), (232, 30, 4.2), (207, 31, 4.2), (182, 28, 4.0), (158, 23, 3.4)]
    frente = [(268, 23, 3.6), (244, 31, 4.6), (219, 33, 4.8), (194, 31, 4.6), (170, 27, 4.0)]
    for capa, base in ((atras, (3, 2, 2)), (frente, (5, 4, 3))):
        for ang, largo, w in capa:
            a = np.radians(ang)
            ux, uy = np.cos(a), np.sin(a)
            b = 2.2                                   # leve curva hacia abajo en la punta
            p1 = (R[0] + ux * largo * 0.5, R[1] + uy * largo * 0.5 - b * 0.6)
            p2 = (R[0] + ux * largo, R[1] + uy * largo + b * 0.4)
            mechon(L, [R, p1, p2], [w * 0.9, w, w * 0.72, 0.4], hebras=((0.15, 0.25, 0.8),) if base[0] == 5 else (), base=base, borde=1 if base[0] == 5 else 1)
    L.contorno(); L.limpiar()
    return L


def ondulada():
    L = Lienzo()
    # mechon de atras, un poco mas corto, y el principal
    mechon(L, [(33, 18), (27, 12.5), (21, 14), (20, 24), (25, 34), (21, 44), (24, 53)], [4, 4.4, 4.4, 4.2, 4, 3, 0.5], base=(4, 3, 2))
    mechon(L, [(33.5, 18), (28, 12.5), (20, 11), (14, 18), (17, 28), (22, 37), (18, 47), (13, 55), (17, 63)],
           [4, 4.6, 5, 5, 5.2, 5, 4.4, 3, 0.5], hebras=((-0.35, 0.18, 0.9), (0.3, 0.3, 0.82)), brillo=(0.2, 0.34))
    mechon(L, [(27, 14), (17, 14), (11, 22), (12, 31), (9, 37)], [1.6, 1.9, 1.7, 1.4, 0.4], base=(5, 4, 3))
    mono(L, 26.5, 13.5)
    L.contorno(); L.limpiar()
    return L


def lisa():
    """coleta baja y larga: sale de la nuca"""
    L = Lienzo()
    mechon(L, [(33, 27), (29, 31), (25, 38), (25, 49), (26, 58), (22, 66), (15, 70)], [3.6, 4.4, 4.8, 5, 4.2, 2.8, 0.5],
           base=(4, 3, 2))
    mechon(L, [(33, 26), (28, 29), (22, 36), (20.5, 46), (22, 56), (18, 63), (12, 66)], [3.4, 4.2, 4.4, 4.4, 3.8, 2.4, 0.4],
           hebras=((-0.2, 0.25, 0.88), (0.42, 0.35, 0.8)), brillo=(0.3, 0.42))
    liga(L, 29.5, 29, 3)
    L.contorno(); L.limpiar()
    return L


def broche():
    """coleta corta y pareja, con broche"""
    L = Lienzo()
    for x1, y1, w, base in ((27, 37, 3.2, (4, 3, 2)), (15.5, 33, 3.0, (4, 3, 2)), (24.5, 40, 3.2, (5, 4, 3)), (17.5, 38, 3.2, (5, 4, 3)), (21, 42, 3.4, (5, 4, 3))):
        mechon(L, [(33, 18), (29, 14.5), ((x1 + 25) / 2 - 1.5, 21), (x1 - 0.5, 30), (x1 + (1 if x1 > 21 else -1), y1)], [3.4, 4, 4, w, 0.5],
               hebras=((0.1, 0.45, 0.85),) if base[0] == 5 else (), base=base, borde=1 if base[0] == 5 else 2)
    # broche: rectangulo inclinado con una piedrita clara
    dx, dy = PX - 28.5, PY - 15.5
    a = 0.6
    X, Y = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
    m = (np.abs(X) <= 2.2) & (np.abs(Y) <= 4)
    L.poner(m, 2)
    L.pintar((np.abs(X) <= 1.1) & (np.abs(Y) <= 1.6), 6)
    L.contorno(); L.limpiar()
    return L


def colita():
    """colita corta arriba, en la parte de atras"""
    L = Lienzo()
    R = (34, 18)
    for p1, p2, w, base in (((29, 11), (27, 2), 3.2, (4, 3, 2)), ((27, 15), (15, 17), 3.4, (4, 3, 2)), ((27, 12), (20, 4), 3.8, (5, 4, 3)), ((26, 13), (12.5, 10), 4.0, (5, 4, 3))):
        mechon(L, [R, p1, p2], [3.4, w, w * 0.75, 0.4], hebras=((0.1, 0.45, 0.8),) if base[0] == 5 else (), base=base)
    liga(L, 31, 15.5, 3)
    L.contorno(); L.limpiar()
    return L


def cola_ondulada():
    """cola de caballo larga: baja por la izquierda, cruza entera por detras del cuerpo y asoma a la derecha"""
    L = Lienzo()
    mechon(L, [(36, 16), (30, 8.5), (22, 13), (20, 27), (25, 41), (37, 52), (51, 55), (58, 62), (55, 69)],
           [4, 5.2, 6, 6.6, 6.6, 6.4, 5.4, 3.6, 0.5], base=(4, 3, 2), hebras=((0.3, 0.3, 0.9),))
    mechon(L, [(36.5, 16.5), (30, 7), (19, 9), (14, 22), (17, 37), (26, 49), (22, 58)],
           [4, 5.2, 6, 6.6, 6.2, 4.2, 0.5], hebras=((-0.35, 0.2, 0.9), (0.28, 0.28, 0.82)), brillo=(0.24, 0.38))
    mechon(L, [(29, 10), (19, 12), (11, 20), (10, 30), (6, 36)], [2, 2.6, 2.2, 1.8, 0.4])
    liga(L, 32, 11.5, 3.4)
    L.contorno(); L.limpiar()
    return L


def cola_muy_larga():
    L = Lienzo()
    mechon(L, [(39, 16), (34, 6), (25, 8), (22, 24), (27, 42), (29, 58), (22, 70)], [4.4, 5.6, 6.6, 7.6, 7.8, 6.2, 0.6],
           base=(3, 2, 2), hebras=((0.1, 0.4, 0.9),))
    mechon(L, [(39.5, 16.5), (34, 3), (21, 3), (13, 18), (15, 36), (20, 52), (17, 64), (8, 71)],
           [4.4, 5.8, 6.8, 7.4, 7.4, 6.2, 4, 0.5], hebras=((-0.4, 0.2, 0.88), (0.05, 0.3, 0.92), (0.48, 0.36, 0.8)), brillo=(0.26, 0.4))
    liga(L, 37.5, 9.5, 3.8)
    L.contorno(); L.limpiar()
    return L


LADOS = [('1-espiral', espiral), ('2-puntas', puntas), ('3-ondulada-mono', ondulada), ('4-larga-lisa', lisa), ('5-corta-broche', broche)]
ATRAS = [('1-colita-corta', colita), ('2-cola-ondulada', cola_ondulada), ('3-cola-muy-larga', cola_muy_larga)]

if __name__ == '__main__':
    out = os.path.join(ROOT, 'assets', 'sprites', 'coletas')
    for d in ('izquierda', 'derecha', 'atras'):
        os.makedirs(os.path.join(out, d), exist_ok=True)
    for n, f in LADOS:
        L = f()
        L.img(PELO).save(os.path.join(out, 'izquierda', n + '.png'))
        L.espejo(EJE).img(PELO).save(os.path.join(out, 'derecha', n + '.png'))
    for n, f in ATRAS:
        f().img(PELO).save(os.path.join(out, 'atras', n + '.png'))
    print('coletas listas en', out)
