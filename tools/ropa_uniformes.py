"""Los uniformes de los percheros: chef, mesero, profesor(a) y escolar.

python tools/ropa_uniformes.py assets/sprites

Dibuja parado.png de cada prenda (torso y pantalón), los zapatos, el gorro de chef, el corbatín y el lazo. Las demás poses las
hacen las herramientas de siempre (ver LEEME.md). Cada prenda va en grises, y se tiñe; las de dos colores llevan el segundo en
tonos azulados, que prenda.json ("color2") pasa a grises: en el editor salen como Color 1 y Color 2.
Si retocas a mano un parado.png, no vuelvas a correr esto."""
import json, os, sys
from PIL import Image
S = sys.argv[1].rstrip('/') + '/'
C = {'a': '3e3e3e', 'b': 'ffffff', 'c': 'd6d6d6', 'd': 'bebebe', 'e': '9a9a9a', 'g': 'ececec',
     'A': '2f3e6e', 'B': 'cfe0ff', 'C': 'a9bfe8', 'D': '8aa3d4'}
COLOR2 = {'#2f3e6e': '#3e3e3e', '#cfe0ff': '#ffffff', '#a9bfe8': '#d6d6d6', '#8aa3d4': '#bebebe'}
hx = lambda h: (*(int(h[i:i + 2], 16) for i in (0, 2, 4)), 255)


def pinta(rows, x0, y0, base=None, size=80):
    """'_' deja lo de abajo, '.' lo borra."""
    im = base.copy() if base else Image.new('RGBA', (size, size))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in '_ ': continue
            im.putpixel((x0 + x, y0 + y), (0, 0, 0, 0) if ch == '.' else hx(C[ch]))
    return im


def guarda(im, d, cfg=None):
    os.makedirs(d, exist_ok=True); im.save(d + '/parado.png')
    if cfg: json.dump(cfg, open(d + '/prenda.json', 'w'), indent=1)


if '--pasos' in sys.argv:
    # el pantalón de vestir es ceñido: al caminar se pinta sobre la pierna del modelo, de la cintura al tobillo
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import ropa_pies as RPi
    d = S + 'ropa/piernas/13-pantalon-de-vestir/'
    for f in ['caminar-%d' % n for n in range(1, 14)]:
        B, _, L = RPi.legs(S + 'cuerpo', f)
        im, pt = Image.new('RGBA', (80, 80)), Image.open(S + 'cuerpo/partes/' + f + '.png').convert('RGBA')
        dist = {}
        for reg, *_ in L:
            pie = max(y for y, x in reg)
            for q, v in RPi.RP.geodesic(reg, [p for p in reg if p[0] >= pie]).items(): dist[q] = min(v, dist.get(q, 999))
        pierna = {(x, y) for x in range(80) for y in range(80) if pt.getpixel((x, y)) == (255, 0, 255, 255)}
        top = min(y for x, y in pierna)
        for x, y in pierna:
            v = dist.get((y, x), 99)
            if v < 3 or (y, x) not in B: continue
            lin = lambda a, b: B.get((b, a)) == 'O' or (b, a) not in B
            t = 'a' if B[(y, x)] == 'O' or v == 3 else 'd' if y == top else 'c' if y == top + 1 or lin(x - 1, y) else 'd' if lin(x + 1, y) else 'b'
            im.putpixel((x, y), hx(C[t]))
        for x in {x for x, y in pierna if y == top}:
            if pt.getpixel((x, top - 1))[:3] == (255, 0, 0): im.putpixel((x, top - 1), hx(C['a']))
        im.save(d + f + '.png')
    sys.exit()
if '--mangas' in sys.argv:
    # las mangas que rehacen ropa_comer.py y ropa_tocar.py salen del color del chaleco: aquí pasan al de la camisa
    d = S + 'ropa/torso/11-chaleco-de-mesero/'
    a2 = {hx(C[k]): hx(C[k.upper()]) for k in 'abcd'}
    for f in sorted(os.listdir(d)):
        if not f.endswith('.png') or f == 'parado.png' or f.startswith('patinar'): continue
        im, pt = Image.open(d + f).convert('RGBA'), Image.open(S + 'cuerpo/partes/' + f).convert('RGBA')
        brazo = {(x, y) for x in range(80) for y in range(80) if pt.getpixel((x, y))[3] and pt.getpixel((x, y))[:3] not in ((255, 0, 0), (255, 0, 255))}
        torso = {(x, y) for x in range(80) for y in range(80) if pt.getpixel((x, y))[:3] == (255, 0, 0) and pt.getpixel((x, y))[3]}
        for x in range(80):
            for y in range(80):
                p = im.getpixel((x, y))
                if p == hx(C['A']) and y > 49 and (x, y) not in brazo and not any((x + i, y + j) in brazo for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): im.putpixel((x, y), hx(C['a']))  # el borde del delantal
                if f.startswith('caminar'): continue
                if p in a2 and ((x, y) in brazo or (x, y) not in torso and any((x + i, y + j) in brazo for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))): im.putpixel((x, y), a2[p])
        im.save(d + f)
    sys.exit()

# ---------------- torso: la silueta del cuello alto, con otro cuello, delantero y mangas
MANGAS = Image.open(S + 'ropa/torso/4-cuello-alto/parado.png').convert('RGBA')
GR = {(0x3e,) * 3: 'a', (255,) * 3: 'b', (0xd6,) * 3: 'c', (0xbe,) * 3: 'd'}
partes = Image.open(S + 'cuerpo/partes/parado.png').convert('RGBA')


def mangas2():
    """Las mangas en el segundo color (la camisa bajo el chaleco)."""
    im = MANGAS.copy()
    for y in range(41, 56):
        for x in range(80):
            p, q = im.getpixel((x, y)), partes.getpixel((x, y))
            t = q[:3] in ((255, 0, 0), (255, 0, 255)) and q[3]
            if p[3] and not t: im.putpixel((x, y), hx(C[GR[p[:3]].upper()]))
    return im


chef = pinta([
    '.............a.....a.............',  # 35
    '............aba...aca............',
    '...........aabbaaaccaa...........',
    '__________aabbbbbbbbcaa__________',
    '_________acbbbbbbbbbdbca_________',
    '________acbbbbAbbbAbdbcca________',  # 40
    '____________bbbbbbbbd____________',
    '_____________bbbbbbbd____________',
    '_____________bAbbbAbd____________',
    '_____________bbbbbbbd____________',
    '_____________bbbbbbbd____________',  # 45
    '_____________bAbbbAbd____________',
    '_____________bbbbbbbd____________',
    '_____________aaaaaaaaa___________',
    '____________abcbbbbbbda__________',
    '___________abbbbbbbbbbda_________',  # 50
    '__________aAbbbbbbbbbbdAa________',
    '__________abbbbbbbbbbbbda________',
    '__________abbccccccccbbda________',
    '..________abbcbbbbbbdbbda........',
    '..........abbcbbbbbbdbbda........',  # 55
    '..........abbcbbbbbbdbbda........',
    '..........abbcddddddbbbda........',
    '..........abbbbbbbbbbbbda........',
    '..........abbbbbbbbbbbbda........',
    '..........abbbbbbbbbbbbda........',  # 60
    '..........acccccccccccdda........',
    '...........aaaaaaaaaaaaa.........',
], 24, 35, MANGAS)

mesero = pinta([
    '.............A.....A.............',  # 35
    '............ABA...ACA............',
    '...........AABBAAACCAA...........',
    '__________aaCBBBBBBBCaa__________',
    '_________abaCBBBBBBCabca_________',
    '________abbbaCBBBBBCabcca________',  # 40
    '________AAabbaCBBBCabcAAA________',
    '____________abaCBCabd____________',
    '____________abbaCabbda___________',
    '____________abbbabbbda___________',
    '____________abbbabBbda___________',  # 45
    '____________abbbabbbda___________',
    '____________abbbabBbda___________',
    '____________abbbabbbda___________',
    '___________aabbbabBbcda__________',
    '__________aaaaaaaaaaaaaa_________',  # 50
    '__________abbbbbbbbbbbbda________',
    '__________abbbbbbbbbbbbda________',
    '__________abbcccccccbbbda________',
    '..________abbbbbbdbbbbbda........',
    '..........abbbbbbdbbbbbda........',  # 55
    '..........abbbbbbdbbbbbda........',
    '..........abbbbbbdbbbbbda........',
    '..........abbbbbbbbbbbbda........',
    '..........abbbbbbbbbbbbda........',
    '..........abbbbbbbbbbbbda........',  # 60
    '..........acccccccccccdda........',
    '...........aaaaaaaaaaaaa.........',
], 24, 35, mangas2())

profe = pinta([
    '.............A.....A.............',  # 35
    '............ABA...ACA............',
    '...........AABBAAACCAA...........',
    '__________abaBBBBBBCaca__________',
    '_________abbaCBBBBBCabca_________',
    '________abbbbaCBBBCabbcca________',  # 40
    '____________baaCBBCaab___________',
    '____________babaCBCabba__________',
    '____________abbbaCabbBa__________',
    '____________abbbbabbbbda_________',
    '____________abbbbabbbbda_________',  # 45
    '____________abbbeabbbbda_________',
    '____________abbbbabbbbda_________',
    '____________acccbabcccda_________',
    '____________adddbabdddcd_________',
    '___________abbbbeabbbbbda________',  # 50
    '___________abbbbbabbbbbda________',
    '___________aaccccaccccdda________',
    '____________aaaaaaaaaaaaa________',
], 24, 35, MANGAS)
# coderas
for x, y in ((31, 45), (30, 45), (31, 46), (30, 46), (30, 47), (29, 47), (49, 45), (49, 46), (50, 46), (50, 47), (49, 47)):
    if profe.getpixel((x, y))[3] and profe.getpixel((x, y)) != hx(C['a']): profe.putpixel((x, y), hx(C['e']))

escolar = pinta([
    '.............A.....A.............',  # 35
    '............ABA...ACA............',
    '...........AABBAAACCAA...........',
    '__________abBaBBBBBaBba__________',
    '_________abbBaCBBBCaBbca_________',
    '________abbbbBaCBCaBbbcca________',  # 40
    '____________bbBaCaBbb____________',
    '____________bbbBaBbbbb___________',
    '____________abbbBbbBBda__________',
    '____________abbbbabBBda__________',
    '____________abbbbabbBda__________',  # 45
    '____________abbbBabbbda__________',
    '____________abbbbabbbda__________',
    '____________abbbBabbbda__________',
    '___________abbbbbabbbbda_________',
    '__________abbbbbbabbbbbda________',  # 50
    '__________aBBBBBBaBBBBBBa________',
    '__________aaaaaaaaaaaaaaa________',
], 24, 35, MANGAS)
for y in range(48, 54):  # ribete de los puños: la fila clara justo sobre el borde de cada manga
    for x in list(range(24, 34)) + list(range(48, 56)):
        p = escolar.getpixel((x, y)); q = escolar.getpixel((x, min(79, y + 1)))
        if p[3] and p != hx(C['a']) and q == hx(C['a']) and (y >= 51 and x < 34 or y >= 50 and x >= 48): escolar.putpixel((x, y), hx(C['B']))
T = S + 'ropa/torso/'
for n, im in (('10-chaqueta-de-chef', chef), ('11-chaleco-de-mesero', mesero), ('12-saco-de-profesor', profe), ('13-saco-escolar', escolar)):
    guarda(im, T + n, {'color2': COLOR2})

# ---------------- pantalón de vestir: recto, con raya
cuerpo = Image.open(S + 'cuerpo/parado.png').convert('RGBA'); im = Image.new('RGBA', (80, 80))
piel = lambda x, y: cuerpo.getpixel((x, y))
for y in range(50, 71):
    xs = [x for x in range(28, 56) if partes.getpixel((x, y))[:3] == (255, 0, 255) and partes.getpixel((x, y))[3]]
    corte = 40 if y >= 57 else None
    for x in xs:
        linea = piel(x, y)[:3] == (0x64, 0x43, 0x5d)
        t = 'a' if linea else 'b'
        if t == 'b' and y > 51:
            if piel(x - 1, y)[:3] == (0x64, 0x43, 0x5d): t = 'c'
            elif piel(x + 1, y)[:3] == (0x64, 0x43, 0x5d): t = 'd'
            elif x in (37, 45) and y > 56: t = 'c'
        if y == 50: t = 'd'
        if y == 51 and t == 'b': t = 'c'
        if y == 70: t = 'a'
        im.putpixel((x, y), hx(C[t]))
for x in range(35, 47): im.putpixel((x, 49), hx(C['a']))  # la pretina sube bajo el saco: al caminar no queda hueco
im.putpixel((34, 50), hx(C['a'])); im.putpixel((46, 50), hx(C['a']))
for x, y in ((38, 52), (37, 53), (46, 52), (47, 53)): im.putpixel((x, y), hx(C['e']))
guarda(im, S + 'ropa/piernas/13-pantalon-de-vestir')

# ---------------- zapatos de vestir
im = Image.new('RGBA', (80, 80))
for y in range(68, 74):
    for x in range(28, 56):
        p, q = piel(x, y), partes.getpixel((x, y))
        if not p[3] or q[:3] != (255, 0, 255): continue
        linea = p[:3] == (0x64, 0x43, 0x5d)
        t = 'a' if linea or y in (68, 73) else 'e' if y == 72 else 'b'
        im.putpixel((x, y), hx(C[t]))
for x, y in ((33, 70), (34, 70), (45, 70), (46, 70), (47, 70)): im.putpixel((x, y), hx(C['e']))  # cordones
for x, y in ((32, 71), (49, 71), (50, 71)): im.putpixel((x, y), hx(C['g']))
guarda(im, S + 'ropa/calzado/8-zapatos-de-vestir')

# ---------------- gorro de chef (cabeza, 128x128: 24 px a los lados y 28 arriba)
gorro = pinta([
    '..........aaaaa...aaaa..........',  # -7
    '.......aaabbbbbaaabbbbaa........',
    '.....aabbbbbbbbbbbbbbbbbaaa.....',
    '....abbbbbbbbbbbbbbbbbbbbbca....',
    '...abbbbbbbbbbbbbbbbbbbbbbbca...',
    '..abbbbbbcbbbbbbbcbbbbbbbbbcca..',
    '..abbbbbbbcbbbbbbbcbbbbbbbbcca..',
    '..abbbbbbbcbbbbbbbcbbbbbbbccda..',  # 0
    '..abbbbbbbbcbbbbbbbcbbbbbbccda..',
    '...abbbbbbbcbbbbbbbcbbbbbccda...',
    '....abbbbbbccbbbbbbccbbbccda....',
    '.....abbbbbbcbbbbbbbcbbccda.....',
    '......abbbbbccbbbbbccbccda......',
    '.......abbbbbcbbbbbcbbcca.......',
    '.......abbbbbcbbbbbcbbcda.......',
    '......aaaaaaaaaaaaaaaaaaaa......',  # 8
    '......abbbbbbbbbbbbbbbbccda.....',
    '.....abbbbbbbbbbbbbbbbbbccda....',
    '.....abbbbbbbbbbbbbbbbbbccda....',
    '.....abbbbbbbbbbbbbbbbbbccda....',
    '....abbbbbbbbbbbbbbbbbbbcccda...',
    '....acccccccccccccccccccdddda...',
    '....aaaaaaaaaaaaaaaaaaaaaaaaa...',  # 15
], 24 + 24, 28 - 7, None, 128)
gorro.save(S + 'ropa/cabeza/6-gorro-de-chef.png')

# ---------------- corbatín y lazo (cuello)
pinta(['aa...aa', 'abaaaba', 'abbabca', 'abaaaca', 'aa...aa'], 37, 36).save(S + 'ropa/cuello/5-corbatin.png')
pinta(['aaa.aaa', 'abbabba', 'abcacca', '.aabaa.', '.abaca.', 'abaaaca', 'aa...aa'], 37, 37).save(S + 'ropa/cuello/6-lazo.png')

