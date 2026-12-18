"""Esqueleto de una parte del cuerpo (brazo, pierna): su línea central, medida desde donde nace.

Sirve para pasar una prenda de parado a otra pose: cada píxel se describe por
  t = cuánto ha avanzado por el brazo/pierna (0 en el hombro o la cintura, 1 en la muñeca o el pie)
  u = cuántos píxeles está a un lado o al otro de la línea central
y en la otra pose se busca el píxel con el mismo t y u. Así la manga conserva su ancho y sus
detalles aunque el brazo se incline, se doble o cambie de largo, sin bordes en sierra.
"""
from collections import deque
import math

NB8 = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]


def geodesic(region, seeds):
    d = {}
    q = deque()
    for s in seeds:
        if s in region:
            d[s] = 0
            q.append(s)
    while q:
        p = q.popleft()
        for a, b in NB8:
            n = (p[0] + a, p[1] + b)
            if n in region and n not in d:
                d[n] = d[p] + 1
                q.append(n)
    return d


class Skeleton:
    def __init__(self, region, seeds, end=None):
        """region: pixels; seeds: where it starts; end: pixels where the useful length ends (hand)."""
        self.region = set(region)
        self.d = geodesic(self.region, seeds)
        if not self.d:
            raise ValueError('esqueleto vacío')
        n = max(self.d.values()) + 1
        acc = [[0.0, 0.0, 0] for _ in range(n)]
        for (y, x), k in self.d.items():
            acc[k][0] += y
            acc[k][1] += x
            acc[k][2] += 1
        C = [(a / c, b / c) if c else None for a, b, c in acc]
        for k in range(n):                       # fill empty levels
            if C[k] is None:
                C[k] = C[k - 1]
        # smooth
        S = []
        for k in range(n):
            ks = range(max(0, k - 1), min(n, k + 2))
            S.append((sum(C[j][0] for j in ks) / len(ks), sum(C[j][1] for j in ks) / len(ks)))
        self.C = S
        self.n = n
        ends = [self.d[p] for p in (end or ()) if p in self.d]
        self.L = min(ends) if ends else n - 1          # wrist / ankle level
        self.L = max(self.L, 1)

    def frame(self, k):
        k = max(0, min(self.n - 1, k))
        a, b = max(0, int(k) - 2), min(self.n - 1, int(k) + 2)
        if a == b:
            dy, dx = 1.0, 0.0
        else:
            dy, dx = self.C[b][0] - self.C[a][0], self.C[b][1] - self.C[a][1]
            m = math.hypot(dy, dx) or 1.0
            dy, dx = dy / m, dx / m
        return (dy, dx), (dx, -dy)            # along, across

    def centre(self, k):
        k = max(0.0, min(self.n - 1.0, k))
        i = int(k)
        f = k - i
        j = min(self.n - 1, i + 1)
        return (self.C[i][0] * (1 - f) + self.C[j][0] * f, self.C[i][1] * (1 - f) + self.C[j][1] * f)

    def local(self, p, k):
        """p at level k -> (t, u, a)."""
        c = self.centre(k)
        (ay, ax), (ny, nx) = self.frame(k)
        vy, vx = p[0] - c[0], p[1] - c[1]
        return k / self.L, vy * ny + vx * nx, vy * ay + vx * ax

    def point(self, t, u, a):
        k = t * self.L
        c = self.centre(k)
        (ay, ax), (ny, nx) = self.frame(k)
        return (math.floor(c[0] + u * ny + a * ay + 0.5), math.floor(c[1] + u * nx + a * ax + 0.5))


def nearest_level(sk, pts, maxd):
    """Level of each pixel in pts (inside the region or up to maxd away from it)."""
    lev = dict(sk.d)
    front = list(sk.d)
    for _ in range(maxd):
        nxt = {}
        for p in front:
            for a, b in NB8:
                n = (p[0] + a, p[1] + b)
                if n not in lev:
                    nxt[n] = min(nxt.get(n, 1 << 30), lev[p])
        lev.update(nxt)
        front = list(nxt)
    return {p: lev[p] for p in pts if p in lev}
