"""Arma el mapa invernal: rejilla de esquinas (camino/hielo), casillas y objetos."""
import numpy as np
from PIL import Image
from px import hsh
import ground as GR

MW, MH, TS = 64, 50, 32
VW, VH = MW + 1, MH + 1


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = np.clip(((px - ax) * vx + (py - ay) * vy) / max(1e-9, vx * vx + vy * vy), 0, 1)
    return np.hypot(px - ax - t * vx, py - ay - t * vy)


def smooth_poly(pts, n=8):
    """Catmull-Rom para que los caminos curven"""
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = map(np.array, (P[i - 1], P[i], P[i + 1], P[i + 2]))
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
                              (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(np.array(pts[-1]))
    return [tuple(p) for p in out]


# ------------------------------------------------------------------ colina (norte)
# Borde de la colina: por cada tramo de columnas, la primera fila que ya NO es colina.
# La pared de roca (2 casillas de alto) queda justo debajo de ese borde.
HILL = [(0, 6, 9), (6, 13, 12), (13, 22, 10), (22, 30, 12), (30, 37, 11), (37, 46, 13), (46, 55, 11), (55, 64, 9)]
# escaleras: (columna izquierda, ancho 2 casillas)
STAIRS = [31, 48]


def hill_edge():
    e = np.zeros(MW, int)
    for x0, x1, r in HILL:
        e[x0:x1] = r
    return e


PATHS = [
    # (puntos en coordenadas de esquina, radio)
    ([(32, 0), (32, 6), (32, 11), (32, 15), (32, 22)], 1.15),          # norte: baja de la colina por la escalera
    ([(49, 4), (49, 9), (49, 14), (49, 18), (44, 21), (37, 24)], 1.1),  # escalera del este
    ([(32, 28), (32, 33), (29.5, 38), (29.5, 53)], 1.2),              # sur
    ([(-3, 25), (9, 25), (13, 27), (27, 26)], 1.2),                   # oeste
    ([(37, 27), (44, 27), (48, 25), (67, 25)], 1.2),                  # este
    ([(13, 27), (13, 34), (16, 40), (21, 41)], 1.1),                  # suroeste (fogata)
    ([(9, 25), (9, 22.8)], 1.05),                                     # entrada al claro noroeste
    ([(55, 25), (55, 33)], 1.0),                                      # hacia la laguna
    ([(32, 6), (24, 6), (16, 5)], 1.0),                               # arriba de la colina, mirador oeste
]
PLAZA = (32, 26, 5.6, 4.6)
POND = (52, 39, 6.2, 3.8)


def corner_grid():
    V = np.zeros((VH, VW), np.int8)
    ys, xs = np.mgrid[0:VH, 0:VW].astype(float)
    for pts, r in PATHS:
        sp = smooth_poly(pts)
        d = np.full(V.shape, 1e9)
        for a, b in zip(sp[:-1], sp[1:]):
            d = np.minimum(d, seg_dist(xs, ys, a[0], a[1], b[0], b[1]))
        V[d <= r] = 1
    cx, cy, rx, ry = PLAZA
    V[((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2 <= 1] = 1
    cx, cy, rx, ry = POND
    pond = ((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2 <= 1
    # separar hielo y camino por al menos una esquina de nieve
    near_path = np.zeros_like(pond)
    P1 = V == 1
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            near_path |= np.roll(np.roll(P1, dy, 0), dx, 1)
    V[pond & ~near_path] = 2
    # limpiar esquinas sueltas (casillas raras de 1 esquina aislada en diagonal)
    return V


def tile_ids(V):
    """id de casilla en el tileset (orden de ground.build) para cada celda"""
    ids = np.zeros((MH, MW), int)
    for ty in range(MH):
        for tx in range(MW):
            c = [V[ty, tx], V[ty, tx + 1], V[ty + 1, tx + 1], V[ty + 1, tx]]
            kinds = set(c) - {0}
            assert len(kinds) <= 1, (tx, ty, c)
            m = sum((1 << i) for i, v in enumerate(c) if v)
            r = hsh(tx, ty, 42)
            if m == 0:
                ids[ty, tx] = 0 if r < .55 else 1 if r < .75 else 2 if r < .9 else 3
            elif 2 in kinds:
                ids[ty, tx] = (50 + int(hsh(tx, ty, 9) * 4)) if m == 15 else 54 + int(r * 2) * 14 + m - 1
            else:
                ids[ty, tx] = (4 + int(r * 4)) if m == 15 else 8 + int(r * 3) * 14 + m - 1
    return ids


def render_ground(ids, sheet):
    out = np.zeros((MH * TS, MW * TS, 4), np.uint8)
    for ty in range(MH):
        for tx in range(MW):
            i = ids[ty, tx]
            r, c = divmod(i, 8)
            out[ty * TS:(ty + 1) * TS, tx * TS:(tx + 1) * TS] = sheet[r * TS:(r + 1) * TS, c * TS:(c + 1) * TS]
    return out
