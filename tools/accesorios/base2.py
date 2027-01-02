"""Ayuda para dibujar accesorios con formas: se dibujan 8 veces más grandes, sin bordes suaves, y cada píxel queda lleno o vacío.
Las medidas son las de parado.png (80x80); se puede salir 24 px a los lados y 28 arriba. Tonos del color 1: a contorno, b claro, c medio,
d sombra, e sombra honda. En mayúscula (A B C D E), los del color 2. Con '#rrggbb', un color fijo."""
import json, math, os, re
import numpy as np
from PIL import Image, ImageDraw
K, PX, PY = 8, 24, 28
GR = {'a': 0x36, 'b': 0xff, 'c': 0xd8, 'd': 0xb0, 'e': 0x80, 'z': 0x5c}


def E(cx, cy, rx, ry, rot=0):
    t = np.linspace(0, 2 * math.pi, 72); r = math.radians(rot)
    return [[(cx + rx * math.cos(q) * math.cos(r) - ry * math.sin(q) * math.sin(r), cy + rx * math.cos(q) * math.sin(r) + ry * math.sin(q) * math.cos(r)) for q in t]]


def P(*pts): return [list(pts)]


def C(*pts, n=10):
    """Una forma de borde curvo que pasa por esos puntos (Catmull-Rom cerrada)."""
    out, m = [], len(pts)
    for i in range(m):
        p0, p1, p2, p3 = (np.array(pts[(i + k) % m], float) for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)))
    return [out]


def mirror(shape, cx): return [[(2 * cx - x, y) for x, y in s] for s in shape]


class Dib:
    def __init__(s, esc=1):  # esc: achica las formas y líneas hacia el centro de la espalda (41, 46)
        s.t = np.full((128, 128), '', dtype=object); s.esc = esc

    def at(s, x, y): return 41 + (x - 41) * s.esc, 46 + (y - 46) * s.esc

    def mask(s, shape):
        im = Image.new('L', (128 * K, 128 * K)); d = ImageDraw.Draw(im)
        for p in shape: d.polygon([((x + PX) * K, (y + PY) * K) for x, y in (s.at(*q) for q in p)], fill=255)
        return (np.array(im) > 0).reshape(128, K, 128, K).sum((1, 3)) >= K * K * .5

    def f(s, shape, tono='b', sombra=None, linea='a', rim=2, luz=None, menos=None, lado=1, solo=None):
        """sombra: borde de ese tono abajo y al lado (lado=-1: a la izquierda). menos: forma que se le quita. solo: solo sobre lo ya dibujado."""
        m = s.mask(shape) if isinstance(shape, list) else shape
        if menos is not None: m = m & ~s.mask(menos)
        if solo is not None: m = m & solo
        s.t[m] = tono
        if sombra: s.t[m & ~_shift(m, -rim * lado, -rim)] = sombra
        if luz: s.t[m & ~_shift(m, rim * lado, rim)] = luz
        if linea: s.t[m & ~_in(m)] = linea
        s.m = m
        return s

    def px(s, tono, *pts):
        for x, y in pts: s.t[y + PY, x + PX] = tono
        return s

    def ln(s, tono, *pts, dentro=True):
        """Línea de 1 px. dentro: solo sobre lo ya dibujado, sin pisar contornos."""
        pts = [s.at(*q) for q in pts] if s.esc != 1 else pts
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(int(n * 2) + 1):
                x, y = round(x0 + (x1 - x0) * i / (n * 2)) + PX, round(y0 + (y1 - y0) * i / (n * 2)) + PY
                if 0 <= x < 128 and 0 <= y < 128 and (not dentro or s.t[y, x] not in ('', 'a', 'A')): s.t[y, x] = tono
        return s

    def borra(s, shape): s.t[s.mask(shape)] = ''; return s

    def contorno(s, tono='a'):
        """Pone el contorno solo en el borde de afuera de todo lo dibujado."""
        m = s.t != ''; s.t[m & ~_in(m)] = tono; return s

    def asc(s, x0, y0, rows, pal={}):
        """Píxeles uno por uno: '.' no toca nada, ' ' tampoco."""
        for y, r in enumerate(rows.strip('\n').split('\n')):
            for x, ch in enumerate(r):
                if ch not in '. ': s.t[y0 + y + PY, x0 + x + PX] = pal.get(ch, ch)
        return s

    def espejo(s, cx):
        """Copia lo dibujado al otro lado del eje vertical cx."""
        o = s.t.copy()
        for y, x in zip(*np.nonzero(s.t != '')):
            X = int(round(2 * (cx + PX) - x - 1))
            if 0 <= X < 128 and o[y, X] == '': o[y, X] = s.t[y, x]
        s.t = o
        return s

    def mueve(s, dx, dy):
        o = np.full((128, 128), '', dtype=object)
        for y, x in zip(*np.nonzero(s.t != '')):
            if 0 <= y + dy < 128 and 0 <= x + dx < 128: o[y + dy, x + dx] = s.t[y, x]
        s.t = o; return s

    def sobre(s, otro): q = otro.t != ''; s.t[q] = otro.t[q]; return s

    def guarda(s, root, sub, nombre):
        d = f'{root}/{sub}/'; base, c2, fijo = (Image.new('RGBA', (128, 128)) for _ in range(3)); n2 = nf = 0
        for y, x in zip(*np.nonzero(s.t != '')):
            t = s.t[y, x]
            if t[0] == '#': v = tuple(int(t[i:i + 2], 16) for i in (1, 3, 5)); fijo.putpixel((int(x), int(y)), (*v, 255)); nf += 1
            else:
                v = (GR[t.lower()],) * 3
                if t.isupper(): c2.putpixel((int(x), int(y)), (*v, 255)); n2 += 1
            base.putpixel((int(x), int(y)), (*v, 255))
        os.makedirs(d, exist_ok=True); base.save(d + nombre + '.png')
        for im, k, n in ((c2, 'color2', n2), (fijo, 'fijo', nf)):
            if n: os.makedirs(d + k, exist_ok=True); im.save(f'{d}{k}/{nombre}.png')


def _shift(m, dx, dy):
    o = np.zeros_like(m); h, w = m.shape
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return o


def _in(m): return _shift(m, 1, 0) & _shift(m, -1, 0) & _shift(m, 0, 1) & _shift(m, 0, -1) & m


def opciones(root, sub, datos):
    """opciones.json: el color con el que empieza cada accesorio, y suelto = no aplasta el pelo (moños, tiaras)."""
    f = f'{root}/{sub}/opciones.json'; o = json.load(open(f)) if os.path.exists(f) else {}
    o.update(datos); json.dump(o, open(f, 'w'), indent=1, ensure_ascii=False)
