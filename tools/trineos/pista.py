"""Lo que hay en la pista: rocas, troncos con su rampa de nieve, monticulos, hielo, salida, meta, postes y banderines.
Todo sigue la diagonal 2:1 (iso.py). Cada PNG trae su punto de apoyo en piezas.json: el pixel que va en el punto (u, v) de la pista."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from iso import Iso, curva

CARRIL = 36                      # separacion entre carriles (en v)
ANCHO = 2 * CARRIL + 6           # medio ancho de la pista
P = {}


def guarda(out, n, im, x0, y0, **k):
    bb = im.getbbox(); im = im.crop(bb)
    im.save(f'{out}/{n}.png'); P[n] = {'ax': x0 - bb[0], 'ay': y0 - bb[1], 'w': im.width, 'h': im.height, **k}


def blob(a, cx, cy, rx, ry, seed, n=9, amp=.16, giro=0):
    rs = np.random.RandomState(seed); pts = []
    for i in range(n):
        t = 2 * np.pi * i / n + giro; r = 1 + rs.uniform(-amp, amp)
        pts.append((cx + np.cos(t) * rx * r, cy + np.sin(t) * ry * r))
    pts = curva(pts + pts[:2], 5)[5:-1]
    return a.poly(pts)


# ------------------------------------------------ rocas
def roca(seed, w, h):
    a = Iso(80, 70, 40, 52)
    rs = np.random.RandomState(seed)
    c = (40, 52)
    base = [(c[0] - w * .56, c[1] + 1), (c[0] - w * .5, c[1] - h * .3), (c[0] - w * .26, c[1] - h * .8), (c[0] + w * .04, c[1] - h),
            (c[0] + w * .34, c[1] - h * .52), (c[0] + w * .58, c[1] - 1), (c[0] + w * .28, c[1] + 7), (c[0] - w * .3, c[1] + 7)]
    base = [(x + rs.uniform(-2, 2), y + rs.uniform(-2, 2)) for x, y in base]
    m = a.fill(a.poly(base), 'roca', 2)
    pk = (c[0] - w * .06 + rs.uniform(-3, 3), c[1] - h * .5)           # arista donde se juntan las caras
    a.setl(m & a.poly([base[1], base[2], base[3], pk]), 1)
    a.setl(m & a.poly([base[3], base[4], base[5], base[6], pk]), 3)
    a.setl(m & a.poly([base[4], base[5], base[6], (pk[0] + w * .22, pk[1] + h * .2)]), 4)
    a.setl(m & a.poly([base[0], base[7], (pk[0] - w * .15, pk[1] + h * .25)]), 3)
    a.setl(a.line([base[2], pk, base[6]]) & m, 3)
    a.setl(a.line([(base[1][0] + 2, base[1][1] + 1), (pk[0] - 1, pk[1] - 1)]) & m, 0)
    a.setl(a.line([(pk[0] + 3, pk[1] + 3), (pk[0] + 7, pk[1] + 5), (pk[0] + 8, pk[1] + 9)]) & m, 5)
    # nieve arriba y al pie
    s = blob(a, c[0] - w * .02, c[1] - h * .92, w * .33, h * .24, seed + 5, 9, .22) & (a.ys < c[1] - h * .55)
    a.fill(s, 'nv', 1); a.setl(a.edge(s, 't') | (s & (a.ys < c[1] - h * 1.02)), 0); a.setl(a.edge(s, 'b'), 3)
    f = (blob(a, c[0] - w * .3, c[1] + 6, w * .2, 3.4, seed + 9) | blob(a, c[0] + w * .25, c[1] + 6, w * .22, 3, seed + 11))
    a.fill(f, 'nv', 1); a.setl(a.edge(f, 't'), 0); a.setl(a.edge(f, 'b'), 2)
    return a.full(), c


# ------------------------------------------------ tronco
R = 8


def tronco(seed):
    L = ANCHO + 5
    x0, y0 = L + 14, L // 2 + 24
    a = Iso(2 * L + 34, L + 50, x0, y0)
    rs = np.random.RandomState(seed)
    # cilindro a lo largo de v: para cada columna de v, un circulo aplastado
    for i, (off, lv) in enumerate([(0, 4), (1.6, 3), (4, 2), (8, 1), (11.5, 0), (13.6, 1)]):
        m = a.ipoly([(0, -L, off - 0.5), (0, L, off - 0.5), (0, L, 2 * R), (0, -L, 2 * R)])
        a.fill(m, 'mado' if i < 2 else 'mad', [3, 2, 3, 2, 1, 2][i])
    body = a.solid().copy()
    # corteza: vetas cortas a lo largo del tronco, en racimos
    for _ in range(46):
        v0 = rs.uniform(-L, L - 12); z = rs.uniform(1.5, 14); n = rs.randint(6, 20)
        a.lvl(a.iline([(0, v0, z), (0, v0 + n, z)]) & body, rs.choice([1, 1, -1]))
    for _ in range(4):                                   # nudos
        v = rs.uniform(-L + 14, L - 14); x, y = a.p(0, v, 7)
        a.setl(a.ell(x, y, 4, 3) & body, 3); a.setl(a.ell(x, y, 2, 1.4) & body, 5)
    # corte con anillos (cara que mira abajo a la izquierda)
    cx, cy = a.p(0, -L, R); q = a.ell(cx, cy, 7.6, 9.4); a.fill(q, 'corte', 1)
    for r, l in ((.98, 4), (.84, 1), (.62, 2), (.5, 1), (.3, 2), (.16, 3)):
        a.setl(a.ell(cx, cy, 7.6 * r, 9.4 * r), l)
    a.setl(a.line([(cx, cy), (cx + 4, cy - 4)]), 3)
    # rama corta
    bx, by = a.p(0, -L + 26, 14)
    b = a.line([(bx, by + 1), (bx - 4, by - 7)], 4); a.fill(b, 'mad', 2); a.setl(a.edge(b, 'l'), 1); a.setl(a.edge(b, 'r'), 4)
    t = a.ell(bx - 4, by - 8, 2.6, 1.8); a.fill(t, 'corte', 1)
    # nieve encima, a tramos
    v = -L + 40
    while v < L - 8:
        n = rs.randint(16, 34); m = np.zeros_like(body)
        for k in range(n):
            x, y = a.p(0, v + k, 2 * R)
            hh = 3 + 2.2 * np.sin(np.pi * k / n) + .9 * np.sin(k * .9 + v)
            m |= a.rect(int(x), int(y) - 2, int(x) + 1, int(round(y + hh * np.sin(np.pi * min(1, (k + 2) / 6) / 2))))
        a.fill(m, 'nv', 1); a.setl(a.edge(m, 't'), 0); a.setl(a.edge(m, 'b'), 3)
        v += n + rs.randint(8, 22)
    return a.full(), (x0, y0)


def rampa():
    """nieve amontonada que sube hasta el tronco y baja al otro lado (un carril)"""
    a = Iso(130, 100, 62, 56); V = 16
    perfil = [(-44, 0), (-34, 3), (-22, 8), (-10, 14), (-2, 18), (5, 18), (11, 12), (17, 0)]
    pr = curva(perfil, 4)
    for (u0, z0), (u1, z1) in zip(pr, pr[1:]):             # lado de abajo (sombra)
        m = a.ipoly([(u0, -V, 0), (u1, -V, 0), (u1, -V, z1), (u0, -V, z0)]); a.fill(m, 'nv', 3)
    for (u0, z0), (u1, z1) in zip(pr, pr[1:]):
        m = a.ipoly([(u0, -V, z0), (u1, -V, z1), (u1, V, z1), (u0, V, z0)])
        a.fill(m, 'nv', 0 if u0 < -26 else 1 if u0 < 0 else 0 if u0 < 5 else 2)
    m = a.solid()
    a.setl(a.iline([(u, -V, z) for u, z in pr]) & m, 0)                          # canto iluminado
    a.setl(a.iline([(u, -V, z * .45) for u, z in pr if -30 < u < 12], 2) & m, 4)
    for u0 in (-30, -20, -10):                             # flechas azules: por aqui se pasa
        z = np.interp(u0, [p[0] for p in perfil], [p[1] for p in perfil])
        zz = np.interp(u0 - 6, [p[0] for p in perfil], [p[1] for p in perfil])
        f = a.iline([(u0 - 6, -9, zz), (u0, 0, z), (u0 - 6, 9, zz)], 3); a.fill(f & m, 'azul', 1)
    return a.full(), (62, 56)


def bandera(col):
    a = Iso(30, 50, 8, 44)
    m = a.rect(7, 14, 9, 45); a.fill(m, 'mad', 2); a.setl(a.rect(8, 14, 9, 45), 4)
    f = a.poly([(9, 15), (22, 18), (20, 22), (23, 27), (9, 25)]); a.fill(f, col, 2)
    a.setl(a.poly([(9, 15), (22, 18), (21, 20), (9, 18)]) & f, 1); a.setl(a.rect(14, 15, 16, 28) & f, 3)
    s = a.ell(8, 45, 5.5, 2.6); a.fill(s, 'nv', 1); a.setl(a.edge(s, 'b'), 3)
    return a.full(), (8, 45)


def monticulo(seed):
    a = Iso(90, 70, 45, 42)
    rs = np.random.RandomState(seed); V = 15
    for k in range(-V, V + 1):
        e = np.sqrt(max(0, 1 - (k / (V + 1)) ** 4)); r = 11 * e; zt = 10 * e + .8 * np.sin(k * .5 + seed)
        prof = [(r * np.cos(t), max(0, zt * np.sin(t))) for t in np.linspace(np.pi, 0, 14)]
        pts = [a.p(u, k, z) for u, z in prof]
        m = a.poly([tuple(np.round(q).astype(int)) for q in pts]); a.fill(m, 'nv', 1)
    m = a.solid().copy()
    # luz arriba, sombra pista abajo
    for k in range(-V, V + 1):
        e = np.sqrt(max(0, 1 - (k / (V + 1)) ** 4))
        for lo, hi, l in ((.62, .8, 2), (.8, 1.01, 3)):
            t0, t1 = np.pi * (1 - lo), np.pi * (1 - hi)
            seg = [a.p(11 * e * np.cos(t), k, 10 * e * np.sin(t)) for t in np.linspace(t0, t1, 5)]
            a.setl(a.line([tuple(np.round(q).astype(int)) for q in seg], 2) & m, l)
        x, y = a.p(-3 * e, k, 10 * e); a.setl(a.pix([(x, y), (x, y + 1)]) & m, 0)
    a.setl(a.edge(m, 'b'), 4)
    return a.full(), (45, 42)


def hielo(seed):
    a = Iso(180, 110, 70, 40)
    rs = np.random.RandomState(seed); U = 46; V = 13
    top, bot = [], []
    for i in range(9):
        t = i / 8; u = -U + 2 * U * t; e = max(.0, 1 - abs(2 * t - 1) ** 3.4)
        top.append((u, V * e * rs.uniform(.86, 1.1))); bot.append((u, -V * e * rs.uniform(.86, 1.1)))
    ring = curva(top, 5) + curva(bot[::-1], 5)
    m = a.ipoly([(u, v, 0) for u, v in ring]); a.fill(m, 'hielo', 2)
    ins = a.ipoly([(u, v, -2) for u, v in ring]) & m
    a.setl(m & ~ins, 4)                                    # borde de arriba hundido
    for u0, w, l in ((-34, 5, 1), (-22, 2, 0), (-6, 9, 1), (8, 3, 0), (24, 5, 1), (34, 2, 0)):
        a.setl(a.ipoly([(u0 - 8, -V - 3, 0), (u0 - 8 + w, -V - 3, 0), (u0 + 8 + w, V + 3, 0), (u0 + 8, V + 3, 0)]) & ins, l)
    a.setl(a.iline([(-14, -5, 0), (-4, 0, 0), (0, -6, 0)]) & ins, 3); a.setl(a.iline([(18, 6, 0), (26, 2, 0), (34, 5, 0)]) & ins, 3)
    im = a.full()
    # orilla de nieve abajo
    return im, (70, 40)


# ------------------------------------------------ carteles con texto en la diagonal
def fuente(n):
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', n)


def texto(t, n):
    f = fuente(n); b = f.getbbox(t); im = Image.new('L', (b[2] + 2, b[3] + 2)); d = ImageDraw.Draw(im); d.fontmode = '1'
    d.text((0, 0), t, font=f, fill=255); return np.asarray(im.crop(im.getbbox())) > 0


def arco(col, txt, n, alto, letra, ajedrez=False):
    V = ANCHO + 10; x0, y0 = V + 20, V // 2 + alto + 46
    at, fr = Iso(2 * V + 44, V + alto + 70, x0, y0), Iso(2 * V + 44, V + alto + 70, x0, y0)

    def poste(a, v):
        x, y = map(int, np.round(a.p(0, v)))
        m = a.rect(x - 3, y - alto - 28, x + 3, y + 2); a.fill(m, 'mad', 2)
        a.setl(a.rect(x - 3, 0, x - 1, a.h) & m, 1); a.setl(a.rect(x + 1, 0, x + 3, a.h) & m, 4)
        for yy in (y - alto - 22, y - alto + 1, y - 14):
            q = a.rect(x - 4, yy, x + 4, yy + 3); a.fill(q, 'corte', 2); a.setl(a.edge(q, 'b'), 4)
        c = a.ell(x, y - alto - 29, 5.5, 3.4); a.fill(c, 'nv', 1); a.setl(a.edge(c, 't'), 0); a.setl(a.edge(c, 'b'), 3)
        s = a.ell(x, y + 2, 8, 3.6); a.fill(s, 'nv', 1); a.setl(a.edge(s, 'b'), 3)
    poste(at, V)
    # tela: cuelga un poco al centro
    H = 25
    for k in range(-V + 3, V - 2):
        x, y = at.p(0, k); sag = 5 * (1 - (k / V) ** 2); y0b = int(round(y - alto - 22 + sag)); x = int(x)
        fold = np.sin((k + V) * .16)
        l = 3 if fold < -.9 else 1 if fold > .93 else 2
        m = fr.rect(x, y0b, x + 1, y0b + H); fr.fill(m, col, l)
        fr.fill(fr.rect(x, y0b, x + 1, y0b + 2), 'nv' if ajedrez else 'amarillo', 1)
        fr.fill(fr.rect(x, y0b + H - 2, x + 1, y0b + H), 'nv' if ajedrez else 'amarillo', 2)
        if ajedrez and abs(k) > V - 30:
            for j in range(0, H - 4, 4):
                fr.fill(fr.rect(x, y0b + 2 + j, x + 1, min(y0b + 6 + j, y0b + H - 2)), 'nv' if ((k + 400) // 5 + j // 4) % 2 else 'roca', 1 if ((k + 400) // 5 + j // 4) % 2 else 5)
    T = texto(txt, n); h, w = T.shape
    for sh, mat, l in ((1, col, 5), (0, letra, 1)):
        for tx in range(w):
            k = tx - w // 2; x, y = fr.p(0, k); sag = 5 * (1 - (k / V) ** 2)
            yy = int(round(y - alto - 22 + sag)) + (H - h) // 2
            for ty in range(h):
                if T[ty, tx] and 0 <= yy + ty + sh < fr.h:
                    fr.fill(fr.pix([(int(x) + sh, yy + ty + sh)]), mat, l if ty < h * .6 or mat == col else 2)
    poste(fr, -V)
    return at.full(), fr.full(), (x0, y0)


def poste_salida():
    a = Iso(70, 60, 30, 26)
    s = a.side(-17, 17, -2, 0, 7); a.fill(s, 'amarillo', 3); f = a.front(17, -2, 2, 0, 7); a.fill(f, 'amarillo', 4)
    t = a.top(-17, 17, -2, 2, 7); a.fill(t, 'amarillo', 1); a.setl(a.edge(t, 't'), 0)
    for u in (-10, 0, 10):
        q = a.ipoly([(u, -2, 0), (u + 4, -2, 0), (u + 4, -2, 7), (u, -2, 7)]); a.fill(q, 'rojo', 3)
        q = a.ipoly([(u, -2, 7), (u + 4, -2, 7), (u + 4, 2, 7), (u, 2, 7)]); a.fill(q, 'rojo', 1)
    return a.full(), (30, 26)


def banderines():
    """tramo de cuerda con banderines entre dos palos, a lo largo de la pista (64 px)"""
    a = Iso(110, 90, 20, 40)
    for u in (0,):
        x, y = map(int, a.p(u, 0)); m = a.rect(x - 1, y - 22, x + 1, y + 1); a.fill(m, 'mad', 2); a.setl(a.rect(x, y - 22, x + 1, y + 1), 4)
        c = a.ell(x, y - 22, 2.6, 2); a.fill(c, 'nv', 1)
        c = a.ell(x, y + 1, 5, 2.4); a.fill(c, 'nv', 1); a.setl(a.edge(c, 'b'), 3)
    for k in range(64):
        z = 20 - 7 * (1 - ((k - 32) / 32) ** 2); x, y = a.p(k, 0, z); a.fill(a.pix([(x, y)]), 'mado', 3)
    for i, col in enumerate(('rojo', 'amarillo', 'azul', 'verde')):
        k = 9 + i * 15; z = 20 - 7 * (1 - ((k - 32) / 32) ** 2); x, y = a.p(k, 0, z)
        f = a.poly([(x - 4, y - 1), (x + 4, y + 3), (x + 1, y + 11)]); a.fill(f, col, 2); a.setl(a.edge(f, 't'), 1); a.setl(a.edge(f, 'r'), 3)
    return a.full(), (20, 40)


def linea(meta):
    """raya de la salida (roja) o de la meta (cuadros), pintada en la nieve"""
    im = Image.new('RGBA', (2 * ANCHO + 30, ANCHO + 30)); x0, y0 = ANCHO + 4, ANCHO // 2 + 8; q = im.load()
    for y in range(im.height):
        for x in range(im.width):
            X, Y = x - x0, y - y0; u, v = X / 2 + Y, X / 2 - Y
            if abs(v) <= ANCHO - 1 and 0 <= u < (18 if meta else 6):
                if meta: q[x, y] = ((52, 52, 84) if (int(u // 6) + int((v + 300) // 9)) % 2 else (250, 252, 255)) + (255,)
                else: q[x, y] = ((232, 92, 84) if u < 4 else (200, 56, 66)) + (255,)
    return im, (x0, y0)


def sombra():
    a = Iso(120, 70, 50, 30); m = a.top(-28, 34, -11, 11); m |= a.top(-24, 38, -8, 8)
    im = Image.new('RGBA', (120, 70)); im.putdata([(60, 78, 140, 255) if v else (0, 0, 0, 0) for v in m.flatten()]); return im, (50, 30)


def chico(filas, col):
    im = Image.new('RGBA', (max(map(len, filas)), len(filas)))
    for y, f in enumerate(filas):
        for x, c in enumerate(f):
            if c in col: im.putpixel((x, y), col[c] + (255,))
    return im


def main(out):
    os.makedirs(out, exist_ok=True)
    for i, (s, w, h) in enumerate(((3, 32, 24), (8, 36, 28), (15, 28, 30))):
        im, c = roca(s, w, h); guarda(out, f'roca-{i + 1}', im, *c)
    im, c = tronco(4); guarda(out, 'tronco', im, *c)
    im, c = rampa(); guarda(out, 'rampa', im, *c)
    for col in ('rojo', 'azul'):
        im, c = bandera(col); guarda(out, f'bandera-{col}', im, *c)
    for i in (1, 2):
        im, c = monticulo(i); guarda(out, f'monticulo-{i}', im, *c)
        im, c = hielo(i * 7); guarda(out, f'hielo-{i}', im, *c)
    for n, col, t, tam, aj, le in (('salida', 'rojo', 'CARRERA DE TRINEOS', 13, False, 'amarillo'), ('meta', 'azul', 'META', 18, True, 'nv')):
        a, f, c = arco(col, t, tam, 66, le, aj); guarda(out, f'{n}-atras', a, *c); guarda(out, f'{n}-frente', f, *c)
    im, c = poste_salida(); guarda(out, 'poste-salida', im, *c)
    im, c = banderines(); guarda(out, 'banderines', im, *c)
    for n, me in (('linea-salida', 0), ('linea-meta', 1)):
        im, c = linea(me); guarda(out, n, im, *c)
    im, c = sombra(); guarda(out, 'sombra-trineo', im, *c)
    e = {'o': (136, 82, 46), 'y': (250, 210, 92), 'w': (255, 244, 196)}
    chico(['...o...', '..oyo..', 'oooyooo', 'oywyyyo', '.oyyyo.', 'oyyoyyo', 'ooo.ooo'], e).save(f'{out}/estrella.png')
    f = {'o': (72, 46, 52), 'k': (52, 52, 84), 'w': (250, 252, 255), 'm': (176, 106, 58), 'r': (232, 92, 84), 'd': (200, 56, 66)}
    chico(['oo........', 'omwwkkwwk.', 'omwwkkwwko', 'omkkwwkkwo', 'omkkwwkkwo', 'omwwkkwwko', 'ommmmmmmo.', 'om........', 'om........', 'om........', 'om........', 'oo........'], f).save(f'{out}/icono-meta.png')
    chico(['oo........', 'omrrrr....', 'omrrrrrr..', 'omrrrrrrr.', 'omddrrrr..', 'omdddd....', 'omo.......', 'om........', 'om........', 'om........', 'om........', 'oo........'], f).save(f'{out}/icono-salida.png')
    json.dump(P, open(f'{out}/piezas.json', 'w'), indent=1)
    if len(sys.argv) > 2:                                  # el juego los lee de aqui (client/src/trineos.gen.ts)
        filas = [f"  '{n}': [{p['ax']}, {p['ay']}]," for n, p in P.items()]
        open(sys.argv[2], 'w', encoding='utf8', newline='').write('// Generado por tools/trineos/pista.py: el pixel de cada dibujo que va en su punto de la pista.\nexport const PIECES: Record<string, [x: number, y: number]> = {\n' + '\n'.join(filas) + '\n};\n')


if __name__ == '__main__':
    main(sys.argv[1])
