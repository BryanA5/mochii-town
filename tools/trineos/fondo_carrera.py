"""Fondo lejano (parallax) y textura de la pista de la carrera. Uso: python fondo_carrera.py <carpeta>"""
import sys
import numpy as np
from PIL import Image
from paisaje import *
from pista import ANCHO, CARRIL


def fondo(w=960, h=420):
    L = Lienzo(w, h); cielo(L, 150, 3)
    for i, (x, y, ww) in enumerate(((120, 74, 150), (390, 52, 110), (640, 84, 190), (880, 60, 130))): nube(L, x, y, ww, 5 + i)
    for i, x in enumerate(range(40, w + 60, 118)): cerro(L, x, 96 + (i * 37) % 34, 190, 215, LEJOS, 20 + i)
    for i in range(5): nube(L, 60 + i * 220, 178 + (i % 2) * 7, 200, 40 + i, 30)
    for i, x in enumerate((90, 330, 520, 790, 960)): cerro(L, x, 128 + (i * 53) % 38, 270, 262, MEDIO, 60 + i)
    loma(L, [(0, 224), (150, 212), (320, 232), (520, 216), (700, 234), (860, 218), (w, 230)], '#dfe9f9', '#cbd8f1')
    bosque(L, 0, w, lambda x: 236 + 6 * np.sin(x / 60), 13, 2, 4, 6)
    loma(L, [(0, 252), (180, 264), (380, 248), (560, 266), (760, 250), (w, 262)], '#e6eefb', '#cfdcf3')
    L.ell(585, 283, 62, 7, '#8fc4e6'); L.ell(583, 282, 60, 6, '#bfe4f6'); L.rect(560, 281, 590, 282, '#e8f7fd')
    for i, (x, y) in enumerate(((330, 280), (346, 285), (365, 279), (382, 286), (398, 281))): casita(L, x, y, 11 + i % 3, ('#b0603e', '#a24a44', '#b98a4a')[i % 3])
    bosque(L, 0, 320, lambda x: 278 + 5 * np.sin(x / 40), 18, 1, 8, 9); bosque(L, 420, 520, lambda x: 282, 18, 1, 9, 9); bosque(L, 660, w, lambda x: 280 + 6 * np.sin(x / 50), 18, 1, 10, 9)
    loma(L, [(0, 304), (220, 296), (460, 312), (700, 300), (w, 310)], '#eef4fd', '#d6e1f5')
    bosque(L, 0, w, lambda x: 326 + 9 * np.sin(x / 70), 27, 0, 12, 13)
    loma(L, [(0, 340), (300, 334), (620, 346), (w, 338)], '#f4f8fe', '#dfe8f8')
    return L.im


def pista(T=256, arr=120, aba=300):
    """tira de T px que se repite cada (T, T/2). fila = (arr - v) + x/2"""
    h = T // 2 + arr + aba; rs = np.random.RandomState(4)
    ys, xs = np.mgrid[0:h, 0:T]
    v = arr - (ys - xs // 2)
    per = lambda n, a, ph: a * np.sin(2 * np.pi * n * xs / T + ph)
    A = np.zeros((h, T, 4), np.uint8)
    def put(m, c): A[m] = hx(c)
    # nieve de afuera (abajo) y bordo de arriba
    top = ANCHO + 22 + per(2, 2.5, 0) + per(5, 1.5, 1) + per(9, 1, 2)
    put(v <= top, '#dde6f6')
    b1 = ANCHO + 14 + per(3, 2, .5) + per(7, 1.2, 2)
    put((v <= top) & (v > b1), '#f6f9ff'); put((v <= b1) & (v > ANCHO + 4), '#c9d6ef'); put((v <= ANCHO + 8 + per(4, 1.4, 1)) & (v > ANCHO), '#b6c5e6')
    put((v <= top) & (v > top - 1.2), '#8c9bcb')
    # pista
    t = np.abs(v) <= ANCHO; put(t, '#eff4fd')
    for k in (-1, 0, 1):                                   # huella entre carriles
        put((v == k * CARRIL) & ((xs // 16) % 4 < 3), '#dbe5f6'); put((v == k * CARRIL - 1) & ((xs // 16 + 1) % 4 < 2), '#e4ecf9')
    for k in range(4):                                     # surcos de los trineos
        c = (k - 1.5) * CARRIL
        for d in (-8, 8):
            put((v == int(c + d + round(0))) & ((xs + k * 37) % 128 < 78), '#e2eaf8')
    # bordo de abajo: canto con luz y sombra hacia afuera
    e = -ANCHO - 6 + per(3, 1.6, 2) + per(8, 1, 0)
    put((v < -ANCHO) & (v >= e), '#ffffff'); put((v < e) & (v >= e - 6), '#c3d1ed'); put((v < e - 6) & (v >= e - 10 + per(6, 1, 1)), '#d0dcf2')
    # montones suaves y marquitas en la nieve de afuera y en la pista
    for _ in range(13):
        cx, cv, rx, ry = rs.randint(20, T - 20), rs.randint(-aba + 20, -ANCHO - 26), rs.randint(12, 34), rs.randint(3, 7)
        d = ((xs - cx) / rx) ** 2 + ((v - cv) / ry) ** 2
        ok = v < -ANCHO - 14
        put(ok & (d <= 1), '#e8eefa'); put(ok & (d <= 1) & (v < cv - ry * .3), '#cedaf1')
    for _ in range(34):
        cx, cv, n = rs.randint(0, T), rs.randint(-ANCHO + 4, ANCHO - 4), rs.randint(4, 12)
        put((v == cv) & ((xs - cx) % T < n), rs.choice(['#ffffff', '#e1e9f7']))
    for _ in range(40):
        cx, cv, n = rs.randint(0, T), rs.randint(-aba, -ANCHO - 14), rs.randint(3, 8)
        put((v == cv) & ((xs - cx) % T < n), rs.choice(['#eef3fc', '#ccd8ef']))
    return Image.fromarray(A)


if __name__ == '__main__':
    out = sys.argv[1]
    fondo().save(f'{out}/fondo.png'); pista().save(f'{out}/pista.png')
