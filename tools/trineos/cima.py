"""La cima: pinta el paisaje (objetos/cima-fondo.png) y arma interiores/cima.tmj.
Uso: python cima.py <assets/mapa>        solo repinta el paisaje
     python cima.py <assets/mapa> --mapa tambien rehace cima.tmj (pierde lo que hayas movido en Tiled)"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from paisaje import *

W, H = 1536, 960
A = (650, 806)                                             # el borde de las salidas: de A hacia arriba-derecha, 2:1
LARGO = 612
# puestos: (jugadores, desde, hasta) medido en px a lo largo del borde
CARR, HUECO = 36, 46
PUESTOS = []
_t = 62
for _n in (1, 2, 3, 4):
    PUESTOS.append((_n, _t, _t + _n * CARR)); _t += _n * CARR + HUECO
borde = lambda t, u=0: (A[0] + t + u, A[1] - t / 2 + u / 2)  # u: pista abajo (negativo = hacia la explanada)

izq = curva([(238, 566), (232, 604), (262, 646), (330, 676), (408, 716), (486, 742), (560, 786), (A[0], A[1])], 8)
B = borde(LARGO)
arriba = curva([B, (1300, 470), (1312, 430), (1270, 392), (1180, 368), (1060, 352), (930, 336), (800, 330), (660, 340), (540, 356), (430, 392), (330, 446), (268, 506), (238, 566)], 8)
CIMA = izq + arriba


def mascara(pts, w=W, h=H):
    m = Image.new('L', (w, h)); ImageDraw.Draw(m).polygon([(round(x), round(y)) for x, y in pts], fill=255)
    return np.asarray(m) > 0


def pinta():
    L = Lienzo(W, H); rs = np.random.RandomState(9)
    cielo(L, 330, 5)
    for i, (x, y, w) in enumerate(((150, 90, 170), (470, 62, 130), (760, 110, 220), (1090, 70, 150), (1400, 104, 210))): nube(L, x, y, w, 11 + i)
    for i in range(8): nube(L, 60 + i * 205, 226 + (i % 3) * 8, 230, 30 + i, 46)
    for i, x in enumerate(range(20, W + 80, 132)): cerro(L, x, 172 + (i * 41) % 44, 220, 330, LEJOS, 20 + i)
    for i, x in enumerate((60, 260, 470, 700, 930, 1140, 1330, 1520)): cerro(L, x, 206 + (i * 57) % 46, 300, 390, MEDIO, 60 + i)
    # el valle, por capas
    loma(L, [(0, 356), (200, 344), (420, 366), (700, 350), (1000, 366), (1250, 348), (W, 362)], '#dfe9f9', '#cbd8f1')
    bosque(L, 0, W, lambda x: 370 + 6 * np.sin(x / 60), 13, 2, 4, 7)
    loma(L, [(0, 398), (180, 410), (330, 396), (900, 410), (1290, 398), (W, 408)], '#e6eefb', '#cfdcf3')
    L.ell(96, 470, 88, 13, '#8fc4e6'); L.ell(94, 468, 85, 11, '#bfe4f6'); L.ell(70, 465, 40, 4, '#d8f0fb')
    bosque(L, 0, 330, lambda x: 436 + 5 * np.sin(x / 40), 18, 1, 8, 10)
    bosque(L, 1230, W, lambda x: 438 + 5 * np.sin(x / 40), 18, 1, 18, 10)
    loma(L, [(0, 500), (120, 494), (240, 508), (420, 520)], '#eaf1fc', '#d2def4')
    luces = []
    for i, (x, y, w) in enumerate(((34, 540, 17), (62, 552, 20), (96, 538, 16), (122, 556, 19), (152, 542, 17), (84, 574, 22), (128, 580, 20), (44, 578, 18))):
        luces.append(casita(L, x, y, w, ('#b0603e', '#a24a44', '#b98a4a', '#8a5a48')[i % 4]))
    bosque(L, 0, 34, lambda x: 556, 22, 1, 21, 12); bosque(L, 176, 330, lambda x: 548 + x / 20, 24, 1, 22, 13)
    loma(L, [(0, 612), (90, 602), (210, 622), (330, 650), (460, 700)], '#eef4fd', '#d6e1f5')
    bosque(L, 0, 300, lambda x: 642 + x / 9, 32, 1, 23, 17)
    loma(L, [(0, 716), (110, 706), (250, 742), (400, 790), (560, 850), (800, 990)], '#f1f6fd', '#d9e4f6')
    bosque(L, 0, 420, lambda x: 770 + x / 6, 44, 0, 24, 25)
    loma(L, [(0, 846), (160, 836), (340, 884), (520, 940), (800, 1010)], '#f4f8fe', '#dde7f7')
    bosque(L, 0, 380, lambda x: 916 + x / 8, 58, 0, 25, 34)
    # derecha: laderas lejanas
    loma(L, [(1240, 452), (1330, 462), (1440, 500), (W, 520)], '#eaf1fc', '#d2def4')
    bosque(L, 1320, W, lambda x: 500 + (x - 1320) * .22, 26, 1, 31, 14)
    # ladera de la carrera: todo lo que baja desde el borde de las salidas (en la diagonal)
    P0, P1 = borde(-34), borde(LARGO + 30)
    ladera = [P0, P1, (P1[0] + 900, P1[1] + 450), (P0[0] + 900, P0[1] + 450)]
    L.poly(ladera, '#dde6f6')
    ys, xs = np.mgrid[0:H, 0:W]
    lad = mascara(ladera)
    # coordenadas de la pista en cada pixel
    U = ((xs - A[0]) + 2 * (ys - A[1])) / 2; T = ((xs - A[0]) - 2 * (ys - A[1])) / 2
    P = np.array(L.im)
    def put(m, c): P[m] = hx(c)
    on = lambda a, k, p: a * np.sin(U / k + p)
    # borde de arriba y de abajo de la ladera
    put(lad & (T > LARGO + 16 + on(3, 40, 0) + on(2, 13, 1)), '#f6f9ff'); put(lad & (T > LARGO + 26 + on(2, 31, 2)), '#c9d6ef')
    put(lad & (T < -22 + on(3, 37, 1)), '#c3d1ed')
    # sombra bajo la cresta
    put(lad & (U < 26 + 4 * np.sin(T / 17) + 3 * np.sin(T / 7)), '#c9d6ef'); put(lad & (U < 12 + 3 * np.sin(T / 11)), '#b6c5e6')
    for n, t0, t1 in PUESTOS:                              # una pista por puesto
        a, b = t0 - 7 + on(2, 45, n) + on(1, 15, n), t1 + 7 + on(2, 52, n + 2) + on(1, 12, n)
        put(lad & (T > a - 9) & (T < a), '#c3d1ed'); put(lad & (T > a - 3) & (T < a + 1), '#ffffff')
        put(lad & (T >= a + 1) & (T <= b), '#eff4fd'); put(lad & (T > b - 5) & (T <= b), '#c9d6ef'); put(lad & (T > b) & (T < b + 8), '#f8fbff'); put(lad & (T >= b + 8) & (T < b + 11), '#cfdbf2')
        put(lad & (T >= a + 1) & (T <= b) & (U < 13 + 3 * np.sin(T / 9)), '#d3def3')
        for k in range(n):
            for d in (-8, 8):
                put(lad & (np.abs(T - (t0 + (k + .5) * CARR + d)) < .6) & ((U.astype(int) + 31 * k) % 90 < 66), '#dbe5f6')
    # montones suaves entre pistas
    for _ in range(46):
        ct, cu, rt, ru = rs.uniform(-10, LARGO + 10), rs.uniform(40, 620), rs.uniform(3, 7), rs.uniform(10, 26)
        if any(t0 - 18 < ct < t1 + 18 for _, t0, t1 in PUESTOS): continue
        d = ((U - cu) / ru) ** 2 + ((T - ct) / rt) ** 2; put(lad & (d < 1), '#e9effa'); put(lad & (d < 1) & (T < ct - rt * .3), '#cfdbf2')
    L.im = Image.fromarray(P); L.d = ImageDraw.Draw(L.im)
    # ladera, abajo a la izquierda del todo: borde con la loma
    # pinos en la ladera, entre las pistas
    obj = os.path.join(ROOT, 'objetos')
    pon = []
    huecos = [(-60, 40), ] + [(PUESTOS[i][2] + 23, 0) for i in range(3)] + [(LARGO - 20, 0), (LARGO + 48, 0)]
    for i, (ct, _) in enumerate(huecos):
        for cu in range(120 + (i * 47) % 90, 760, 150):
            x, y = borde(ct + rs.uniform(-4, 4), cu + rs.uniform(-20, 20)); pon.append((y, x, ('pino-chico', 'pino-mediano', 'arbolito-joven', 'pino-nevado-chico')[rs.randint(4)] if ct < 0 or ct > LARGO - 30 else ('arbusto-nevado-chico', 'roca-nevada-chica', 'arbolito-joven')[rs.randint(3)]))
    for y, x, n in sorted(pon):
        im = Image.open(f'{obj}/{n}.png').convert('RGBA'); X, Y = int(x - im.width / 2), int(y - im.height)
        sh = Image.new('L', im.size); ImageDraw.Draw(sh).ellipse((im.width * .12, im.height - 9, im.width * .88, im.height + 5), fill=70)
        L.im.alpha_composite(Image.merge('RGBA', [Image.new('L', im.size, c) for c in (60, 74, 130)] + [sh]), (max(0, X), max(0, Y))) if 0 <= X and X + im.width < W and Y + im.height < H + 60 and Y + im.height <= H else None
        t = Image.new('RGBA', (W, H)); t.paste(im, (X, Y)); L.im.alpha_composite(t)
    L.d = ImageDraw.Draw(L.im)
    # ---- acantilado del lado izquierdo
    P = np.array(L.im); e = {}
    for (x0, y0), (x1, y1) in zip(izq, izq[1:]):
        for x in range(int(min(x0, x1)), int(max(x0, x1)) + 1):
            t = (x - x0) / (x1 - x0) if abs(x1 - x0) > 1e-6 else 0
            if 0 <= t <= 1: e[x] = max(e.get(x, 0), y0 + (y1 - y0) * t)
    xs0 = sorted(e); roca = ['#8f98b8', '#70779c', '#545a80', '#3c3c62', '#2a2a48']
    hh = lambda x: 86 + 26 * np.sin(x / 47) + 12 * np.sin(x / 19) - 40 * max(0, (x - 560) / 90) - 40 * max(0, (270 - x) / 40)
    x = xs0[0]; col = 0
    while x < xs0[-1]:                                     # bloques de roca de ancho irregular, por filas
        w = rs.randint(20, 46); y = -6; k = 0
        off = rs.randint(0, 14)
        while y < 130:
            h = rs.randint(22, 44) + (off if k == 0 else 0); lv = rs.choice([0, 1, 1, 2])
            for xx in range(x, min(x + w, xs0[-1])):
                if xx not in e: continue
                top = int(e[xx] + y + 2 * np.sin(xx * .7 + k)); bot = int(e[xx] + min(y + h, hh(xx) + 6))
                if top >= bot: continue
                fx = (xx - x) / w
                c = roca[min(3, lv + (1 if fx > .6 + .12 * np.sin(k * 2 + x) else 0) + (1 if y > 55 else 0))]
                P[max(0, top):min(H, bot), xx] = hx(c)
                P[max(0, top):min(H, top + 2), xx] = hx(roca[max(0, lv - 1)]) if fx < .8 else hx(roca[lv])
                P[min(H - 1, bot - 2):min(H, bot), xx] = hx(roca[4])
                if xx - x < 1: P[max(0, top):min(H, bot), xx] = hx(roca[4])
            y += h; k += 1
        x += w
    L.im = Image.fromarray(P); L.d = ImageDraw.Draw(L.im)
    for x in range(xs0[0], xs0[-1], 13):                   # nieve al pie y en las repisas
        y = e[x] + hh(x) + 5; r = rs.randint(9, 17); L.ell(x, y + 3, r, r * .5, '#cfdcf3'); L.ell(x - 1, y + 1, r - 1, r * .42, '#f1f6fd')
    for _ in range(26):
        x = int(rs.choice(xs0[14:-16])); y = e[x] + rs.uniform(22, max(24, hh(x) - 12)); r = rs.randint(5, 12)
        L.ell(x, y + 1, r, 3, '#b9c8e8'); L.ell(x, y, r, 2, '#f4f8ff')
    # donde se juntan el acantilado y la ladera: un monton de nieve
    for dx, dy, rx, ry in ((12, 74, 44, 20), (-26, 84, 40, 16), (44, 62, 34, 15), (22, 44, 26, 16), (6, 26, 20, 16)):
        L.ell(A[0] + dx, A[1] + dy + 4, rx, ry, '#c3d1ed'); L.ell(A[0] + dx - 1, A[1] + dy, rx - 1, ry - 1, '#e9effa'); L.ell(A[0] + dx - 5, A[1] + dy - 4, rx - 9, ry - 6, '#f8fbff')
    P = np.array(L.im)
    # ---- labio de nieve que cuelga en el borde del acantilado y cresta de atras y de las salidas
    M = mascara(CIMA)
    for x in xs0:
        d = 13 + 4 * np.sin(x / 8.5) + 4 * np.sin(x / 21 + 1) + 2 * np.sin(x / 3.7)
        y0, y1 = int(e[x]) - 1, int(e[x] + d)
        P[y0:y1, x] = hx('#eaf1fc'); P[y1 - 4:y1, x] = hx('#c3d1ed'); P[y1:y1 + 1, x] = hx('#6d78ab')
        P[y1 + 1:y1 + 7, x] = hx(roca[4])
    # cresta de atras: loma baja de nieve por fuera de la explanada
    out = mascara([(px + (px - 770) * .022, py - 13 - 4 * np.sin(px / 23) - 3 * np.sin(px / 9)) for px, py in arriba] + [(238, 566), (A[0], A[1]), B]) & ~M & (ys < 575)
    P[out & ~lad] = hx('#f8fbff')
    lo = np.zeros_like(out); lo[7:] = out[:-7]; P[out & ~lad & lo & ((xs + ys) % 97 > 20)] = hx('#e4ecfa')
    ed = out & ~np.roll(out, 1, 0) & ~M & ~lad; P[ed] = hx('#8c9bcb')
    # borde de las salidas: canto claro
    cr = (np.abs(U) < 3.2) & (T > -30) & (T < LARGO + 14); P[cr] = hx('#ffffff')
    cr = (U >= 3.2) & (U < 4.6) & (T > -30) & (T < LARGO + 14); P[cr] = hx('#9dadd8')
    keep = M & ~((U > -3.2) & (T > -30))                   # aqui se ve el suelo del mapa
    P[keep] = 0
    return Image.fromarray(P), keep, luces


def choques(keep, S=16):
    """rectangulos de lo que no se puede pisar: filas de 16 px, unidas cuando son iguales"""
    from scipy import ndimage as nd
    ok = nd.binary_erosion(keep, iterations=5)
    rows = []
    for y in range(0, H, S):
        r = ok[y:y + S].all(0); runs = []; x = 0
        while x < W:
            if r[x]: x += 1; continue
            x0 = x
            while x < W and not r[x]: x += 1
            runs.append((x0 // 4 * 4, min(W, -(-x // 4) * 4)))
        rows.append(tuple(runs))
    out = []; open_ = {}
    for i, r in enumerate(rows + [()]):
        for k in list(open_):
            if k not in r: out.append((k[0], open_[k] * S, k[1] - k[0], (i - open_[k]) * S)); del open_[k]
        for k in r: open_.setdefault(k, i)
    return out


def mapa(keep):
    """interiores/cima.tmj"""
    O = json.load(open(f'{ROOT}/objetos/objetos.tsj')); S = json.load(open(f'{ROOT}/objetos/sombras.tsj')); G = json.load(open(f'{ROOT}/suelo/suelo.tsj'))
    g0, gs = 89, 1000
    nom = {next((p['value'] for p in t.get('properties', []) if p['name'] == 'nombre'), t['image'][:-4]): t for t in O['tiles']}
    som = {t['image']: t for t in S['tiles']}
    rs = np.random.RandomState(2)
    wang = {}
    for t in G['wangsets'][0]['wangtiles']:
        wang.setdefault(tuple(t['wangid'][1::2]), []).append(t['tileid'])
    prob = {t['id']: t.get('probability', 1) for t in G['tiles']}
    CW, CH = W // 32, H // 32
    from scipy import ndimage as nd
    cam = Image.new('L', (W, H)); d = ImageDraw.Draw(cam)
    d.line([(1150, 470), (1100, 520), (980, 560), (840, 600), (700, 690)], fill=255, width=86); d.ellipse((1080, 430, 1220, 530), fill=255)
    cam = np.asarray(cam) > 0
    esq = np.ones((CH + 1, CW + 1), int)
    for j in range(CH + 1):
        for i in range(CW + 1):
            y, x = min(H - 1, j * 32), min(W - 1, i * 32)
            if cam[y, x]: esq[j, i] = 2
    data = []
    dil = nd.binary_dilation(keep, iterations=6)
    for j in range(CH):
        for i in range(CW):
            if not dil[j * 32:j * 32 + 32, i * 32:i * 32 + 32].any(): data.append(0); continue
            k = (esq[j, i + 1], esq[j + 1, i + 1], esq[j + 1, i], esq[j, i])
            c = wang.get(k) or wang[(1, 1, 1, 1)]; p = np.array([prob.get(t, 1) for t in c], float); data.append(int(rs.choice(c, p=p / p.sum())) + 1)
    nid = [1]; capas = {k: [] for k in ('sombras', 'decoracion_suelo', 'objetos')}
    def base(**k): nid[0] += 1; return {'id': nid[0], 'name': '', 'type': '', 'opacity': 1, 'rotation': 0, 'visible': True, **k}
    def pon(n, x, y, sombra=True):
        t = nom[n]; pr = {p['name']: p['value'] for p in t['properties']}
        capas['decoracion_suelo' if pr.get('capa') == 'suelo' else 'objetos'].append(base(gid=g0 + t['id'], x=x, y=y, width=t['imagewidth'], height=t['imageheight']))
        if sombra and pr.get('sombra') in som:
            s = som[pr['sombra']]; capas['sombras'].append(base(gid=gs + s['id'], x=x + pr['sombra_x'], y=y + pr['sombra_y'], width=s['imagewidth'], height=s['imageheight']))
    pon('cima-fondo', W // 2, H)
    ex, ey = 1150, 432
    pon('telesilla-plataforma', ex, ey + 46); pon('telesilla-cima', ex, ey); pon('telesilla-poste', 1352, 560)
    pon('letrero-pueblo', ex - 108, ey + 14)
    pon('caseta-trineos', 700, 452); pon('trineos-apilados', 806, 458); pon('trineo', 560, 484)
    for n, t0, t1 in PUESTOS:
        # el cartel va detras de los trineos, para no tapar a quien espera
        x, y = borde((t0 + t1) / 2, -116); pon(f'cartel-carrera-{n}', round(x), round(y)); pon('antorcha', round(x) - 34, round(y) + 2)
        for k in range(n + 1):
            x, y = borde(t0 + k * CARR, -15); pon('poste-salida', round(x), round(y) + 14)
    for n, x, y in (('pino-nevado', 372, 470), ('pino-mediano', 470, 416), ('pino-nevado-chico', 548, 404), ('pino-alto', 330, 560), ('pino-chico', 420, 520), ('arbol-nevado-chico', 902, 392), ('pino-mediano', 984, 396),
                    ('pino-nevado-chico', 1040, 408), ('roca-nevada', 300, 622), ('roca-nevada-chica', 1010, 420), ('arbusto-nevado', 486, 462), ('arbusto-nevado-chico', 860, 408),
                    ('muneco-nieve', 470, 640), ('banca', 520, 560), ('fogata', 520, 606), ('tocon', 452, 590), ('tocon', 590, 600), ('farol', 630, 466), ('farol', 958, 462), ('farolito', 560, 730), ('farol-doble', 400, 660),
                    ('piedrita', 640, 560), ('piedrita-2', 780, 520), ('matita', 380, 620), ('matorral', 442, 500), ('piedrita', 560, 690), ('piedras-nevadas', 340, 650), ('regalo-1', 640, 470), ('poste-caramelo', 762, 470),
                    ('antorcha', 1240, 470)):
        pon(n, x, y)
    capas['objetos'].sort(key=lambda o: o['y'])
    prop = lambda n, t, v: {'name': n, 'type': t, 'value': v}
    marcas = [base(name='spawn', x=ex, y=ey + 26, width=0, height=0, point=True),
              base(name='salida', x=ex - 28, y=ey + 5, width=56, height=12, properties=[prop('destino', 'string', 'mapa'), prop('puerta', 'string', 'telesilla')])]
    carreras = []
    for n, t0, t1 in PUESTOS:
        lug = []
        for k in range(n):
            x, y = borde(t0 + (k + .5) * CARR, -34); lug.append((round(x), round(y)))
        xs = [p[0] for p in lug]; ys_ = [p[1] for p in lug]
        carreras.append(base(name='carrera', x=min(xs) - 34, y=min(ys_) - 22, width=max(xs) - min(xs) + 60, height=max(ys_) - min(ys_) + 44,
                             properties=[prop('cupo', 'int', n), prop('lugares', 'string', ';'.join(f'{x},{y}' for x, y in lug))]))
    tele = [base(name='telesilla', x=ex, y=ey - 104, width=0, height=0, polyline=[{'x': 0, 'y': 0}, {'x': 202, 'y': 114}, {'x': 470, 'y': 262}],
                 properties=[prop('altos', 'string', '104,118,118')])]
    ch = [base(name='', x=x, y=y, width=w, height=h) for x, y, w, h in choques(keep)]
    og = lambda i, n, ob, **k: {'draworder': 'topdown', 'id': i, 'name': n, 'opacity': 1, 'type': 'objectgroup', 'visible': True, 'x': 0, 'y': 0, 'objects': ob, **k}
    layers = [{'data': data, 'height': CH, 'id': 1, 'name': 'suelo', 'opacity': 1, 'type': 'tilelayer', 'visible': True, 'width': CW, 'x': 0, 'y': 0},
              og(2, 'sombras', capas['sombras'], opacity=.45), og(3, 'decoracion_suelo', capas['decoracion_suelo']), og(4, 'objetos', capas['objetos']), og(5, 'guirnaldas', [
                  base(name='guirnalda', x=610, y=386, width=0, height=0, polyline=[{'x': 0, 'y': 0}, {'x': 44, 'y': -26}], properties=[prop('alto', 'int', 86)]),
              ][:0]),
              og(6, 'telesilla', tele), og(7, 'carreras', carreras), og(8, 'marcas', marcas), og(9, 'choques', ch, opacity=.6, color='#ff3030', properties=[prop('ayuda', 'string', 'Rectangulos (R) = zonas de choque extra')])]
    m0 = json.load(open(f'{ROOT}/mapa.tmj'))
    d = {'compressionlevel': -1, 'height': CH, 'infinite': False, 'layers': layers, 'nextlayerid': 10, 'nextobjectid': nid[0] + 1, 'orientation': 'orthogonal',
         'properties': sorted([p for p in m0['properties']] + [prop('nombre', 'string', 'Cima de la montaña')], key=lambda p: p['name']), 'renderorder': 'right-down', 'tiledversion': '1.11.0', 'tileheight': 32,
         'tilesets': [{'firstgid': 1, 'source': '../suelo/suelo.tsj'}, {'firstgid': g0, 'source': '../objetos/objetos.tsj'}, {'firstgid': gs, 'source': '../objetos/sombras.tsj'}],
         'tilewidth': 32, 'type': 'map', 'version': '1.10', 'width': CW}
    json.dump(d, open(f'{ROOT}/interiores/cima.tmj', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('cima.tmj:', len(capas['objetos']), 'objetos,', len(ch), 'choques')


ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
if __name__ == '__main__':
    im, keep, luces = pinta()
    im.save(f'{ROOT}/objetos/cima-fondo.png')
    print('luces del pueblo:', ';'.join(f'{round(x - W / 2)},{round(y - H)},22,#ffc070,4' for x, y in luces))
    if '--mapa' in sys.argv: mapa(keep)
