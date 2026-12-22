"""Ayudas de pixel art (3/4 cenital) para objetos y muebles: materiales con rampas de color con cambio de tono
(luces calidas, sombras frias), formas, veta de madera, capitone, y contorno selectivo de color (nunca negro).

Un dibujo es un Art(w, h): cada pixel guarda un material y un nivel de la rampa (0 = el mas claro).
  a.fill(mascara, 'madera', 2)   a.lvl(mascara, +1)   a.img()  -> PIL RGBA con contorno
Las mascaras salen de a.rect / a.ell / a.poly / a.line / a.rrect (booleanas, se combinan con | & ~)."""
import colorsys
import numpy as np
from PIL import Image, ImageDraw


def _hx(c):
    if isinstance(c, str):
        c = c.lstrip('#')
        return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
    return tuple(c)


def _toward(h, target, t):
    d = ((target - h + 0.5) % 1.0) - 0.5
    return (h + d * t) % 1.0


def ramp(base, n_light=2, n_dark=3, step=0.085, warm=0.12, cool=0.64, shift=0.07, sat=1.0):
    """rampa de claro a oscuro alrededor de 'base'; las luces van hacia el amarillo, las sombras hacia el azul"""
    r, g, b = [v / 255 for v in _hx(base)]
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    out = []
    for k in range(n_light, -n_dark - 1, -1):
        if k > 0:
            hh = _toward(h, warm, shift * k * (1 if s > 0.08 else 0)); ll = min(0.97, l + step * k)
            ss = max(0, min(1, s * sat * (1 - 0.04 * k)))
        elif k < 0:
            hh = _toward(h, cool, shift * -k * (1 if s > 0.08 else 0.6)); ll = max(0.05, l + step * 1.05 * k)
            ss = max(0, min(1, (s * sat + 0.03 * -k) if s > 0.08 else s + 0.06 * -k))
        else:
            hh, ll, ss = h, l, s * sat
        rr, gg, bb = colorsys.hls_to_rgb(hh, ll, ss)
        out.append((round(rr * 255), round(gg * 255), round(bb * 255)))
    return out


# materiales de uso comun (nivel 2 = el color base)
MAT = {
    'madera': ramp('#b8743e'), 'madera_osc': ramp('#7c4a2c'), 'madera_cl': ramp('#d49a5e'),
    'roble': ramp('#a8683a'), 'nogal': ramp('#6a3c28'),
    'rojo': ramp('#c23a3e'), 'vino': ramp('#8e2436'), 'verde': ramp('#3f7f5a'), 'verde_osc': ramp('#2c5a4a'),
    'hoja': ramp('#4c9a4a'), 'pino': ramp('#2f6e4e'),
    'blanco': ramp('#ecebe6', step=0.06), 'crema': ramp('#f0dcb4', step=0.07), 'papel': ramp('#f4ecd8', step=0.06),
    'gris': ramp('#9aa0ae'), 'metal': ramp('#b7bfcf', step=0.1), 'hierro': ramp('#4a4c5e', step=0.07),
    'oro': ramp('#e0a83a'), 'cobre': ramp('#c8743e'), 'piedra': ramp('#c9bfae', step=0.07),
    'pizarra': ramp('#2f3a3a', step=0.06), 'tiza': ramp('#e8eef0', step=0.05),
    'azul': ramp('#4a78c0'), 'celeste': ramp('#9cd4ec', step=0.07), 'vidrio': ramp('#bfe6f2', step=0.07),
    'rosa': ramp('#f09ab0', step=0.07), 'amarillo': ramp('#f2c84a'), 'naranja': ramp('#e8823a'),
    'chocolate': ramp('#6e3e2c'), 'pan': ramp('#d8964a'), 'fuego': ramp('#ffb04a', step=0.09),
    'piel_cafe': ramp('#5a3424'), 'lana': ramp('#d8cbb6', step=0.06), 'tela_verde': ramp('#4f8a6a'),
    'mostaza': ramp('#d2a03e'), 'lila': ramp('#9a7ac8'), 'negro': ramp('#3a3448', step=0.06),
    'nieve': ramp('#f2f6fc', n_light=1, step=0.05, cool=0.62), 'letrero': ramp('#1f7a4e', step=0.07),
}


class Art:
    def __init__(self, w, h, mats=None):
        self.w, self.h = w, h
        self.mats = dict(MAT); self.mats.update(mats or {})
        self.names = ['']
        self.m = np.zeros((h, w), np.int16)
        self.l = np.zeros((h, w), np.int16)
        self.nool = np.zeros((h, w), bool)       # pixeles que no llevan contorno a su alrededor
        self.ys, self.xs = np.mgrid[0:h, 0:w]

    # ---------- mascaras
    def rect(self, x0, y0, x1, y1):
        return (self.xs >= x0) & (self.xs < x1) & (self.ys >= y0) & (self.ys < y1)

    def ell(self, cx, cy, rx, ry):
        return ((self.xs + 0.5 - cx) / rx) ** 2 + ((self.ys + 0.5 - cy) / ry) ** 2 <= 1.0

    def rrect(self, x0, y0, x1, y1, r):
        qx = np.clip(self.xs + 0.5, x0 + r, x1 - r); qy = np.clip(self.ys + 0.5, y0 + r, y1 - r)
        return self.rect(x0, y0, x1, y1) & (((self.xs + 0.5 - qx) ** 2 + (self.ys + 0.5 - qy) ** 2) <= r * r + 0.3)

    def poly(self, pts):
        im = Image.new('L', (self.w, self.h)); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
        return np.asarray(im) > 0

    def line(self, pts, width=1):
        im = Image.new('L', (self.w, self.h)); ImageDraw.Draw(im).line([tuple(p) for p in pts], fill=255, width=width)
        return np.asarray(im) > 0

    def pix(self, pts):
        m = np.zeros((self.h, self.w), bool)
        for x, y in pts:
            if 0 <= x < self.w and 0 <= y < self.h:
                m[int(y), int(x)] = True
        return m

    # ---------- pintar
    def mid(self, name):
        if name not in self.names:
            self.names.append(name)
        return self.names.index(name)

    def fill(self, mask, mat, lvl=2):
        self.m[mask] = self.mid(mat); self.l[mask] = lvl
        return mask

    def lvl(self, mask, d, lo=0, hi=5):
        mask = mask & (self.m > 0)
        self.l[mask] = np.clip(self.l[mask] + d, lo, hi)

    def setl(self, mask, v):
        mask = mask & (self.m > 0)
        self.l[mask] = v

    def erase(self, mask):
        self.m[mask] = 0

    def solid(self):
        return self.m > 0

    # ---------- efectos
    def edge(self, mask, side):
        """pixeles de la mascara en el borde de un lado: 't','b','l','r'"""
        dx, dy = {'t': (0, -1), 'b': (0, 1), 'l': (-1, 0), 'r': (1, 0)}[side]
        sh = np.zeros_like(mask)
        h, w = mask.shape
        ys = slice(max(0, dy), h + min(0, dy)); yd = slice(max(0, -dy), h + min(0, -dy))
        xs = slice(max(0, dx), w + min(0, dx)); xd = slice(max(0, -dx), w + min(0, -dx))
        sh[yd, xd] = mask[ys, xs]
        return mask & ~sh

    def shade_round(self, mask, cx, cy, r, light=(-0.5, -0.6), bands=(0.35, 0.75), base=2):
        """volumen redondo por bandas (sin degradado): claro hacia la luz (arriba-izq), oscuro al otro lado"""
        d = ((self.xs + 0.5 - cx) * light[0] + (self.ys + 0.5 - cy) * light[1]) / max(r, 1)
        self.setl(mask, base)
        self.setl(mask & (d > bands[0]), base - 1)
        self.setl(mask & (d < -bands[0]), base + 1)
        self.setl(mask & (d < -bands[1]), base + 2)

    def grain(self, mask, seed=0, horiz=True, dens=0.22, dl=1, knots=True, planks=None):
        """veta de madera: trazos ondulados cortos (racimos limpios, no ruido)"""
        rs = np.random.RandomState(seed)
        ys, xs = np.nonzero(mask)
        if not len(ys):
            return
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        if not horiz:
            mask_t = mask.T
        L = (x1 - x0 + 1) if horiz else (y1 - y0 + 1)
        A = (y1 - y0 + 1) if horiz else (x1 - x0 + 1)
        lines = max(1, int(A * dens))
        hit = np.zeros_like(mask)
        for i in range(lines):
            a = (i + 0.5 + rs.uniform(-0.3, 0.3)) * A / lines
            ph, amp, fr = rs.uniform(0, 6.3), rs.uniform(0.3, 1.0), rs.uniform(0.08, 0.2)
            t = 0
            while t < L:
                seglen = rs.randint(3, 9); gap = rs.randint(2, 6)
                for u in range(t, min(L, t + seglen)):
                    v = int(round(a + amp * np.sin(u * fr + ph)))
                    yy, xx = (y0 + v, x0 + u) if horiz else (y0 + u, x0 + v)
                    if 0 <= yy < self.h and 0 <= xx < self.w:
                        hit[yy, xx] = True
                t += seglen + gap
        if knots and A * L > 120:
            for _ in range(max(1, A * L // 500)):
                cx, cy = rs.randint(x0 + 2, x1 - 1), rs.randint(y0 + 1, y1)
                ring = self.ell(cx + 0.5, cy + 0.5, 2.2 if horiz else 1.3, 1.3 if horiz else 2.2) & ~self.ell(cx + 0.5, cy + 0.5, 1.0, 0.7)
                hit |= ring
        if planks:
            for p in planks:
                hit |= (self.ys == p) if horiz else (self.xs == p)
        self.lvl(mask & hit, dl)

    def tufts(self, mask, dx=6, dy=4, seed=0, d=1):
        """capitone: marcas en V oscuras en una grilla desfasada (como los sofas de referencia)"""
        ys, xs = np.nonzero(mask)
        if not len(ys):
            return
        pts = []
        for j, y in enumerate(range(ys.min() + 2, ys.max() - 1, dy)):
            off = (dx // 2) * (j % 2)
            for x in range(xs.min() + 2 + off, xs.max() - 1, dx):
                pts += [(x - 1, y), (x, y + 1), (x + 1, y)]
        self.lvl(mask & self.pix(pts), d)

    def snow_cap(self, mask, depth=2, seed=0, drip=True):
        """nieve encima de una forma: el borde de arriba se cubre con 'nieve', con goteos redondos"""
        rs = np.random.RandomState(seed)
        top = mask & ~np.roll(mask, 1, 0)
        snow = np.zeros_like(mask)
        for y, x in zip(*np.nonzero(top)):
            dd = depth + (rs.randint(0, 2) if drip else 0)
            snow[max(0, y - 1):y + dd, x] = True
        snow &= mask | np.roll(mask, -1, 0) | top | np.roll(top, -1, 0)
        snow |= np.roll(top, -1, 0)
        self.fill(snow, 'nieve', 1)
        self.setl(self.edge(snow, 'b') & snow, 2)
        return snow

    # ---------- salida
    def img(self, outline=True, out_mat=None):
        h, w = self.m.shape
        rgb = np.zeros((h, w, 4), np.uint8)
        for i, n in enumerate(self.names):
            if not i:
                continue
            r = self.mats[n]
            sel = self.m == i
            lv = np.clip(self.l, 0, len(r) - 1)
            for k, c in enumerate(r):
                s2 = sel & (lv == k)
                rgb[s2, :3] = c; rgb[s2, 3] = 255
        if outline:
            sol = (self.m > 0)
            pad = np.pad(sol, 1)
            ring = np.zeros((h + 2, w + 2), bool)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ring |= np.roll(np.roll(pad, dy, 0), dx, 1)
            ring &= ~pad
            big = np.zeros((h + 2, w + 2, 4), np.uint8); big[1:-1, 1:-1] = rgb
            M = np.zeros((h + 2, w + 2), np.int16); M[1:-1, 1:-1] = self.m
            NO = np.zeros((h + 2, w + 2), bool); NO[1:-1, 1:-1] = self.nool
            for y, x in zip(*np.nonzero(ring)):
                best = None
                for dy, dx, lit in ((-1, 0, False), (0, -1, False), (0, 1, True), (1, 0, True)):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h + 2 and 0 <= xx < w + 2 and M[yy, xx] > 0 and not NO[yy, xx]:
                        best = (M[yy, xx], lit); break
                if best is None:
                    continue
                n = out_mat or self.names[best[0]]
                r = self.mats[n]
                c = r[-1] if not best[1] or len(r) < 3 else r[-2]
                # el contorno de abajo/derecha (lado de la sombra) es el mas oscuro
                below = y - 1 >= 0 and M[y - 1, x] > 0
                right = x - 1 >= 0 and M[y, x - 1] > 0
                c = r[-1] if (below or right) else r[-2] if len(r) > 2 else r[-1]
                big[y, x, :3] = c; big[y, x, 3] = 255
            im = Image.fromarray(big)
        else:
            im = Image.fromarray(rgb)
        bb = im.getbbox()
        return im.crop(bb) if bb else im


def shadow(w, h, color=(28, 36, 64)):
    """sombra suave eliptica (el juego le pone la opacidad del mapa)"""
    a = Art(w, h)
    m = a.ell(w / 2, h / 2, w / 2, h / 2)
    out = np.zeros((h, w, 4), np.uint8)
    out[m, :3] = color; out[m, 3] = 255
    return Image.fromarray(out)


def sheet(imgs, scale=3, bg=(214, 222, 236), pad=8, width=1400):
    x = y = rowh = 0; pos = []
    for im in imgs:
        w, h = im.width * scale, im.height * scale
        if x + w > width:
            x = 0; y += rowh + pad; rowh = 0
        pos.append((im, x, y)); x += w + pad; rowh = max(rowh, h)
    out = Image.new('RGBA', (width, y + rowh + pad), bg + (255,))
    for im, x, y in pos:
        out.alpha_composite(im.resize((im.width * scale, im.height * scale), Image.NEAREST), (x, y))
    return out
