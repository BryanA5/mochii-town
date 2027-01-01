"""Pasa los peinados de la comunidad (peinados/secciones_peinados_referencia/) a las secciones del editor.

python tools/peinados/comunidad.py            (desde la raíz del juego)

Cada dibujo está a escala 4 sobre el mismo modelo del juego. Se baja a tamaño real, se le quita el cuerpo y queda en los
3 amarillos del pelo: claro, sombra y contorno. No cambia ni la forma ni las líneas. Los colores propios del dibujo (azul,
rosa, morado...) no se pierden: van a mascara/<mismo nombre>.png, que el editor ofrece como patrón "Diseño original".
En el pelo de atrás, lo que queda pegado al cuerpo va en el tono de sombra, como en los demás peinados.
"""
import os, sys
import numpy as np
from PIL import Image

S = 'assets/sprites/'
REF = S + 'peinados/secciones_peinados_referencia/'
SEC = S + 'peinados/secciones/'
CLARO, SOMBRA, LINEA = (0xff, 0xd1, 0x17), (0xcc, 0xa7, 0x12), (0x6f, 0x59, 0x00)
h = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
PIEL = [h(c) for c in ('ffe6df', 'ecd2cf', '64435d', 'd8b8bb', 'ffffff', 'f0f0f0', '5e5468', 'bfbbc3')]
# colores de pelo de los dibujos -> tono
BASE = {h(c) for c in ('432618', '6c4934', '4a3119', '2d2c2d')}
NEGRO = {h(c) for c in ('000000', '291810', '1c1b1d')}
A, B, F, M = 'cabello atras', 'cabello base + oreja', 'flequillo', 'mechones_laterales'
at, ba, fl, me = SEC + 'atras/', SEC + 'base/', SEC + 'flequillo/', SEC + 'mechones/'
iz, de = S + 'coletas/izquierda/', S + 'coletas/derecha/'
LISTA = [
    (A, '1227113253', at + '1-corto-redondo'), (A, '1228175811', at + '2-ondas'), (A, '1228175817', at + '3-puntas-dos-mitades'),
    (A, '1228175823', at + '4-corto-puntas'), (A, '1228175828', at + '5-largo-recto'), (A, '1228175835', at + '6-corto-de-lado'),
    (A, '1231134928', at + '7-muy-largo-rizado'),
    (B, '1228172523', ba + '1-orejas-de-lobo'), (B, '1228181407', ba + '2-corto'), (B, '1228181631', ba + '3-mohicano'),
    (F, '1227113245', fl + '1-de-lado-con-mechon'), (F, '1228172538', fl + '2-largo-de-lado'), (F, '1228172552', fl + '3-recto-largo'),
    (F, '1228172558', fl + '4-dos-mechones-largos'), (F, '1228172607', fl + '5-barrido'), (F, '1228172612', fl + '6-bob'),
    (F, '1228172625', fl + '7-desordenado'), (F, '1228172709', fl + '8-abierto'), (F, '1228172715', fl + '9-ondulado'),
    (F, '1228172720', fl + '10-un-solo-lado'), (F, '1228172728', fl + '11-voluminoso'), (F, '1231135102', fl + '12-recto-con-mechones'),
    (F, '1231135206', fl + '13-mechas-largas'),
    (M, '1227113241', me + '1-corto-lacio'), (M, '1228180836', me + '2-corto-antena'), (M, '1228181352', me + '3-corto-puntas'),
    (M, '1228181358', me + '4-muy-largos'), (M, '1228181402', me + '5-largos'), (M, '1231135023', me + '6-puntas-hacia-afuera'),
    ('coletas', '1231134959', iz + '6-grande-suelta'), ('coletas', '1231135003', de + '6-grande-suelta'),
    ('coletas', '1231135131', iz + '7-mono-y-mechas'), ('coletas', '1231135140', de + '7-mono-y-mechas'),
]
cuerpo80 = np.array(Image.open(S + 'cuerpo/parado.png').convert('RGBA')).astype(int)
DX, DY = 24, 27  # el cuadro de 80x80 dentro de su lienzo (a tamaño real)
CUERPO = np.zeros((107, 127, 4), int)
CUERPO[DY:107, DX:DX + 80] = cuerpo80[:80]


def real(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(int)
    a[a[..., 3] < 128] = 0
    return a[2:2 + 107 * 4, 2:2 + 127 * 4].reshape(107, 4, 127, 4, 4)[:, 1, :, 1]


def es(a, colores):
    m = np.zeros(a.shape[:2], bool)
    for c in colores: m |= (a[..., :3] == c).all(-1)
    return m & (a[..., 3] > 0)


def vecinos(m, diag=False):
    p = np.pad(m, 1)
    v = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return v | p[:-2, :-2] | p[2:, 2:] | p[:-2, 2:] | p[2:, :-2] if diag else v


def convierte(carpeta, num, dst):
    a = real(f'{REF}{carpeta}/216_sin_titulo_2026{num}.png')
    hay = a[..., 3] > 0
    if es(a, [h('5e5468')]).any():  # dibujado sobre el modelo: fuera el cuerpo
        negro = es(a, NEGRO)
        duda = negro & (np.abs(a - CUERPO).sum(-1) < 10)  # pestañas, o el contorno del pelo justo encima de ellas
        hay &= ~es(a, PIEL) & ~duda
        relleno = hay & ~negro
        hay |= duda & vecinos(relleno)  # el relleno siempre va cerrado por su contorno
        p = np.pad(hay, 1)
        hay |= duda & p[:-2, 1:-1] & p[2:, 1:-1]
    base, linea = es(a, BASE), es(a, NEGRO)
    if not base[hay].any() or num in ('1228181407', '1228181631'):  # pelo negro: el gris oscuro es el relleno
        base, linea = es(a, [h('1c1b1d')]), es(a, [h('000000')])
    out, mask = np.zeros((128, 128, 4), np.uint8), np.zeros((128, 128, 4), np.uint8)
    for y, x in zip(*np.nonzero(hay)):
        c = tuple(a[y, x, :3]); Y = y + 28 - DY
        t = CLARO if base[y, x] else LINEA if linea[y, x] else None
        if t is None:  # un color propio del dibujo
            if c == h('ff00aa'): c = h('fb2f6a')  # un píxel suelto que se escapó del rosa
            mask[Y, x] = (*c, 255)
            t = LINEA if c == h('001fa6') else SOMBRA if c == h('b98d74') else CLARO
        out[Y, x] = (*t, 255)
    if carpeta == A:
        cerca = CUERPO[..., 3] > 0
        for _ in range(2): cerca = vecinos(cerca) | cerca
        cerca = np.pad(cerca, ((1, 20), (0, 1)))[:128, :128]
        out[cerca & (out[..., :3] == CLARO).all(-1)] = (*SOMBRA, 255)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    Image.fromarray(out).save(dst + '.png')
    if mask.any():
        d, n = os.path.split(dst); os.makedirs(d + '/mascara', exist_ok=True)
        Image.fromarray(mask).save(f'{d}/mascara/{n}.png')
    return int(hay.sum()), int((mask[..., 3] > 0).sum())


if __name__ == '__main__':
    for c, n, d in LISTA: print(d[len(S):], *convierte(c, n, d))
