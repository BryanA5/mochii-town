"""El teleferico (estacion, poste, silla, rueda) y los objetos de la cima. Uso: python telesilla.py <carpeta>
Los objetos del mapa se apoyan en la ultima fila (centro de abajo)."""
import os, sys
import numpy as np
from PIL import Image
from iso import Iso, MATS, curva
from arte3 import Art
from pista import texto

RUEDA = (30, 11)                 # medio ancho y medio alto de la rueda


def rueda(a, cx, cy, fase=0, sombra=True):
    rx, ry = RUEDA
    e = lambda k, dy=0: a.ell(cx, cy + dy, rx * k, ry * k)
    canto = (e(1, 5) | e(1, 3)) & ~e(1); a.fill(canto, 'acero', 3); a.setl(a.edge(e(1, 5) & canto, 'b'), 5)
    a.setl(canto & (a.xs < cx - rx * .35), 2); a.setl(canto & (a.xs > cx + rx * .5), 4)
    aro = e(1) & ~e(.76); a.fill(aro, 'acero', 1); a.setl(aro & ~e(.93), 0); a.setl(aro & e(.8), 3)
    hueco = e(.76); a.fill(hueco, 'acero', 5)
    for k in range(6):
        t = fase + k * np.pi / 3
        r = a.line([(cx, cy), (cx + rx * .8 * np.cos(t), cy + ry * .8 * np.sin(t))], 3)
        a.fill(r & hueco, 'rojo', 2); a.setl(a.edge(r, 't') & hueco, 1)
    h = a.ell(cx, cy - 1, 6, 3.4); a.fill(h, 'acero', 2); a.setl(a.ell(cx - 1, cy - 2, 3.4, 1.7), 0)


def nieve(a, x, y, rx, ry):
    s = a.ell(x, y, rx, ry); a.fill(s, 'nv', 1); a.setl(a.edge(s, 't') | (s & a.ell(x - rx * .2, y - ry * .5, rx * .6, ry * .5)), 0); a.setl(a.edge(s, 'b'), 3)
    return s


def columna(a, cx, y0, y1, r=6):
    m = a.rect(cx - r, y0, cx + r, y1); a.fill(m, 'acero', 2)
    a.setl(a.rect(cx - r + 1, y0, cx - r + 3, y1), 0); a.setl(a.rect(cx + r - 4, y0, cx + r - 1, y1), 3); a.setl(a.rect(cx + r - 1, y0, cx + r, y1), 4)
    return m


def estacion():
    """pie de concreto, columna, motor y rueda. La rueda queda centrada a 104 px de la base"""
    a = Art(110, 140, MATS); cx, by = 55, 134
    b = a.rrect(cx - 17, by - 13, cx + 17, by + 2, 3); a.fill(b, 'roca', 1); a.setl(a.rect(0, by - 13, 110, by - 9) & b, 0)
    a.setl(a.rect(cx + 8, by - 9, 110, by + 2) & b, 2); a.setl(a.edge(b, 'b'), 3)
    columna(a, cx, by - 100, by - 9)
    for y in (by - 88, by - 60, by - 24):
        q = a.rect(cx - 8, y, cx + 8, y + 4); a.fill(q, 'acero', 1); a.setl(a.edge(q, 'b'), 4); a.setl(a.rect(cx + 4, y, cx + 8, y + 4), 3)
    # franja de seguridad
    q = a.rect(cx - 6, by - 52, cx + 6, by - 36); a.fill(q, 'amarillo', 2)
    a.fill(q & (((a.xs + a.ys) // 4) % 2 == 0), 'negro', 2); a.lvl(a.rect(cx + 3, by - 52, cx + 6, by - 36), 1)
    # motor
    m = a.rrect(cx + 5, by - 34, cx + 27, by - 12, 3); a.fill(m, 'verde', 2); a.setl(m & (a.ys < by - 30), 1); a.setl(m & (a.xs > cx + 21), 3); a.setl(a.edge(m, 'b'), 4)
    for y in (by - 27, by - 24, by - 21): a.setl(a.rect(cx + 9, y, cx + 19, y + 1), 4)
    a.fill(a.ell(cx + 23, by - 18, 2, 2), 'rojo', 1)
    nieve(a, cx + 16, by - 35, 11, 4)
    rueda(a, cx, by - 104)
    nieve(a, cx, by - 109, 8, 3.5)
    nieve(a, cx - 16, by, 11, 4); nieve(a, cx + 14, by + 1, 13, 4)
    return a.img()


def poste(alto=118):
    """poste intermedio con travesano y poleas. Las poleas quedan a +-24 px del centro, a `alto` px de la base"""
    a = Art(90, alto + 30, MATS); cx, by = 45, alto + 24
    b = a.rrect(cx - 12, by - 9, cx + 12, by + 2, 3); a.fill(b, 'roca', 1); a.setl(a.rect(0, by - 9, 90, by - 6) & b, 0); a.setl(a.edge(b, 'b'), 3)
    columna(a, cx, by - alto - 8, by - 6, 5)
    for k in range(by - alto + 26, by - 16, 9):              # peldanos
        a.fill(a.rect(cx + 5, k, cx + 9, k + 2), 'acero', 3)
    t = a.rect(cx - 28, by - alto - 8, cx + 28, by - alto - 2); a.fill(t, 'acero', 2); a.setl(a.edge(t, 't'), 0); a.setl(a.edge(t, 'b'), 4)
    for s in (-24, 24):
        for dx in (-5, 5):
            q = a.ell(cx + s + dx, by - alto + 1, 4.4, 4.4); a.fill(q, 'negro', 2); a.setl(a.ell(cx + s + dx - .6, by - alto + .4, 2, 2), 0)
    for s in (-18, 16): nieve(a, cx + s, by - alto - 9, 9, 3)
    nieve(a, cx, by - alto - 10, 7, 3.4); nieve(a, cx - 9, by + 1, 8, 3); nieve(a, cx + 10, by + 1, 9, 3)
    return a.img()


SILLA = (72, 104)                # lienzo; el cable pasa por (36, 4) y el asiento por la fila 86


def silla():
    """silla doble colgada. Lienzo SILLA: el cable pasa por (36, 4); los pies del jugador (pose sentado) van en (36, 97)"""
    w, h = SILLA; at, fr = Art(w, h, MATS), Art(w, h, MATS); cx = 36
    g = at.rect(cx - 5, 1, cx + 5, 7); at.fill(g, 'negro', 1); at.setl(at.edge(g, 't'), 0)
    for sx in (-1, 1):                                       # horquilla: baja abierta y termina en el respaldo
        p = at.line([(cx + sx * 1, 6), (cx + sx * 4, 16), (cx + sx * 25, 26), (cx + sx * 26, 84)], 3); at.fill(p, 'acero', 2)
        at.setl(at.edge(p, 'l') | at.edge(p, 't'), 0); at.setl(at.edge(p, 'r'), 4)
    r = at.rrect(cx - 25, 56, cx + 25, 82, 4); at.fill(r, 'rojo', 2)
    at.setl(at.rect(0, 56, w, 59) & r, 0); at.setl(at.rect(0, 78, w, 82) & r, 3)
    for x in (cx - 9, cx + 8): at.setl(at.rect(x, 59, x + 1, 80) & r, 4)
    for x0, x1 in ((cx - 23, cx - 11), (cx - 7, cx + 6), (cx + 11, cx + 23)): at.setl(at.rect(x0, 60, x1, 63) & r, 1)
    s = at.poly([(cx - 24, 81), (cx + 24, 81), (cx + 28, 90), (cx - 28, 90)]); at.fill(s, 'rojo', 1); at.setl(at.rect(0, 81, w, 83) & s, 3); at.setl(at.rect(0, 88, w, 91) & s, 0)
    for x in (cx - 9, cx + 9): at.setl(at.line([(x, 82), (x + (1 if x > cx else -1), 90)]) & s, 3)
    f = at.rect(cx - 28, 91, cx + 29, 94); at.fill(f, 'rojo', 4)
    for sx in (-1, 1):                                       # apoyabrazos, delante del jugador
        q = fr.line([(cx + sx * 26, 72), (cx + sx * 28, 73), (cx + sx * 28, 90)], 3); fr.fill(q, 'acero', 1); fr.setl(fr.edge(q, 'r'), 4)
        q = fr.rrect(cx + sx * 27 - 4, 69, cx + sx * 27 + 4, 73, 1); fr.fill(q, 'negro', 1); fr.setl(fr.edge(q, 't'), 0)
    def full(a):
        im = Image.new('RGBA', (w, h)); ys, xs = np.nonzero(a.m); q = a.img(); im.paste(q, (int(xs.min()) - 1, int(ys.min()) - 1)); return im
    return full(at), full(fr)


def plataforma():
    a = Art(150, 74, MATS)
    f = a.rrect(4, 40, 144, 66, 7); a.fill(f, 'mad', 4)
    t = a.rrect(4, 6, 144, 58, 7); a.fill(t, 'mad', 2)
    for i, x in enumerate(range(4, 144, 10)):
        a.setl(a.rect(x, 0, x + 1, 58) & t, 4); a.setl(a.rect(x + 1, 0, x + 2, 58) & t, 1)
        if i % 3 == 1: a.setl(a.rect(x + 2, 0, x + 10, 58) & t, 1); a.setl(a.rect(x + 9, 0, x + 10, 58) & t, 2)
        a.setl(a.rect(x, 58, x + 1, 67) & f, 5)
    a.grain(t, 3, horiz=False, dens=.12)
    a.setl(a.rect(0, 57, 150, 58) & t, 0)
    y = a.rect(12, 48, 136, 53) & t; a.fill(y, 'amarillo', 2); a.setl(a.rect(0, 48, 150, 49) & y, 1); a.fill(y & (((a.xs + a.ys) // 5) % 2 == 0), 'negro', 2)
    for x, yy, rx, ry in ((14, 9, 14, 5), (40, 7, 16, 3.6), (132, 9, 14, 5), (104, 7, 18, 3.4), (6, 34, 5, 9), (143, 40, 4, 10)): nieve(a, x, yy, rx, ry)
    return a.img()


def letrero(t1, t2, w=74, flecha=0, col='azul'):
    """letrero de madera con placa de color, texto y nieve arriba"""
    a = Art(w + 10, 70, MATS); cx = (w + 10) // 2
    for x in (cx - w // 2 + 10, cx + w // 2 - 13):
        m = a.rect(x, 20, x + 5, 67); a.fill(m, 'mad', 2); a.setl(a.rect(x, 20, x + 1, 67), 1); a.setl(a.rect(x + 3, 20, x + 5, 67), 4)
    b = a.rrect(5, 8, w + 5, 44, 3); a.fill(b, 'madc', 2); a.setl(a.edge(b, 't'), 0); a.setl(a.rect(0, 41, 200, 44) & b, 4)
    p = a.rrect(8, 11, w + 2, 40, 2); a.fill(p, col, 3); a.setl(a.edge(p, 't'), 4); a.setl(a.edge(p, 'b'), 2)
    y = 14
    for i, t in enumerate((t1, t2)):
        if not t: continue
        T = texto(t, 11 if i == 0 else 9); h, ww = T.shape
        x0 = cx - ww // 2 - (5 * flecha if i else 0)
        for yy, xx in zip(*np.nonzero(T)): a.fill(a.pix([(x0 + xx, y + yy)]), 'nv' if i == 0 else 'amarillo', 0)
        if flecha and i:
            f = flecha; p0 = x0 + ww + 4 if f > 0 else x0 - 5; q = a.line([(p0, y + h // 2), (p0 + 7 * f, y + h // 2)], 2) | a.line([(p0 + 4 * f, y + h // 2 - 3), (p0 + 7 * f, y + h // 2), (p0 + 4 * f, y + h // 2 + 3)], 1)
            a.fill(q, 'amarillo', 0)
        y += h + 4
    s = a.rect(4, 5, w + 6, 10); a.fill(s, 'nv', 1); a.setl(a.rect(0, 5, 200, 7), 0)
    for x, rx in ((14, 12), (34, 10), (w - 14, 14), (w - 36, 9)): nieve(a, x, 6, rx, 4)
    for x in range(6, w + 4, 7):
        if (x * 7) % 5 < 3: a.fill(a.rect(x, 10, x + 4, 12 + (x % 3)), 'nv', 2)
    for x in (cx - w // 2 + 12, cx + w // 2 - 11): nieve(a, x, 66, 7, 3)
    return a.img()


def cartel_carrera(n):
    """cartel del puesto de n jugadores: el numero y n trineos de color"""
    a = Art(56, 74, MATS); cx = 28
    m = a.rect(cx - 3, 36, cx + 3, 70); a.fill(m, 'mad', 2); a.setl(a.rect(cx - 3, 36, cx - 2, 70), 1); a.setl(a.rect(cx + 1, 36, cx + 3, 70), 4)
    b = a.rrect(5, 9, 51, 47, 5); a.fill(b, 'madc', 2); a.setl(a.edge(b, 't'), 0); a.setl(a.rect(0, 44, 99, 47) & b, 4)
    p = a.rrect(8, 12, 48, 43, 3); a.fill(p, 'azul', 4); a.setl(a.edge(p, 'b'), 3)
    T = texto(str(n), 20); h, w = T.shape
    for yy, xx in zip(*np.nonzero(T)):
        a.fill(a.pix([(cx - w // 2 + xx, 14 + yy)]), 'nv', 0 if yy < h * .55 else 1)
    cols = ['rojo', 'azul', 'verde', 'amarillo']
    for i in range(n):
        x = cx - (n * 9) // 2 + i * 9 + 1
        q = a.rrect(x, 33, x + 8, 39, 2); a.fill(q, cols[i], 1 if i == 1 else 2); a.setl(a.rect(x, 33, x + 8, 34) & q, 0 if i == 1 else 1)
        a.fill(a.rect(x, 40, x + 8, 41), 'nv', 1)
    a.fill(a.rect(5, 6, 51, 10), 'nv', 1)
    for x, rx in ((14, 11), (30, 9), (44, 10)): nieve(a, x, 7, rx, 4)
    nieve(a, cx, 69, 8, 3.4)
    return a.img()


def caseta():
    """caseta de los trineos: techo con nieve, ventana de atencion y trineos apoyados"""
    a = Art(130, 130, MATS)
    # pared
    p = a.rect(22, 58, 108, 122); a.fill(p, 'mad', 2)
    for y in range(58, 122, 8): a.setl(a.rect(22, y, 108, y + 1), 4); a.setl(a.rect(22, y + 1, 108, y + 2), 1)
    a.grain(p, 5, dens=.18); a.lvl(a.rect(98, 58, 108, 122), 1); a.lvl(a.rect(22, 58, 108, 64), 1)
    for x in (22, 102):
        q = a.rect(x, 56, x + 6, 122); a.fill(q, 'mado', 2); a.setl(a.rect(x, 56, x + 1, 122), 1); a.setl(a.rect(x + 4, 56, x + 6, 122), 3)
    # ventana de atencion con luz y toldo
    v = a.rect(36, 72, 94, 96); a.fill(v, 'amarillo', 1); a.setl(a.rect(36, 72, 94, 76), 3); a.setl(a.rect(36, 90, 94, 96), 2)
    for x, c in ((42, 'rojo'), (56, 'azul'), (70, 'verde'), (84, 'amarillo')):   # trineos colgados adentro
        q = a.rrect(x, 78, x + 7, 94, 3); a.fill(q, c, 3); a.setl(a.rect(x + 1, 79, x + 2, 93), 2)
    fr = a.rect(33, 69, 97, 99) & ~a.rect(36, 72, 94, 96); a.fill(fr, 'madc', 2); a.setl(a.edge(fr, 't'), 0)
    m = a.rect(30, 96, 100, 102); a.fill(m, 'madc', 1); a.setl(a.rect(30, 100, 100, 102), 4); a.setl(a.rect(30, 96, 100, 97), 0)
    for i, x in enumerate(range(32, 98, 11)):                # toldo
        q = a.poly([(x, 62), (x + 10, 62), (x + 11, 72), (x - 1, 72)]) | a.ell(x + 5, 72, 5.6, 3.6); a.fill(q, 'rojo' if i % 2 == 0 else 'nv', 2 if i % 2 == 0 else 1)
        a.setl(q & (a.ys > 71), 3 if i % 2 == 0 else 2)
    # techo a dos aguas visto de frente, cargado de nieve
    te = a.poly([(8, 60), (65, 18), (122, 60), (116, 66), (65, 30), (14, 66)]); a.fill(te, 'mado', 2); a.setl(a.edge(te, 'b'), 4)
    fr = a.poly([(20, 60), (65, 29), (110, 60)]) & ~te; a.fill(fr, 'mad', 3); a.grain(fr, 8, dens=.25)
    c = a.ell(65, 48, 9, 8); a.fill(c, 'madc', 1); a.fill(a.ell(65, 48, 7, 6), 'azul', 3)
    for d in ((58, 48, 72, 48), (65, 42, 65, 54), (60, 44, 70, 52), (60, 52, 70, 44)): a.fill(a.line([d[:2], d[2:]]), 'nv', 0)
    pts = curva([(6, 58), (20, 42), (42, 24), (65, 9), (88, 24), (110, 42), (124, 58), (117, 63), (106, 54), (88, 40), (65, 25), (42, 41), (24, 55), (12, 63), (6, 58)], 5)
    s = a.poly(pts); a.fill(s, 'nv', 1)
    a.setl(s & a.poly([(65, 9), (124, 58), (117, 63), (65, 25)]), 2); a.setl(a.edge(s, 't'), 0); a.setl(a.edge(s, 'b'), 3)
    for x, y, r in ((12, 62, 6), (118, 62, 6), (36, 44, 6), (94, 44, 6)): nieve(a, x, y, r, 4.5)
    for x, rx in ((26, 14), (60, 18), (100, 15)): nieve(a, x, 122, rx, 4)
    return a.img()


def monton():
    """trineos apilados en la nieve (con los de la carrera)"""
    from trineo import trineo
    W = Image.new('RGBA', (150, 130))
    for c, x, y in (('azul', 26, 0), ('amarillo', 4, 8), ('rojo', 14, -6)):
        for im in trineo(c): W.alpha_composite(im.crop((38, 50, 128, 124)), (x, y + 30))
    return W.crop(W.getbbox())


def main(out):
    os.makedirs(out, exist_ok=True)
    S = lambda im, n: im.crop(im.getbbox()).save(f'{out}/{n}.png')
    S(estacion(), 'telesilla'); S(poste(), 'telesilla-poste'); S(plataforma(), 'telesilla-plataforma')
    at, fr = silla(); at.save(f'{out}/silla-atras.png'); fr.save(f'{out}/silla-frente.png')
    for k in range(4):
        a = Art(70, 40, MATS); rueda(a, 35, 16, k * np.pi / 12); nieve(a, 35, 11, 8, 3.5)
        im = Image.new('RGBA', (70, 40)); ys, xs = np.nonzero(a.m); im.paste(a.img(), (int(xs.min()) - 1, int(ys.min()) - 1)); im.save(f'{out}/rueda-{k + 1}.png')
    S(letrero('CIMA', 'Trineos', 70, -1, 'rojo'), 'letrero-cima'); S(letrero('PUEBLO', 'Bajar', 78, 1, 'azul'), 'letrero-pueblo')
    for n in range(1, 5): S(cartel_carrera(n), f'cartel-carrera-{n}')
    S(caseta(), 'caseta-trineos'); S(monton(), 'trineos-apilados')


if __name__ == '__main__':
    main(sys.argv[1])
