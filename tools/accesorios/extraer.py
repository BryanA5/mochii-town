"""Ayudas para pasar capturas de referencia al juego.

Saca de una captura de referencia (modelo pelado sobre fondo verde, a cualquier escala entera) lo que no es
cuerpo ni fondo, en el marco de 80x80 alineado con cuerpo/parado.png."""
import numpy as np
from PIL import Image
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BODY = np.array(Image.open(os.path.join(ROOT, 'assets', 'sprites', 'cuerpo', 'parado.png')).convert('RGBA')).astype(int)

def ds(a, s):
    best = None
    for oy in range(s):
        for ox in range(s):
            b = a[oy:oy + (a.shape[0] - oy) // s * s, ox:ox + (a.shape[1] - ox) // s * s]
            H, W = b.shape[0] // s, b.shape[1] // s
            v = b.reshape(H, s, W, s, 3).var(axis=(1, 3)).mean()
            if best is None or v < best[0]:
                best = (v, oy, ox)
    v, oy, ox = best
    b = a[oy:oy + (a.shape[0] - oy) // s * s, ox:ox + (a.shape[1] - ox) // s * s]
    H, W = b.shape[0] // s, b.shape[1] // s
    return v, b.reshape(H, s, W, s, 3)[:, s // 2, :, s // 2, :]

def align(c):
    H, W, _ = c.shape
    body = BODY[:, :, 3] > 0
    best = None
    for dy in range(-H + 10, 75):
        for dx in range(-W + 10, 75):
            y0, x0 = max(0, dy), max(0, dx); y1, x1 = min(80, H + dy), min(80, W + dx)
            if y1 - y0 < 10 or x1 - x0 < 10: continue
            sub = c[y0 - dy:y1 - dy, x0 - dx:x1 - dx]
            bb = BODY[y0:y1, x0:x1]
            m = (bb[:, :, 3] > 0) & (np.abs(bb[:, :, :3] - sub).sum(2) < 24)
            sc = m.sum()
            if best is None or sc > best[0]: best = (sc, dy, dx)
    return best

def extract(path, scales=(2, 3, 4, 5, 6, 7, 8)):
    a = np.array(Image.open(path).convert('RGB')).astype(int)
    cands = []
    for s in scales:
        if a.shape[0] // s < 20: continue
        v, c = ds(a, s)
        cands.append((v, s, c))
    # la escala correcta: varianza casi 0 dentro de cada bloque; entre las que la cumplen, la mayor
    vmin = min(x[0] for x in cands)
    ok = [x for x in cands if x[0] <= vmin + 2.0]
    v, s, c = max(ok, key=lambda x: x[1])
    sc, dy, dx = align(c)
    H, W, _ = c.shape
    fr = np.zeros((80, 80, 4), np.uint8)
    bgc = c[0, 0]
    for y in range(H):
        for x in range(W):
            Y, X = y + dy, x + dx
            if not (0 <= Y < 80 and 0 <= X < 80): continue
            col = c[y, x]
            if np.abs(col - bgc).sum() < 30: continue          # fondo
            g = col[1] > col[0] + 25 and col[1] > col[2] + 10   # verde del fondo / sombra del suelo
            if g: continue
            if BODY[Y, X, 3] and np.abs(BODY[Y, X, :3] - col).sum() < 24: continue   # cuerpo
            fr[Y, X, :3] = col; fr[Y, X, 3] = 255
    return fr, dict(scale=s, score=int(sc), dy=dy, dx=dx, size=(W, H))


# ---------------------------------------------------------------- limpieza y paleta de pelo
HAIR = {1: (0x44,0x28,0x25), 2: (0x58,0x3e,0x34), 3: (0x70,0x53,0x4a), 4: (0x85,0x67,0x5a), 5: (0x98,0x7a,0x68), 6: (0xb3,0x9a,0x8d)}
OUT = (100, 67, 93)
EYEBOX = (33, 24, 55, 34)   # x0,y0,x1,y1

def clean(fr, keep_pink=False, eyes_ok=False, keep_outline=True):
    a = fr.copy()
    body = BODY[:, :, 3] > 0
    near = body.copy()
    for _ in range(2):
        n2 = near.copy(); n2[1:] |= near[:-1]; n2[:-1] |= near[1:]; n2[:, 1:] |= near[:, :-1]; n2[:, :-1] |= near[:, 1:]; near = n2
    for y in range(80):
        for x in range(80):
            if not a[y, x, 3]: continue
            r, g, b = [int(v) for v in a[y, x, :3]]
            inbox = EYEBOX[0] <= x < EYEBOX[2] and EYEBOX[1] <= y < EYEBOX[3]
            gray = max(r, g, b) - min(r, g, b) <= 14
            if (r, g, b) == OUT:
                if keep_outline and not near[y, x]: a[y, x, :3] = (60, 60, 60); continue
                a[y, x, 3] = 0; continue
            if keep_pink and r > g + 40 and r > 180: continue
            if not gray: a[y, x, 3] = 0; continue
            if inbox and not eyes_ok and (r >= 250 or r <= 12): a[y, x, 3] = 0; continue
    # sueltos
    m = a[:, :, 3] > 0
    for y in range(1, 79):
        for x in range(1, 79):
            if m[y, x] and not (m[y-1, x] or m[y+1, x] or m[y, x-1] or m[y, x+1]): a[y, x, 3] = 0
    return a

def hair_tone(v):
    if v <= 138: return 1
    if v <= 168: return 2
    if v <= 196: return 3
    if v <= 222: return 4
    if v <= 244: return 5
    return 6

def to_hair(a, crown=True):
    T = np.zeros((80, 80), int)
    for y in range(80):
        for x in range(80):
            if a[y, x, 3]: T[y, x] = hair_tone(int(a[y, x, 0]))
    if crown:
        top = {}
        for x in range(80):
            ys = [y for y in range(80) if T[y, x]]
            if ys: top[x] = ys[0]
        if top:
            xs = sorted(top); cx = (xs[0] + xs[-1]) / 2
            for x, y0 in top.items():
                if abs(x - cx) > (xs[-1] - xs[0]) * 0.32: continue
                for y in (y0 + 2, y0 + 3):
                    if y < 24 and T[y, x] == 5 and (x + y) % 3: T[y, x] = 6
    im = np.zeros((80, 80, 4), np.uint8)
    for y in range(80):
        for x in range(80):
            if T[y, x]: im[y, x, :3] = HAIR[T[y, x]]; im[y, x, 3] = 255
    return Image.fromarray(im)

