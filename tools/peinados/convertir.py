"""Pasa un peinado de referencia (captura a escala 5 sobre el mismo modelo) a la paleta de pelo del juego.

python tools/peinados/convertir.py <captura.png> <salida peinados/N-nombre.png>

1. Baja la captura a 1 píxel por píxel y la alinea con la cabeza de cuerpo/parado.png.
2. Se queda con el pelo (los grises que no son piel, ojos ni fondo).
3. Pasa cada gris a un tono de la paleta de pelo (1 contorno ... 6 brillo) según su luz, y le pone
   el brillo de arriba de la cabeza (tono 6) en la curva de la coronilla, con luz desde arriba.
"""
import sys, os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BODY = np.array(Image.open(os.path.join(ROOT, 'assets', 'sprites', 'cuerpo', 'parado.png')).convert('RGBA')).astype(int)


def ds(path, s=5):
    """La captura (s px por píxel) a 1 px por píxel, buscando el desfase de la grilla."""
    a = np.array(Image.open(path).convert('RGB')).astype(int)
    best = None
    for oy in range(s):
        for ox in range(s):
            b = a[oy:oy + (a.shape[0] - oy) // s * s, ox:ox + (a.shape[1] - ox) // s * s]
            H, W = b.shape[0] // s, b.shape[1] // s
            v = b.reshape(H, s, W, s, 3).var(axis=(1, 3)).sum()
            if best is None or v < best[0]:
                best = (v, oy, ox)
    _, oy, ox = best
    b = a[oy:oy + (a.shape[0] - oy) // s * s, ox:ox + (a.shape[1] - ox) // s * s]
    H, W = b.shape[0] // s, b.shape[1] // s
    return b.reshape(H, s, W, s, 3)[:, s // 2, :, s // 2, :]


def extract(path):
    """La captura reducida y puesta en el marco de 80x80 donde más coincide con parado.png (cara y cuerpo)."""
    c = ds(path).astype(int)
    H, W, _ = c.shape
    ys, xs = np.mgrid[0:H, 0:W]
    best = None
    for dy in range(-H + 10, 70):
        for dx in range(-W + 10, 70):
            yy, xx = ys + dy, xs + dx
            ok = (yy >= 0) & (yy < 80) & (xx >= 0) & (xx < 80)
            if ok.sum() < 200:
                continue
            b = BODY[yy[ok], xx[ok]]
            sc = ((b[:, 3] > 0) & (np.abs(b[:, :3] - c[ok]).sum(1) < 20)).sum()
            if best is None or sc > best[0]:
                best = (sc, dy, dx)
    _, dy, dx = best
    fr = np.zeros((80, 80, 4), np.uint8)
    for y in range(H):
        for x in range(W):
            Y, X = y + dy, x + dx
            if 0 <= Y < 80 and 0 <= X < 80:
                fr[Y, X, :3] = c[y, x]
                fr[Y, X, 3] = 255
    return fr, best

HAIR = {1: '#442825', 2: '#583e34', 3: '#70534a', 4: '#85675a', 5: '#987a68', 6: '#b39a8d'}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def tone(v):
    if v <= 140: return 1
    if v <= 170: return 2
    if v <= 210: return 3
    if v <= 225: return 4
    if v <= 236: return 5
    return 6


def convert(src, dst):
    fr, _ = extract(src)
    a = fr.astype(int)
    body = BODY
    T = np.zeros((80, 80), int)
    for y in range(80):
        for x in range(80):
            if a[y, x, 3] == 0: continue
            c = a[y, x, :3]
            if c[1] > c[0] + 25 and c[1] > c[2] + 10: continue
            if body[y, x, 3] and np.abs(body[y, x, :3] - c).sum() < 20: continue
            if not (c[0] == c[1] == c[2]) or c[0] >= 250: continue
            T[y, x] = tone(c[0])
    # píxeles sueltos fuera
    for y in range(1, 79):
        for x in range(1, 79):
            if T[y, x] and sum(T[y + dy, x + dx] > 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) == 0:
                T[y, x] = 0
    # brillo de la coronilla: el tono 5 justo bajo el contorno de arriba, en la mitad de arriba
    top = {}
    for x in range(80):
        ys = [y for y in range(80) if T[y, x]]
        if ys: top[x] = ys[0]
    xs = sorted(top)
    cx = (xs[0] + xs[-1]) / 2
    for x, y0 in top.items():
        if abs(x - cx) > (xs[-1] - xs[0]) * 0.32: continue
        for y in (y0 + 2, y0 + 3):
            if T[y, x] == 5 and y < 24 and (x + y) % 3:
                T[y, x] = 6
    im = Image.new('RGBA', (80, 80))
    for y in range(80):
        for x in range(80):
            if T[y, x]:
                im.putpixel((x, y), rgb(HAIR[T[y, x]]) + (255,))
    im.save(dst)


if __name__ == '__main__':
    convert(sys.argv[1], sys.argv[2])
