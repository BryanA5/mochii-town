"""Accesorios de cabeza, cuernos y orejas, cara, lentes y cuello (enero 2027): python tools/accesorios/lote_cabeza.py assets/sprites
Si retocas uno a mano, no vuelvas a correr esto."""
import sys
from base2 import *
R = sys.argv[1].rstrip('/') + '/ropa'
OP = {k: {} for k in ('cabeza', 'cuernos', 'cara', 'lentes', 'cuello')}
ORO, ORO2, ORO3 = '#ffd75e', '#e0a83a', '#8a5a1c'


def pon(sub, nombre, d, *color, suelto=False):
    d.guarda(R, sub, nombre)
    OP[sub][nombre] = {**({'color': list(color)} if color else {}), **({'suelto': True} if suelto else {})}


# ------------------------------------------------ cabeza
d = Dib()  # bruja: punta doblada, cinta con hebilla
d.f(C((20, 13), (30, 9), (41, 8), (53, 9), (62, 13), (54, 18), (41, 19.5), (28, 18)), 'b', 'd', rim=2)
d.f(C((29, 12), (33, 2), (38, -8), (45, -14), (53, -12), (55, -8), (49, -8), (47, -4), (50, 4), (53, 12), (41, 15)), 'b', 'c', rim=3)
d.f(P((29, 8.5), (52.3, 8.5), (53.3, 13), (41, 15.3), (28.4, 13)), 'B', 'D', 'A', rim=2)
d.ln('d', (46, -7), (43, -2), (44, 3)).ln('d', (37, 2), (35, 7))
d.asc(38, 8, 'yyyyyy\nyo..oy\nyo..oy\nyo..oy\nyyyyyy'.replace('.', 'C'), {'y': ORO, 'o': ORO3, 'C': 'D'})
pon('cabeza', '7-sombrero-de-bruja', d.mueve(0, 5), '#5b4a7e', '#c46bd0')

d = Dib()  # copa
d.f(C((24, 13), (32, 11), (41, 10.5), (50, 11), (58, 13), (50, 17), (41, 18), (32, 17)), 'b', 'd')
d.f(C((31, 13), (30.5, 4), (29.5, -7), (35, -9), (41, -9.5), (47, -9), (52.5, -7), (51.5, 4), (51, 13), (41, 15)), 'b', 'c', rim=4)
d.f(P((30.6, 7), (51.6, 7), (51.2, 13), (41, 15), (30.9, 13)), 'B', 'D', 'A')
d.ln('c', (32, -5), (41, -3), (50, -5)).ln('b', (34, -2), (34, 5))
pon('cabeza', '8-sombrero-de-copa', d.mueve(0, 4), '#4a4657', '#c8434c')

d = Dib()  # paja
d.f(C((19, 14), (29, 10), (41, 9), (53, 10), (63, 14), (53, 19), (41, 20.5), (29, 19)), 'b', 'd')
for x in range(21, 62, 3): d.ln('c', (x, 14), (x + (2 if x < 41 else -2), 18))
d.ln('d', (23, 15), (32, 17), (41, 18), (50, 17), (59, 15))
d.f(C((29, 13), (30, 5), (35, 0), (41, -1), (47, 0), (52, 5), (53, 13), (41, 15.5)), 'b', 'c', rim=3)
for y in (3, 6): d.ln('c', (31, y + 1), (41, y + 2), (51, y + 1))
for x in (35, 41, 47): d.ln('d', (x, 1), (x, 7))
d.f(P((29.4, 8.4), (41, 10), (52.6, 8.4), (53, 12.8), (41, 15.3), (29, 12.8)), 'B', 'D', 'A')
pon('cabeza', '9-sombrero-de-paja', d.mueve(0, 4), '#f2cf7c', '#d8434c')

d = Dib()  # corona
d.f(P((29, 15), (27.5, 1), (33.5, 7), (36.5, -2), (41.3, 6), (46, -2), (49, 7), (55, 1), (53.5, 15), (41.3, 17.5)), 'b', 'd', rim=2)
d.ln('d', (29, 11), (41, 13), (53, 11)).ln('c', (31, 7), (31, 10)).ln('c', (36, 3), (36, 9)).ln('c', (46, 3), (46, 9))
for x, y, t in ((32, 13, 'B'), (40, 14, 'B'), (49, 13, 'B')): d.px(t, (x, y), (x + 1, y)).px('D', (x, y + 1), (x + 1, y + 1))
d.asc(26, -1, '.aa.\naBBa\naDBa\n.aa.').asc(35, -5, '.aa.\naBBa\naDBa\n.aa.').asc(44, -5, '.aa.\naBBa\naDBa\n.aa.').asc(53, -1, '.aa.\naBBa\naDBa\n.aa.')
pon('cabeza', '10-corona', d.mueve(0, 3), '#ffd75e', '#e0445a', suelto=True)

d = Dib()  # tiara
d.asc(31, 8, """
..........aa..........
.........aBBa.........
....aa...aDBa...aa....
...aBDa.abaaba.aBDa...
...abbaabb..bbaabba...
aaabbbbbbaBBabbbbbbaaa
abbccbbccaDBaccbbccbba
.aaaaaaaaaaaaaaaaaaaa.
""")
pon('cabeza', '11-tiara', d.mueve(0, 2), '#f4f2ff', '#7fc8ff', suelto=True)

flor = 'aaa.aaa\nabbabba\nabbyybb\n.aayyaa\nabbyybb\nabbabba\naaa.aaa'
FL = '.aaaa.\nabbbba\nabyyba\nabyyca\nabccca\n.aaaa.'
d = Dib()  # corona de flores
d.f(C((28, 15), (34, 11), (41, 10), (49, 11), (54.5, 15), (49, 15.5), (41, 14.5), (34, 15.5)), '#6fae5c', '#4c8545', '#2f5a33', rim=1)
for x, y, u in ((27, 12, 0), (33, 9, 1), (39, 8, 0), (45, 9, 1), (50, 12, 0)):
    d.asc(x, y, FL.upper() if u else FL, {'y': ORO, 'Y': ORO})
for x, y in ((32, 14), (38, 13), (45, 14), (49, 11)): d.px('#8fcf74', (x, y))
pon('cabeza', '12-corona-de-flores', d.mueve(0, 3), '#ff9ec4', '#ffffff', suelto=True)

d = Dib()  # moño grande (a un lado)
d.asc(40, 3, """
.aaaa.......aaaa.
abbbbaa...aabbbca
abbbbbca.abbbbbca
abbbbccaaacbbbcca
abcbcccabbabccdca
abbccddabcacddcca
abbbcccaacacccbca
.abbbcaabaabacca.
..aaaaabbaaba.a..
.....abbcaabca...
....abbca.abca...
....abca...abba..
.....aa.....aa...
""")
pon('cabeza', '13-lazo-grande', d, '#ff7fa8', suelto=True)

d = Dib()  # vaquero
d.f(C((18, 9), (22, 7), (29, 13), (41, 14.5), (53, 13), (60, 7), (64, 9), (58, 16), (49, 19), (41, 19.5), (33, 19), (24, 16)), 'b', 'd')
d.f(C((29, 14), (30, 3), (34, -4), (38, -4), (41, -1.5), (44, -4), (48, -4), (52, 3), (53, 14), (41, 16)), 'b', 'c', rim=3)
d.ln('d', (41, 0), (40, 4), (41, 7)).ln('c', (34, 0), (33, 6)).ln('d', (48, 0), (49, 6))
d.f(P((29, 9.4), (41, 11), (53, 9.4), (53, 13.3), (41, 15.6), (29, 13.3)), 'B', 'D', 'A')
d.asc(44, 10, 'yy\nyo\nyy', {'y': ORO, 'o': ORO3})
pon('cabeza', '14-sombrero-vaquero', d.mueve(0, 4), '#a8714a', '#5a3626')

d = Dib()  # pirata
d.f(C((21, 14), (23, 5), (30, -2), (41, -6), (52, -2), (60, 5), (62, 14), (52, 13.5), (41, 15.5), (30, 13.5)), 'b', 'd', rim=3)
d.ln('C', (24, 11), (31, 9.4), (41, 11), (52, 9.4), (59, 11)).ln('C', (24, 12), (31, 10.4), (41, 12), (52, 10.4), (59, 12))
d.asc(37, -2, """
..wwwww..
.wwwwwww.
.woowoow.
.woowoow.
.wwwowwv.
..wwwwv..
..wowov..
""", {'w': '#ffffff', 'o': '#3a3444', 'v': '#d5d3df'})
pon('cabeza', '15-sombrero-pirata', d.mueve(0, 6), '#4a4458', '#e8b84a')

d = Dib()  # cumpleaños
d.f(P((31, 13), (41, -11), (51.4, 13), (41, 16)), 'b', 'c', rim=3)
for k in range(3): d.ln('B', (33.5 - .5 * k + k * 3.2, 9 - k * 7), (40, 12 - k * 7.4), (49.5 - k * 3, 8 - k * 7)); d.ln('D', (33.2 + k * 2.8, 10 - k * 7), (40, 13 - k * 7.4), (50 - k * 3, 9 - k * 7))
d.f(E(41, -11, 3.6, 3.4), 'B', 'D', 'A', rim=1)
pon('cabeza', '16-gorro-de-cumpleanos', d.mueve(0, 2), '#6fc3f2', '#ffd75e')

d = Dib()  # aureola
d.f(E(41, 0, 13, 5.2), 'a', None, None).f(E(41, 0, 12, 4.2), 'b', 'c', None, rim=1).f(E(41, 0, 9, 2.5), 'a', None, None).borra(E(41, 0, 8, 1.5))
pon('cabeza', '17-aureola', d, '#ffe27a', suelto=True)

# ------------------------------------------------ cuernos y orejas
d = Dib().f(E(31.5, 10, 5.4, 5.4), 'b', 'c').f(E(32, 11, 2.8, 2.8), 'D', None, None)  # oso
d.espejo(41.5)
pon('cuernos', '7-orejas-oso', d, '#9a6a48', '#f2b8a8')
d = Dib().f(E(28.5, 8, 7.6, 7.8), 'b', 'c').f(E(29.3, 9, 4.7, 4.9), 'C', 'D', None, rim=1).espejo(41.5)  # ratón
pon('cuernos', '8-orejas-raton', d, '#a9a4b4', '#ffb3c4')
d = Dib().f(C((34, 9), (28, 10), (24, 16), (23, 24), (26, 28), (30, 25), (32, 18), (36, 13)), 'b', 'd', rim=2).ln('c', (29, 13), (27, 20), (27, 25)).espejo(41.5)  # perro caídas
pon('cuernos', '9-orejas-perro-caidas', d, '#a5714b')
d = Dib()  # carnero: espiral
d.f(C((36, 11), (30, 6), (23, 8), (20, 15), (23, 22), (29, 22), (31, 18), (28, 15), (26, 17), (25, 15), (27, 12), (31, 13), (33, 16)), 'b', 'c', rim=2)
for a, c in (((31, 7), (30, 11)), ((26, 7), (27, 11)), ((22, 11), (25, 13)), ((21, 17), (24, 16)), ((24, 21), (26, 18))): d.ln('d', a, c)
d.espejo(41.5)
pon('cuernos', '10-cuernos-de-carnero', d, '#d9c3a0')
d = Dib()  # reno
for p in (((34.6, 11), (33, 3), (29, -4), (30.6, -6), (33.5, -2), (35.4, 2), (37.4, 11)), ((32.5, 2.6), (26, 1), (24, -4), (26, -4.6), (28, -1.6), (33.5, -.6)), ((31, -2), (31, -8), (33, -8.6), (33.6, -2))): d.f(P(*p), 'b', None)
u = d.t != ''; d.f(u, 'b', 'd', rim=1).espejo(41.5)
pon('cuernos', '11-cuernos-de-reno', d, '#a87850')
d = Dib()  # antenas
d.ln('a', (36, 11), (35, 4), (31, -1), dentro=False).ln('a', (37, 11), (36, 4), (32, -2), dentro=False).f(E(30.3, -3, 3, 3), 'B', 'D', 'A', rim=1).espejo(41.5)
d.t[d.t == 'a'] = 'b'
pon('cuernos', '12-antenas', d, '#4a4657', '#ffd75e')
d = Dib().f(P((37.4, 13), (42.6, -10), (47, 12.5), (42.4, 14.4)), 'b', 'c', rim=2)  # unicornio
for y in (8, 4, 0, -4): d.ln('B', (39 + (8 - y) * .2, y + 1), (46 - (8 - y) * .17, y - 2)); d.ln('D', (39 + (8 - y) * .2, y + 2), (46 - (8 - y) * .17, y - 1))
pon('cuernos', '13-cuerno-de-unicornio', d, '#fff3d6', '#ffb8de')

# ------------------------------------------------ cara (ojos 36-42 y 47-52, filas 25-29; boca 41-44, 31-33)
d = Dib().asc(34, 30, '.bbb.\nbbbbb\n.bbb.').asc(47, 30, '.bbb.\nbbbb.\n.bb..')
pon('cara', '5-rubor', d, '#ffa3ad')
d = Dib().px('b', (35, 30), (37, 31), (39, 30), (36, 32), (47, 30), (49, 31), (51, 30), (43, 29))
pon('cara', '6-pecas', d, '#c98a72')
d = Dib().asc(29, 28, 'bb.....\n..bbbb.\n.......\n..bbbb.\nbb.....').asc(47, 28, '....bb\nbbbb..\n......\nbbbb..\n....bb').asc(42, 29, 'bbb\n.b.')
pon('cara', '7-bigotes-de-gato', d, '#4a3a42')
d = Dib()  # antifaz
d.f(C((30, 23), (36, 21), (44, 23.5), (50, 21), (56, 22.5), (55, 28), (50, 31.6), (44.5, 29), (38, 32), (32, 29)), 'b', 'c', rim=2)
d.borra(E(39, 27, 3.9, 2.8)).borra(E(49.8, 27, 3.2, 2.8))
for x, y in ((33, 24), (44, 25), (53, 24)): d.px('B', (x, y), (x + 1, y)).px('D', (x, y + 1), (x + 1, y + 1))
pon('cara', '8-antifaz', d, '#7a4fb0', '#ffd75e')
d = Dib().ln('b', (29, 19), (36, 23), dentro=False).ln('b', (43, 24), (53, 19), dentro=False).f(C((35, 23), (39.5, 22.3), (43.6, 23), (43.4, 28), (39.5, 31), (35.4, 28)), 'b', 'c', rim=1)
d.t[d.t == 'b'] = 'c'; d.px('b', (37, 25), (38, 25), (37, 26))
pon('cara', '9-parche', d, '#5a5260')
d = Dib().asc(37, 29, '..aaa.aaa..\n.abbbabbba.\nabbcaaacbba\naca.....aca\n.a.......a.')
pon('cara', '10-bigote', d, '#7a5238')
d = Dib()  # barba
d.f(C((31, 28), (34, 31), (38, 30.4), (43, 30), (48, 30.4), (52, 31), (54, 28), (53.6, 34), (49, 39), (43, 42), (37, 39), (32, 34)), 'b', 'c', rim=2)
d.ln('d', (37, 34), (38, 37)).ln('d', (43, 36), (43, 39)).ln('d', (48, 34), (47, 37)).borra(E(43, 32, 2.6, 1.3))
pon('cara', '11-barba', d, '#8a5f42')
st = '..b..\nbbbbb\n.bbb.\n.b.b.'
d = Dib().asc(33, 30, st).asc(48, 30, st)
pon('cara', '12-estrellitas', d, '#ffd75e')
d = Dib().ln('b', (40, 29), (48, 29), dentro=False).px('b', (42, 28), (42, 30), (44, 28), (44, 30), (46, 28), (46, 30))
pon('cara', '13-cicatriz', d, '#c4687a')
d = Dib().asc(41, 28, '.aaa.\nabbca\nabcca\n.aaa.').px('#ffffff', (42, 29))
pon('cara', '14-nariz-roja', d, '#f0434c')

# ------------------------------------------------ lentes (con cristal fijo)
V, V2 = '#ff9ec4', '#ffd0e0'
d = Dib().asc(34, 24, 'aa.aa...aa.aa\nabbaba.abbaba'.replace('b', 'v') + '\n', {'v': 'B'})
cor = '.aaa.aaa.\naBBBaBBBa\naBCCBBBBa\naBBBBBBDa\n.aBBBBDa.\n..aBBDa..\n...aDa...\n....a....'
d = Dib().asc(34, 23, cor).asc(45, 23, cor).ln('a', (30, 25), (34, 25), dentro=False).px('a', (43, 25), (44, 25), (45, 25))
pon('lentes', '11-lentes-de-corazon', d, '#e0405e', '#ff9ebc')
es = '....a....\n...aBa...\naaaaBaaaa\naBBCBBBBa\n.aBCBBDa.\n.aBBBBDa.\naBBBaBBDa\naBaa.aaDa\n.a.....a.'
d = Dib().asc(34, 22, es).asc(45, 22, es).ln('a', (30, 24), (34, 24), dentro=False).px('a', (43, 25), (44, 25), (45, 25))
pon('lentes', '12-lentes-de-estrella', d, '#d08a1c', '#ffe27a')
d = Dib().f(P((33.6, 23.4), (54, 23.4), (54, 30.4), (46, 30.4), (44.5, 28.5), (43, 30.4), (33.6, 30.4)), 'b', 'c', rim=1).ln('b', (30, 25), (34, 25), dentro=False)
d.f(P((35.5, 25), (42, 25), (42, 29), (35.5, 29)), '#f0506a', '#c8344e', None, rim=1).f(P((46.5, 25), (52.5, 25), (52.5, 29), (46.5, 29)), '#4cc3f0', '#2f95c8', None, rim=1)
pon('lentes', '13-lentes-3d', d, '#ffffff')

# ------------------------------------------------ cuello (cuello 38-43, filas 35-38)
d = Dib().f(P((33.5, 37), (47.5, 37), (48, 39), (43, 45), (40.5, 48.5), (38, 45), (33, 39)), 'b', 'c', rim=2)  # bandana
d.ln('c', (35, 39), (40, 41), (46, 39))
for x, y in ((37, 41), (40, 43), (43, 41), (40, 46), (35, 39), (45, 39)): d.px('B', (x, y))
pon('cuello', '7-bandana', d, '#d8434c', '#ffffff')
d = Dib()
for pts in (((32, 40), (34, 43), (37, 45), (40, 46), (43, 45), (46, 43), (48, 40)), ((34, 37), (36, 39), (39, 41), (42, 41), (45, 39), (47, 37))):
    for x, y in pts: d.asc(x - 1, y - 1, '.ee.\nebce\necde\n.ee.')
pon('cuello', '8-perlas', d, '#fff4ea')
d = Dib().ln('c', (35, 37), (40, 41), (46, 37), dentro=False).asc(37, 40, '.aa.aa.\naBBaBBa\naBCBBDa\n.aBBDa.\n..aDa..\n...a...')
pon('cuello', '9-collar-corazon', d, '#ffd75e', '#f0506a')
d = Dib().f(C((34.5, 36), (40.5, 38), (46.5, 36), (46.6, 38.6), (40.5, 41), (34.4, 38.6)), 'b', 'c', rim=1)
d.asc(38, 39, '.oooo.\noyyygo\noyyggo\nogoogo\noggggo\n.oooo.', {'o': '#7a4a18', 'y': '#ffe27a', 'g': '#e0a83a'})
pon('cuello', '10-cascabel', d, '#d8434c')
d = Dib()
fl = '.aa.\nabba\nabya\n.aa.'
for i, (x, y) in enumerate(((31, 36), (46, 36), (32, 40), (45, 40), (34, 43), (43, 43), (37, 45), (40, 46))): d.asc(x, y, fl.upper() if i % 4 in (2, 3) else fl, {'y': ORO, 'Y': ORO})
pon('cuello', '11-collar-de-flores', d, '#ff7fa8', '#ffb347')
d = Dib().f(C((30, 38), (33, 35.5), (40.5, 37), (48, 35.5), (51, 38), (50, 42), (45, 43.5), (40.5, 44), (36, 43.5), (31, 42)), 'b', 'c', rim=2)
for x in range(32, 50, 3): d.ln('d', (x, 37), (x + (40.5 - x) * -.06, 42))
for x in range(32, 51, 3): d.px('', (x, 43)) if d.t[43 + PY, x + PX] == 'a' else None
pon('cuello', '12-gorguera', d, '#ffffff')
d = Dib().ln('B', (35, 37), (40, 44), dentro=False).ln('D', (36, 37), (40, 43), dentro=False).ln('B', (46, 37), (41, 44), dentro=False).ln('D', (45, 37), (41, 43), dentro=False)
d.asc(37, 43, '..aaaa..\n.abbbba.\nabbccbca\nabcccbca\nabbbbcca\n.abccca.\n..aaaa..')
pon('cuello', '13-medalla', d, '#ffd75e', '#4a7fe0')

for k, v in OP.items(): opciones(R, k, v)
