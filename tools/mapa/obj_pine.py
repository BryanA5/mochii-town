"""Pinos nevados con volumen. Cada piso es una falda en cono que termina en una fila de
puntas que caen hacia afuera; nieve encima, cara inferior oscura, una segunda fila de
puntas dentro del piso (pliegue) y sombra de cada piso sobre el de abajo.
Luz desde arriba a la izquierda."""
import numpy as np
from px import *


def _darker():
    return {P['sn0']: P['sn2'], P['sn1']: P['sn2'], P['sn2']: P['sn3'], P['sn3']: P['sn4'],
            P['sn4']: P['sn5'], P['f1']: P['f3'], P['f2']: P['f3'], P['f3']: P['f4']}


def _tips(dx, W, ntips, phase=0.0):
    """perfil de puntas: devuelve (tri 0..1 con 1 = punta, srel -1..1 con 0 = punta)"""
    sp = 2 * W / ntips
    f = (dx + W) / sp + phase
    k = np.floor(f)
    s = f - k
    kc = (k + .5 - phase) * sp - W
    lean = np.clip(kc / W, -1, 1)
    sp_ = 0.5 + 0.28 * lean                    # la punta se corre hacia afuera
    if s < sp_:
        return s / sp_, (s - sp_) / sp_, k
    return (1 - s) / (1 - sp_), (s - sp_) / (1 - sp_), k


def tier(cv, cx, ay, by, W, ntips, seed, alpha=None):
    """Un piso: ramas paralelas en diagonal (abajo-izquierda / abajo-derecha) que salen del
    centro. Cada rama: nieve arriba, cara oscura abajo, punta aguda que sobresale."""
    w, h = cv.w, cv.h
    alpha = alpha or 30 + hsh(seed, 1, 5) * 10
    al = np.radians(alpha)
    Pw = max(4.5, (by - ay) / 3.2)              # grosor de cada rama
    M = empty(w, h)
    info = {}
    for y in range(max(0, int(ay) - 1), min(h, int(by + 9))):
        for x in range(w):
            dx = x + .5 - cx
            dy = y + .5 - ay
            sg = -1 if dx < 0 else 1
            d = (sg * np.cos(al), np.sin(al))
            n = (-sg * np.sin(al), np.cos(al))
            s_ = dx * d[0] + dy * d[1]
            p = dx * n[0] + dy * n[1]
            ph = (hsh(sg, 7, seed) * Pw)
            jf = (p + ph) / Pw
            j = int(np.floor(jf)); q = jf - j
            ext = 2 + hsh(j * 2 + (sg > 0), 3, seed) * 7          # cuanto sobresale la punta
            tipk = 9.0
            t = (y + .5 - ay) / max(1.0, by - ay)
            if t < 0:
                continue
            cw = W * min(1.0, t) ** 0.85
            lim_x = cw + ext - tipk * abs(q - 0.42)
            if abs(dx) > lim_x:
                continue
            lim_y = by + 2 + 4 * min(1.0, abs(dx) / W) - 6 * abs(q - 0.42)
            if y + .5 > lim_y:
                continue
            if abs(dx) > cw and t < 0.35:
                continue
            # cada rama se parte a lo largo en tramos con su propia punta
            Ls = 11 + hsh(j, sg, seed + 1) * 7
            g = (s_ + hsh(j, sg, seed + 2) * Ls) / Ls
            r = g - np.floor(g)
            M[y, x] = True
            info[(y, x)] = (q, sg, abs(dx) / max(1.0, W), j, s_, r)
    E = edge(M)
    Etop = M & ~shift(M, 0, 1)
    for (y, x), (q, sg, ax_, j, s_, r) in info.items():
        u = (x + .5 - cx) / W
        sf = 0.6 + (hsh(j, int(s_ // 3), seed) - .5) * 0.14
        if r > 0.62:                       # final del tramo: la nieve se cierra en punta
            sf *= 1 - 0.85 * (r - 0.62) / 0.38
        if r < 0.12:                       # inicio del tramo siguiente: pliegue oscuro
            sf = min(sf, 0.15 + r * 3)
        if q < sf:
            if Etop[y, x] or E[y, x]:
                c = P['sn4'] if u < 0.15 else P['sn5']
            elif q > sf - 0.12:
                c = P['sn3'] if u < 0.3 else P['sn4']
            else:
                L = 0.45 - 1.1 * u + (0.35 if q < 0.18 else 0) - 0.25 * ax_ * (sg > 0)
                L += (hsh(x, y, seed + 3) - .5) * 0.3
                c = P['sn0'] if L > 0.55 else P['sn1'] if L > -0.05 else P['sn2'] if L > -0.6 else P['sn3']
        else:
            if E[y, x]:
                c = P['fo']
            else:
                v = 0.2 + 0.9 * (q - sf) / max(0.1, 1 - sf) + 0.35 * u + (hsh(x, y, seed + 5) - .5) * 0.2
                c = P['f1'] if v < 0.35 else P['f2'] if v < 0.6 else P['f3'] if v < 0.85 else P['f4']
        cv.a[y, x] = c
    return M


def make_pine(w, h, tiers, trunk_h=10, seed=0, tw=None):
    """tiers: (y_apice, y_base, medio_ancho, puntas) de arriba hacia abajo"""
    cv = C(w, h)
    cx = w / 2
    tw = tw or max(5, int(w * 0.09))
    Tm = empty(w, h)
    for y in range(h - trunk_h - 10, h):
        flare = 2 if y >= h - 3 else (1 if y >= h - 5 else 0)
        Tm[y, int(cx - tw / 2) - flare:int(cx + tw / 2) + flare] = True
    from obj_tree import bark
    bark(cv, Tm, seed)
    for x in range(w):
        if Tm[h - 1, x] and hsh(x, 1, seed) < .5:
            cv.a[h - 1, x] = P['sn2']
    masks = {}
    for i, (ay, by, W, nt) in reversed(list(enumerate(tiers))):
        masks[i] = tier(cv, cx, ay, by, W, nt, seed + i * 7)
    D = _darker()
    upper = empty(w, h)
    for i in range(len(tiers)):
        if i:
            sh = (shift(upper, 2, 3) | shift(upper, 1, 2)) & masks[i] & ~upper
            for y, x in zip(*np.nonzero(sh)):
                c = tuple(cv.a[y, x])
                if c in D:
                    cv.a[y, x] = D[c]
        upper |= masks[i]
    near = shift(upper, 0, 1) | shift(upper, 0, 2) | shift(upper, 0, 3) | shift(upper, 0, 4)
    dk = {P['t0']: P['t2'], P['t1']: P['t2'], P['t2']: P['t3'], P['t3']: P['to']}
    for y, x in zip(*np.nonzero(Tm & near & ~upper)):
        c = tuple(cv.a[y, x])
        if c in dk:
            cv.a[y, x] = dk[c]
    return cv


def _tiers(n, h_canopy, W_top, W_bot, nt_top, nt_bot, top_frac=0.2):
    """n pisos repartidos en la altura de la copa; cada piso solapa al de abajo"""
    out = []
    h0 = top_frac * h_canopy
    step = (h_canopy - h0) / (n - 1)
    for i in range(n):
        t = i / (n - 1)
        by = h0 + step * i
        ht = h0 if i == 0 else step * 1.9
        W = W_top + (W_bot - W_top) * t ** 0.95
        nt = int(round(nt_top + (nt_bot - nt_top) * t))
        out.append((max(0.0, by - ht), by, W, nt))
    return out


PINES = {
    1: dict(w=108, h=154, n=7, Wt=13, Wb=50, trunk=12, nt=(3, 9)),
    2: dict(w=94, h=134, n=6, Wt=12, Wb=43, trunk=12, nt=(3, 8)),
    3: dict(w=46, h=60, n=4, Wt=8, Wb=20, trunk=6, nt=(2, 4)),
}


def pine(v, k=1.0):
    """pino v a la escala k (se vuelve a dibujar, no se estira el pixel art)"""
    d = PINES[v]
    r = lambda n_: int(round(n_ * k))
    w, h = r(d['w']), r(d['h'])
    trunk = max(5, r(d['trunk']))
    nt1 = max(d['nt'][0], int(round(d['nt'][1] * (0.85 + 0.15 * k))))
    tiers = _tiers(d['n'], h - trunk - 2, d['Wt'] * k, d['Wb'] * k, d['nt'][0], nt1)
    w = max(w, int(2 * d['Wb'] * k * 1.08) + 4)
    return make_pine(w, h, tiers, trunk_h=trunk, seed=v * 13, tw=max(5, r(8 if v != 3 else 5)))


if __name__ == '__main__':
    from PIL import Image
    ims = [pine(v).img() for v in (1, 2, 3)]
    W = sum(i.width for i in ims) + 50
    bg = Image.new('RGBA', (W, 166), P['sn1'])
    x = 10
    for i in ims:
        bg.alpha_composite(i, (x, 166 - i.height - 6)); x += i.width + 10
    zoom(bg, 3).save('prev_pine.png')
