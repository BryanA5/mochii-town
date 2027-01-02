"""Capuchas, capas y alas (enero 2027): python tools/accesorios/lote_espalda.py assets/sprites
Capuchas: delante del pelo, con el hueco de la cara; el juego esconde el pelo que sobra. Capas: N.png va detrás del cuerpo y
frente/N.png (hombros y broche) delante; en capuchas, atras/N.png es el forro. Alas: detrás del cuerpo, sin animación (el juego las mueve al caminar)."""
import sys
from base2 import *
R = sys.argv[1].rstrip('/') + '/ropa'
OP = {k: {} for k in ('capuchas', 'capas', 'alas')}
ORO, ORO2, ORO3 = '#ffd75e', '#e0a83a', '#8a5a1c'


def pon(sub, nombre, d, *color, frente=None):
    d.guarda(R, sub, nombre)
    if sub == 'capuchas': Dib().f(CARA, 'z', None, None).guarda(R, sub + '/atras', nombre)  # el forro, detrás de la cabeza
    if frente is not None: frente.guarda(R, sub + '/frente', nombre)
    OP[sub][nombre] = {'color': list(color)}


# ------------------------------------------------ capuchas
CARA = C((34.5, 23), (37, 18.6), (43, 17), (50, 18.2), (54.4, 22.6), (55, 28), (52.5, 33), (47, 36), (41, 36.2), (36.5, 33), (34, 28.5))
SIL = C((25.5, 24), (26.5, 14), (32, 7), (41, 4.4), (50, 7), (56, 14), (57.8, 24), (56, 32), (51, 38), (45, 41.5), (36, 41.5), (30, 38), (26.4, 32))


def capucha(antes=None, sil=SIL, forro='d'):
    d = Dib()
    if antes: antes(d)
    d.f(sil, 'b', 'c', rim=3)
    d.ln('c', (30, 13), (28, 22), (29, 31)).ln('c', (34, 39), (38, 40), (44, 40)).ln('d', (30, 36), (34, 38))
    borde = [[(41 + (x - 43.5) * 1.13 + 2.3, 26.5 + (y - 26.5) * 1.15) for x, y in CARA[0]]]
    d.f(borde, forro, None, 'a')
    d.f(CARA, 'z', None, 'a').borra([[(44.3 + (x - 44.3) * .93, 26.6 + (y - 26.6) * .93) for x, y in CARA[0]]])
    return d


pon('capuchas', '1-capucha', capucha(), '#7c8bb8')
PICO = C((25.5, 25), (26.5, 15), (31, 8), (37, 2), (40, -6), (38, -12), (44, -9), (48, -1), (52, 8), (56.4, 15), (57.8, 24), (56, 32), (51, 38), (45, 41.5), (36, 41.5), (30, 38), (26.4, 32))
d = capucha(sil=PICO, forro='D'); d.ln('c', (42, -6), (42, 0), (39, 6)).ln('d', (47, 2), (49, 8))
pon('capuchas', '2-capucha-puntiaguda', d, '#4f7a5a', '#e0b85c')


def gato(d):
    for s in (1, -1):
        g = P((28.5, 14), (27.5, -1), (39, 7)); q = P((30.5, 9), (30, 3.4), (35, 7))
        d.f(g if s > 0 else mirror(g, 41.6), 'b', 'c').f(q if s > 0 else mirror(q, 41.6), 'C', None, None)


pon('capuchas', '3-capucha-de-gato', capucha(gato), '#4a4657', '#ff9ec4')


def conejo(d):
    d.f(C((31, 10), (28, 0), (28, -12), (31.5, -18), (35.5, -12), (37, 0), (37.5, 9)), 'b', 'c').f(C((32.6, 4), (31, -4), (31.6, -13), (33.4, -8), (34.6, 3)), 'C', 'D', None, rim=1)
    d.f(C((45.5, 9), (47, 0), (49, -10), (54, -14), (61, -11), (62, -4), (58.5, -4), (55, -8), (53, -3), (52, 10)), 'b', 'c').f(C((49, 3), (50.5, -7), (54, -11.4), (52, -5), (50.6, 3)), 'C', 'D', None, rim=1)


pon('capuchas', '4-capucha-de-conejo', capucha(conejo), '#fff6f0', '#ffb3c4')


def oso(d):
    for c in (30.5, 52.7): d.f(E(c, 8, 6, 6), 'b', 'c').f(E(c + .2, 8.8, 3.2, 3.2), 'C', None, None)


pon('capuchas', '5-capucha-de-oso', capucha(oso), '#a5714b', '#f0c8a0')


def rana(d):
    for c in (31.5, 51.7): d.f(E(c, 6.5, 6.2, 6.2), 'b', 'c').f(E(c + .6, 6, 3.7, 3.7), '#ffffff', None, '#2f4a2a').f(E(c + 1.4, 6.2, 1.7, 2.1), '#2a2a38', None, None).px('#ffffff', (int(c + 1), 5))


d = capucha(rana); d.px('#ff9aa8', (29, 27), (30, 27), (28, 28), (29, 28), (30, 28), (31, 28), (29, 29), (30, 29))
pon('capuchas', '6-capucha-de-rana', d, '#7cc255')


def dino(d):
    for p in (((24, 24), (18, 19), (26, 16)), ((25, 16), (20, 8), (30, 9)), ((30, 10), (29, 0), (37, 5)), ((36, 7), (40, -4), (45, 5)), ((44, 6), (51, -1), (52, 9))): d.f(P(*p), 'B', 'D', 'A', rim=1)


d = capucha(dino)
for x, y in ((38, 17), (42, 16), (46, 16), (50, 17)): d.asc(x - 1, y, 'www\nwww\n.w.', {'w': '#ffffff'})
for x in (29, 30): d.px('d', (x, 21 + x - 29), (x, 25 + x - 29))
d.asc(32, 11, 'kk\nkk', {'k': '#2a2a38'}).asc(50, 11, 'kk\nkk', {'k': '#2a2a38'})
pon('capuchas', '7-capucha-de-dinosaurio', d, '#6cb86a', '#ffb347')


def tibu(d): d.f(C((36, 8), (37, -2), (34, -11), (42, -7), (47, 0), (49, 9)), 'b', 'c', rim=2)


d = capucha(tibu, forro='#c8505e')
for x, y in ((37, 19), (40, 17), (43, 16), (46, 16), (49, 17), (52, 19)): d.asc(x - 1, y, 'www\n.w.', {'w': '#ffffff'})
for x, y in ((39, 36), (42, 37), (45, 37), (48, 36)): d.asc(x - 1, y - 1, '.w.\nwww', {'w': '#ffffff'})
d.asc(30, 14, 'kk\nkk', {'k': '#2a2a38'}).asc(53, 14, 'kk\nkk', {'k': '#2a2a38'}).ln('e', (28, 26), (28, 31)).ln('e', (30, 27), (30, 32))
pon('capuchas', '8-capucha-de-tiburon', d, '#7a9ab8')

# ------------------------------------------------ capas (centro del cuerpo: 40.5; hombros 34-47, fila 38)
def pliegues(d, y0, y1, xs, tono='c'):
    for a, b in xs: d.ln(tono, (a, y0), ((a + b) / 2 + (b - a) * .12, (y0 + y1) / 2), (b, y1))


def cuello(d, tono='b', som='c', lin='a'):
    """Lo que cae sobre los hombros, hasta el broche."""
    d.f(C((32.5, 41), (34, 37.6), (38, 36.4), (40.5, 38.6), (43, 36.4), (47, 37.6), (49, 41), (45, 41.4), (40.5, 42.6), (36, 41.4)), tono, som, lin, rim=1)
    return d


broche = '.oo.\noyyo\noygo\n.oo.'
BR = {'o': ORO3, 'y': ORO, 'g': ORO2}
d = Dib().f(C((34, 37), (41, 36), (47.5, 37), (53, 48), (58, 60), (61, 70), (55, 71.6), (48, 70.4), (41, 71.6), (33, 70.4), (26, 71.6), (20.5, 70), (24, 60), (29, 48)), 'b', 'd', rim=2)
pliegues(d, 46, 70, ((33, 25), (30, 23), (49, 57), (47, 52), (36, 33), (43, 46)))
pon('capas', '1-capa-larga', d, '#4a5f9e', frente=cuello(Dib()).asc(39, 39, broche, BR))

d = Dib().f(C((34, 37), (41, 36), (47.5, 37), (53, 46), (59, 55), (63, 59), (56, 61), (48, 59.6), (41, 61), (33, 59.6), (25, 60.6), (18, 57), (24, 52), (29, 45)), 'b', 'd', rim=2)
pliegues(d, 44, 60, ((32, 23), (35, 31), (49, 58), (46, 51)))
pon('capas', '2-capa-corta', d, '#d8434c', frente=cuello(Dib()).asc(39, 39, broche, BR))

d = Dib().f(C((34, 37), (41, 36), (47.5, 37), (54, 48), (60, 60), (64, 71), (54, 72.4), (41, 73), (27, 72.4), (17.5, 71), (22, 60), (28, 48)), 'b', 'd', rim=2)
pliegues(d, 46, 66, ((33, 24), (49, 58), (36, 32), (45, 49)))
orla = d.m & ~d.mask(C((34, 35), (41, 34), (47.5, 35), (52, 48), (57, 59), (60, 67), (52, 68.4), (41, 69), (29, 68.4), (21.6, 67), (25, 59), (30, 48)))
d.f(orla, '#ffffff', '#dcd8e6', '#4a4454', rim=1)
for x, y in ((23, 69), (29, 70), (35, 70), (46, 70), (52, 70), (58, 69), (23, 62), (59, 62), (26, 55), (55, 55)):
    if d.t[y + PY, x + PX] in ('#ffffff', '#dcd8e6'): d.px('#3a3444', (x, y))
f = Dib().f(C((30, 42), (32, 37), (37, 35.4), (40.5, 38), (44, 35.4), (49, 37), (51.4, 42), (46, 45), (40.5, 46), (35, 45)), '#ffffff', '#dcd8e6', '#4a4454', rim=1)
for x, y in ((34, 39), (37, 42), (44, 42), (47, 39), (33, 42), (49, 42)): f.px('#3a3444', (x, y))
pon('capas', '3-capa-real', d, '#b8323f', frente=f.asc(39, 40, broche, BR))

d = Dib().f(C((36, 44), (29, 37), (27, 27), (32, 30), (40.5, 34), (49, 30), (54, 27), (52, 37), (45, 44)), 'B', 'D', 'a', rim=2)
e = Dib().f(C((34, 38), (41, 37), (47.5, 38), (54, 48), (59, 60), (63, 69), (58, 67), (54, 71.4), (49, 68), (45, 72), (41, 68.4), (36, 72), (32, 68), (27, 71.4), (23, 67), (18, 69), (22, 60), (27.5, 48)), 'b', 'c', rim=2)
e.f(C((36, 40), (45, 40), (50, 52), (54, 65), (49, 65), (45, 69), (41, 66), (36, 69), (32, 65), (27, 65), (31, 52)), 'B', 'D', None, rim=2)
pliegues(e, 48, 66, ((35, 30), (46, 51)), 'D')
pon('capas', '4-capa-de-vampiro', e.sobre(d), '#3a3444', '#c8323f', frente=cuello(Dib()).asc(39, 39, '.oo.\norro\norso\n.oo.', {'o': ORO2, 'r': '#ff6a78', 's': '#b8202e'}))

d = Dib().f(P((34, 37), (41, 36), (47.5, 37), (52, 47), (56, 58), (60, 66), (55, 63), (54, 71), (50, 64), (47, 70), (44, 65), (41, 72), (37, 66), (34, 71), (31, 64), (28, 69), (26, 62), (21, 67), (25, 57), (29, 47)), 'b', 'd', rim=2)
pliegues(d, 46, 64, ((33, 27), (48, 53), (36, 34), (44, 46)))
for x, y in ((28, 57), (53, 56)): d.borra(E(x, y, 1.3, 1.9))
pon('capas', '5-capa-rota', d, '#6a6478', frente=cuello(Dib()).asc(39, 39, '.aa.\nabca\nacda\n.aa.'))

d = Dib().f(C((34, 37), (41, 36), (47.5, 37), (53, 48), (58, 60), (61, 70), (55, 71.6), (48, 70.4), (41, 71.6), (33, 70.4), (26, 71.6), (20.5, 70), (24, 60), (29, 48)), 'b', 'd', rim=2)
pliegues(d, 46, 70, ((32, 24), (49, 57)))
for x, y in ((27, 58), (54, 62), (31, 67), (50, 52), (48, 67)): d.px('B', (x, y), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
for x, y in ((25, 65), (30, 52), (57, 67), (52, 57), (36, 62), (45, 60), (28, 47), (53, 48)):
    if d.t[y + PY, x + PX] not in ('', 'a'): d.px('B', (x, y))
pon('capas', '6-capa-estrellada', d, '#3c3a78', '#ffe27a', frente=cuello(Dib()).asc(38, 38, '..o..\n.oyo.\noyyyo\n.oyo.\n..o..', BR))

# ------------------------------------------------ alas (la derecha, y su espejo en 40.5; nacen en 45,44)
def pluma(x, y, ang, largo, ancho):
    r = math.radians(ang); ux, uy = math.cos(r), math.sin(r)
    at = lambda a, b: (x + ux * a - uy * b, y + uy * a + ux * b)
    return C(at(0, 0), at(largo * .35, -ancho), at(largo * .8, -ancho * .95), at(largo, 0), at(largo * .8, ancho * .85), at(largo * .35, ancho))


def plumas(k, filas=((8, 27), (6, 17))):
    """Plumas que cuelgan del borde de arriba del ala: las largas atrás, las cortas encima."""
    d = Dib(); borde = [(44, 46), (49, 37), (56, 29), (64, 24), (71, 23), (75, 26)]
    at = lambda q: (44 + (q[0] - 44) * k, 46 + (q[1] - 46) * k)
    def en(t):
        t *= len(borde) - 1; n = min(int(t), len(borde) - 2); t -= n
        return at((borde[n][0] * (1 - t) + borde[n + 1][0] * t, borde[n][1] * (1 - t) + borde[n + 1][1] * t))
    for n, largo in filas:
        for i in range(n):
            t = i / (n - 1); x, y = en(.12 + .88 * t)
            d.f(pluma(x - 1.5 * k, y, 84 - 58 * t ** 1.5, largo * k * (.62 + .38 * math.sin(.35 + 2 * t)), (3.9 if largo > 20 else 3.7) * k), 'b', 'c', 'd', rim=1)
    o = [at(q) for q in borde]
    d.f(C((o[0][0] - 1, o[0][1] + 2 * k), *[(x - 1.5 * k, y - 2.2 * k) for x, y in o[1:5]], (o[5][0] + 1.6 * k, o[5][1]), *[(x + 2.2 * k, y + 4.4 * k) for x, y in o[4:0:-1]], (o[0][0] + 3 * k, o[0][1] + 2 * k)), 'b', 'c', 'd', rim=1)
    return d.contorno()


pon('alas', '1-alas-de-angel', plumas(.88).espejo(41), '#ffffff')
pon('alas', '2-alitas', plumas(.62, ((5, 26), (4, 16))).espejo(41), '#ffe3ee')

d = Dib()  # murciélago
d.f(C((44, 46), (50, 36), (57, 26), (66, 20), (76, 22), (83, 31), (86, 42), (80, 39.5), (76, 46), (71, 43), (66, 51), (61, 47), (55, 54), (51, 50)), 'B', 'D', 'a', rim=2)
for p in (((66, 21), (70, 33), (75, 44)), ((64, 22), (64, 36), (65, 49)), ((61, 25), (57, 40), (55, 52))): d.ln('a', *p)
d.f(P((43, 47), (49, 35), (56, 25), (65, 18), (66, 13), (69, 18), (77, 21), (84, 30), (87, 43), (82, 32), (75, 24), (66, 22), (58, 28), (51, 38), (46, 48)), 'b', 'c', rim=1)
pon('alas', '3-alas-de-murcielago', d.espejo(41), '#4a3a5a', '#8a4a9a')

d = Dib()  # hada: dos pétalos largos con venas
d.f(C((44, 46), (52, 44), (61, 48), (66, 56), (64, 63), (57, 62), (50, 55)), 'B', 'C', 'A', rim=2).ln('D', (46, 46), (54, 52), (61, 59)).ln('D', (54, 52), (62, 53))
d.f(C((44, 45), (48, 34), (57, 22), (69, 15), (77, 18), (76, 28), (68, 38), (56, 44)), 'b', 'c', rim=2).ln('d', (46, 43), (56, 32), (70, 20)).ln('d', (56, 32), (72, 27)).ln('d', (52, 37), (64, 37)).ln('d', (60, 28), (62, 21))
pon('alas', '4-alas-de-hada', d.espejo(41), '#bdf0e6', '#e3d2ff')

d = Dib()  # mariposa: dos colores y motas
d.f(C((44, 47), (54, 46), (64, 49), (69, 57), (66, 66), (60, 65), (57, 71), (51, 64), (46, 55)), 'b', 'c', rim=2).f(C((49, 51), (57, 50), (63, 55), (61, 61), (55, 61), (50, 57)), 'B', 'C', None)
d.f(C((44, 46), (48, 34), (58, 22), (71, 17), (80, 21), (81, 32), (75, 42), (62, 47)), 'b', 'c', rim=2).f(C((48, 43), (52, 34), (60, 26), (69, 23), (74, 27), (73, 35), (66, 42), (56, 44)), 'B', 'C', None, rim=2)
d.ln('b', (47, 44), (60, 34), (73, 25)).ln('b', (52, 42), (64, 38), (75, 34)).ln('b', (54, 36), (60, 25)).ln('b', (49, 53), (60, 60))
for x, y in ((76, 22), (79, 25), (79, 30), (77, 35), (73, 20), (65, 52), (66, 57), (64, 62)): d.px('#ffffff', (x, y))
pon('alas', '5-alas-de-mariposa', d.espejo(41), '#3a3450', '#ff9a4a')

d = Dib(.9)  # dragón: más altas, con garras
d.f(C((44, 48), (49, 35), (54, 20), (62, 6), (70, 11), (80, 19), (88, 31), (91, 44), (84, 41), (79, 48), (73, 44), (68, 53), (62, 48), (56, 57), (51, 53)), 'B', 'D', 'a', rim=3)
for p in (((62, 9), (74, 25), (84, 40)), ((61, 10), (69, 30), (73, 43)), ((60, 12), (62, 32), (62, 47)), ((58, 16), (54, 38), (54, 55))): d.ln('a', *p).ln('b', *[(x + 1.1, y) for x, y in p])
d.f(P((42.6, 49), (47, 35), (52, 20), (59, 5), (58, -3), (63, 2), (69, 8), (80, 17), (89, 30), (92, 46), (86, 33), (78, 22), (69, 13), (63, 9), (57, 21), (51, 37), (47, 50)), 'b', 'c', rim=1).ln('d', (46, 45), (51, 30), (57, 14))
pon('alas', '6-alas-de-dragon', d.espejo(41), '#4f7a5a', '#a8c86a')

for k, v in OP.items(): opciones(R, k, v)
