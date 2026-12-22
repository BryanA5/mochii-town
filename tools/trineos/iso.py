"""Ayudas para dibujar en la diagonal 2:1 de la pista de trineos (usa tools/mapa/arte3.py).
Ejes: u = pista abajo (derecha y abajo), v = hacia el carril de arriba (derecha y arriba), z = altura.
Un punto (u, v, z) cae en x = x0 + u + v, y = y0 + (u - v) / 2 - z."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mapa'))
from arte3 import Art, ramp, MAT  # noqa: E402
from PIL import Image  # noqa: E402

NIEVE = [(250, 252, 255), (228, 237, 250), (203, 215, 241), (171, 184, 224), (135, 148, 198), (100, 110, 160), (72, 80, 126)]
MATS = {
    'nv': NIEVE, 'negro': [(120, 122, 156), (84, 84, 120), (58, 56, 88), (44, 42, 70), (34, 30, 54)],
    'mad': ramp('#b06a3a'), 'madc': ramp('#cf9258'), 'mado': ramp('#70422c'),
    'corte': [(246, 218, 168), (232, 192, 134), (208, 160, 102), (172, 122, 76), (128, 84, 58), (88, 54, 46)],
    'roca': [(178, 188, 212), (143, 152, 184), (112, 119, 156), (84, 88, 126), (60, 62, 98), (42, 42, 72)],
    'hielo': [(244, 253, 255), (212, 243, 252), (178, 226, 246), (140, 200, 234), (104, 166, 214), (76, 126, 182)],
    'acero': [(226, 234, 244), (184, 196, 216), (140, 152, 180), (102, 112, 144), (72, 78, 110), (48, 50, 78)],
    'rojo': [(255, 150, 126), (232, 92, 84), (200, 56, 66), (156, 38, 62), (110, 28, 58), (72, 22, 48)],
    'azul': [(150, 206, 250), (96, 160, 234), (62, 118, 204), (48, 86, 166), (42, 62, 124), (32, 42, 88)],
    'verde': [(168, 232, 150), (108, 196, 118), (66, 154, 102), (46, 116, 92), (36, 84, 78), (28, 56, 62)],
    'amarillo': [(255, 240, 160), (250, 210, 92), (228, 168, 56), (186, 122, 48), (136, 82, 46), (90, 54, 44)],
    'pino': [(120, 172, 168), (80, 138, 142), (54, 106, 116), (38, 78, 94), (30, 56, 76), (24, 38, 58)],
}


class Iso(Art):
    def __init__(self, w, h, x0, y0):
        super().__init__(w, h, MATS)
        self.x0, self.y0 = x0, y0

    def p(self, u, v, z=0):
        return (self.x0 + u + v, self.y0 + (u - v) / 2 - z)

    def ipoly(self, pts):
        return self.poly([tuple(np.round(self.p(*q)).astype(int)) for q in pts])

    def top(self, u0, u1, v0, v1, z=0):
        return self.ipoly([(u0, v0, z), (u1, v0, z), (u1, v1, z), (u0, v1, z)])

    def side(self, u0, u1, v, z0, z1):
        """cara que mira hacia abajo a la izquierda (a lo largo de la pista)"""
        return self.ipoly([(u0, v, z0), (u1, v, z0), (u1, v, z1), (u0, v, z1)])

    def front(self, u, v0, v1, z0, z1):
        """cara que mira pista abajo"""
        return self.ipoly([(u, v0, z0), (u, v1, z0), (u, v1, z1), (u, v0, z1)])

    def iline(self, pts, width=1):
        return self.line([tuple(np.round(self.p(*q)).astype(int)) for q in pts], width)

    def full(self):
        """la imagen con contorno, sin recortar (mismo lienzo)"""
        im = Image.new('RGBA', (self.w, self.h))
        ys, xs = np.nonzero(self.m)
        if len(ys):
            im.paste(self.img(), (int(xs.min()) - 1, int(ys.min()) - 1))
        return im


def curva(pts, n=6):
    """Catmull-Rom por los puntos"""
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = map(np.array, (P[i - 1], P[i], P[i + 1], P[i + 2]))
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out + [pts[-1]]
