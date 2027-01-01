"""Los percheros con uniforme: python tools/mapa/percheros.py   (desde la raíz)
Dibuja assets/mapa/objetos/perchero-{chef,mesero,profesor,escolar}.png y escribe objetos/percheros.tsj. Cada uno lleva la
propiedad uso = perchero-<atuendo>: al tocarlo ofrece ese uniforme (shared/src/atuendos.ts). Los pone en los mapas
tools/mapa/poner_percheros.mjs."""
import json
from PIL import Image
D = 'assets/mapa/objetos/'
MAD = {'0': '140609', '1': '4a201a', '2': '6a3c28', '3': '885136', '4': 'a86a45'}
W, H = 33, 62
POSTE = """
...............0110..............
..............013310.............
..............012310.............
......0.......012310.......0.....
.....010......012310......010....
.....0310.....012310.....0130....
......0310....012310....0130.....
.......03110..012310..01130......
........0331110123101113300......
.........0033331231333300........
...........0001123110000.........
..............012310.............
""".strip('\n').split('\n')
PIE = """
..............012310.............
..............012310.............
..............0123100............
............0012231100...........
..........001222333221100........
........00122233443332211000.....
.......0111112233332221111110....
.......0000011122222111100000....
............00000000000..........
""".strip('\n').split('\n')


def pon(im, rows, x0, y0, pal):
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c not in '. ': im.putpixel((x0 + x, y0 + y), tuple(int(pal[c][i:i + 2], 16) for i in (0, 2, 4)) + (255,))


def base():
    im = Image.new('RGBA', (W, H)); pon(im, POSTE, 0, 0, MAD)
    for y in range(len(POSTE), H - len(PIE)): pon(im, [POSTE[2]], 0, y, MAD)
    pon(im, PIE, 0, H - len(PIE), MAD)
    return im


# a contorno, b claro, c medio, d sombra; A B C D segundo color; E adorno
SACO = """
......aBa.aBa......
....aabBBaBBcaa....
...abbbaBBBaccca...
..abbbbbaBabccdda..
..abbbbbbabbbccda..
.abbabbbbabbbcadda.
.abbabbbbEbbbcadda.
.abbabbbbabbbcadda.
.abbabbbbabbbcadda.
abbbabbbbabbbcaddda
abbbabbbbEbbbcaddda
abbcabbbbabbbcaddda
abbcabbbbabbbcaddda
abbcabbbbabbbcaddda
abbcabbbbEbbbcaddda
abbcabbbbabbbcaddda
abbcabbbbabbbcaddda
abbcabbbbabbbcaddda
aBBCabbbbabbbcaCCDa
.aaaabbbbabbbcaaaa.
....abbbbabbbca....
....abcccabccda....
....aaaaaaaaaaa....
""".strip('\n').split('\n')
CHEF = """
......aba.aba......
....aabbbabbbaa....
...abbbbbabbbcca...
..abbbbbbbbbcccda..
..abbbbEbbbEbccda..
.abbabbbbbbbbcadda.
.abbabbbbbbbbcadda.
.abbabbEbbbEbcadda.
.abbabbbbbbbbcadda.
abbbabbbbbbbbcaddda
abbbabbEbbbEbcaddda
abbcabbbbbbbbcaddda
abbcaaaaaaaaaaaddda
abbcabbbbbbbbcaddda
abbcabbbbbbbbcaddda
abbcabbccccbbcaddda
abbcabbcbbcbbcaddda
abbcabbcbbcbbcaddda
aBBCabbcbbcbbcaCCDa
.aaaabbccccbbcaaaa.
....abbbbbbbbca....
....abcccccccda....
....aaaaaaaaaaa....
""".strip('\n').split('\n')
CHALECO = """
......aBa.aBa......
....aaBBBaBBCaa....
...aBaaBBBBCaaCa...
..aBBabaBBCabaCDa..
..aBBabbaCabcaCDa..
.aBBBabbbabbcaCDDa.
.aBBBabbbEbbcaCDDa.
.aBBBabbbabbcaCDDa.
.aBBBabbbabbcaCDDa.
aBBBBabbbEbbcaCDDDa
aBBBBabbbabbcaCDDDa
aBBBCabbbabbcaCDDDa
aBBBCabbbEbbcaCDDDa
aBBBCabbbabbcaCDDDa
aBBBCabbbabcdaCDDDa
aBBBCabbaaabdaCDDDa
aBBBCaaaBCaaaaCDDDa
aBBBCaBBBBBBCaCDDDa
aCCCCaBBBBBBCaDDDDa
.aaaaaBBBBBCCaaaaa.
.....aaaaaaaaa.....
""".strip('\n').split('\n')
TOQUE = """
...aaaa.aaa....
.aabbbbabbbaa..
abbbbbbbbbbbca.
abbbcbbbcbbbcca
abbbcbbbcbbccda
.abbbcbbcbbcda.
..abbcbbcbccda.
..aaaaaaaaaaa..
..abbbbbbbcda..
..abbbbbbbcda..
..aaaaaaaaaaa..
""".strip('\n').split('\n')
CORBATIN = """
aa...aa
abaaaba
abbabca
abaaaca
aa...aa
""".strip('\n').split('\n')
PANO = """
.aaaaaa.
abbbbcda
abbbbcda
abEbbcda
abbbbcda
abEbbcda
abbbbcda
abbbcdda
abbbcdda
abbcddda
.aaaaaa.
""".strip('\n').split('\n')
CORBATA = """
.aaa.
abbca
.aca.
.abca
.abca
abbca
abbda
abbda
abcda
.aca.
..a..
""".strip('\n').split('\n')
LENTES = """
aaaa.aaaa
abca.abca
abbaaabba
aaaa.aaaa
""".strip('\n').split('\n')
SOMBRERO = """
....aaaaaa.....
...abbbbcca....
...abbbbccda...
...aEEEEEEEa...
.aaabbbbccdaaa.
abbbbbbbccccdda
.aaaaaaaaaaaaa.
""".strip('\n').split('\n')
MOCHILA = """
...aaaa...
..aa..aa..
.aaaaaaaa.
abbbbbbcda
abbbbbbcda
aaaaaaaaaa
abbbEEbcda
abbaaaacda
abbabcacda
abbabcacda
abbaaaacda
abccccccda
.aaaaaaaa.
""".strip('\n').split('\n')
LAZO = """
aaa.aaa
abbabca
aabcaaa
.abaca.
abaaaca
aa...aa
""".strip('\n').split('\n')
P = lambda a, b, c, d, A='3a3a44', B='ffffff', C='dcdce4', D='bcbcc8', E='ffd117': dict(a=a, b=b, c=c, d=d, A=A, B=B, C=C, D=D, E=E)
BLANCO = P('4a4650', 'ffffff', 'e2e0ea', 'c3c0d0', E='8a2a30', B='ffffff', C='e2e0ea', D='c3c0d0')
NEGRO = P('17141f', '4a4458', '3b3648', '2d2938', E='ffffff')
ROJO = P('5e0f18', 'd8434c', 'b8323f', '8f2431')
CAFE = P('3a1f12', 'b07d52', '966541', '774c30', E='5a3420')
AZUL = P('141c38', '3f5794', '34477e', '283764', B='fff3cf', C='f0dca6', D='d8bd7c', E='ffd117')
VERDE = P('12301f', '3f8a68', '2f6b52', '22503d')
OUT = {}
im = base(); pon(im, CHEF, 0, 15, BLANCO); pon(im, TOQUE, 1, 2, BLANCO); pon(im, PANO, 22, 11, P('4a4650', 'ffffff', 'e2e0ea', 'c3c0d0', E='d8434c')); OUT['chef'] = im
im = base(); pon(im, CHALECO, 0, 13, NEGRO); pon(im, PANO, 22, 13, P('17141f', '4a4458', '3b3648', '2d2938', E='6a6480')); pon(im, CORBATIN, 13, 2, ROJO); OUT['mesero'] = im
im = base(); pon(im, SACO, 0, 13, CAFE); pon(im, SOMBRERO, 0, 4, P('3a1f12', '8f7a5c', '78644a', '5f4e39', E='2f6b52')); pon(im, CORBATA, 24, 10, VERDE); OUT['profesor'] = im
im = base(); pon(im, SACO, 0, 13, AZUL); pon(im, MOCHILA, 22, 11, P('5e0f18', 'd8434c', 'b8323f', '8f2431', E='ffd117')); pon(im, LAZO, 6, 17, ROJO); OUT['escolar'] = im
tiles = []
for i, (n, im) in enumerate(OUT.items()):
    f = f'perchero-{n}.png'; im.save(D + f)
    pr = [('nombre', 'string', 'perchero-' + n), ('capa', 'string', 'objeto'), ('uso', 'string', 'perchero-' + n), ('sombra', 'string', 'perchero-sombra.png'), ('sombra_x', 'float', -9.5), ('sombra_y', 'int', -6)]
    tiles.append(dict(id=i, image=f, imagewidth=W, imageheight=H, properties=[dict(name=a, type=t, value=v) for a, t, v in pr],
                      objectgroup=dict(type='objectgroup', draworder='index', id=2, name='', opacity=1, visible=True, x=0, y=0,
                                       objects=[dict(id=1, name='choque', type='', x=10, y=H - 7, width=13, height=6, rotation=0, visible=True)])))
json.dump(dict(columns=0, grid=dict(height=1, orientation='orthogonal', width=1), margin=0, name='percheros', objectalignment='bottom', spacing=0,
               tilecount=len(tiles), tiledversion='1.10.2', tilewidth=W, tileheight=H, type='tileset', version='1.10', tiles=tiles), open(D + 'percheros.tsj', 'w'), indent=1, ensure_ascii=False)
