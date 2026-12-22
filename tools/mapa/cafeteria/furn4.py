"""Muebles de la cafeteria, version 2 (mas detalle: veta, capitone, volumen por bandas y contorno de color).
Reemplaza a los de furn1/2/3 con el mismo nombre y agrega muebles nuevos. Cada funcion -> (imagen, cfg)."""
import numpy as np
from mueble import Art, ramp, top_face, front_face, panel, drawer, legs, lights


def _scale_choque(img, fr):
    """choque como fraccion de la imagen (x, y, w, h en 0..1)"""
    w, h = img.size
    x, y, cw, ch = fr
    return [round(x * w), round(y * h), round(cw * w), round(ch * h)]


# ------------------------------------------------------------------ mesas y asientos
def mesa_redonda_mantel():
    a = Art(64, 54)
    cx = 32
    # pata y pie de madera que asoman bajo el mantel
    a.fill(a.ell(cx, 48.5, 12, 2.5), 'nogal', 3)
    a.fill(a.ell(cx, 48, 11, 2), 'nogal', 2)
    a.setl(a.ell(cx - 2, 47.6, 7, 1.2), 1)
    # falda del mantel: cae del borde de la tapa, con pliegues y borde ondulado
    skirt = a.ell(cx, 16, 31, 15) & (a.ys >= 16)
    skirt |= a.rect(1, 16, 63, 50)
    hem = np.zeros_like(skirt)
    for x in range(1, 63):
        yb = 44 + int(round(1.2 * np.sin(x * 0.55))) + (1 if 12 < x < 52 else 0) + (1 if 22 < x < 42 else 0)
        hem[16:yb + 1, x] = True
    skirt = (skirt & hem) | a.ell(cx, 16, 31, 15)
    a.fill(skirt & (a.ys >= 16), 'blanco', 2)
    for fx in (6, 13, 21, 30, 39, 47, 55):                       # pliegues: sombra a la derecha, luz a la izquierda
        a.setl(skirt & (a.ys > 24) & (a.xs == fx), 3)
        a.setl(skirt & (a.ys > 27) & (a.xs == fx - 1), 1)
    a.setl(skirt & (a.xs > 52) & (a.ys > 16), 3)
    a.setl(skirt & (a.xs < 6) & (a.ys > 18), 1)
    a.setl(a.edge(skirt, 'b') & skirt, 4)
    # banda bordada roja cerca del ruedo
    for x in range(1, 63):
        yb = 40 + int(round(1.2 * np.sin(x * 0.55))) + (1 if 12 < x < 52 else 0) + (1 if 22 < x < 42 else 0)
        if skirt[yb, x]:
            a.fill(a.pix([(x, yb)]), 'rojo', 2 if x % 4 else 1)
    # tapa
    t = a.ell(cx, 16, 31, 15)
    a.fill(t, 'blanco', 1)
    a.setl(a.ell(cx - 6, 11, 14, 5) & t, 0)
    a.setl(a.edge(t, 'b') & t, 2)
    # camino de mesa a cuadros rojo
    run = a.ell(cx, 16, 26, 4.5) & t
    a.fill(run, 'rojo', 2)
    a.setl(run & (((a.xs // 2) + (a.ys // 2)) % 2 == 0), 1)
    a.setl(a.edge(run, 'b') & run, 3)
    img = a.img()
    return img, {'choque': [5, 8, img.width - 10, img.height - 10], 'orden_y': -(img.height - 10)}


def puf_verde():
    a = Art(32, 26)
    cx = 16
    side = a.ell(cx, 15, 15, 9) | a.rect(1, 9, 31, 15)
    side = a.ell(cx, 15.5, 15, 9.5)
    a.fill(side, 'madera', 2)
    a.setl(side & (a.xs > 24), 3)
    a.setl(a.edge(side, 'b') & side, 4)
    a.fill(a.ell(cx, 23.5, 12, 2.2) & ~side, 'nogal', 3)                       # sombra del pie
    top = a.ell(cx, 11.5, 14, 9)
    a.fill(top, 'tela_verde', 2)
    a.shade_round(top, cx, 11.5, 14, base=2)
    a.setl(a.ell(cx - 4, 8, 6, 3) & top, 1)
    inner = a.ell(cx, 11.5, 11, 6.5)
    a.setl(a.edge(inner, 'b') & top, 3)
    for x, y in ((cx, 11), (cx - 6, 10), (cx + 6, 10), (cx - 3, 6), (cx + 3, 6), (cx - 3, 15), (cx + 3, 15)):
        a.setl(a.pix([(x - 1, y), (x, y + 1), (x + 1, y)]), 4)                  # botones en V
    img = a.img()
    return img, {'capa': 'suelo', 'sombra': True}


def _reservado(flip):
    W, Hh = 34, 86
    a = Art(W, Hh)
    # respaldo alto contra la pared (lado exterior) y asiento hacia adentro
    bx0, bx1 = 0, 9
    sx0, sx1 = 9, 31
    # base de madera
    base = a.rect(bx0, Hh - 10, sx1 + 1, Hh)
    a.fill(base, 'roble', 2)
    a.grain(base, seed=3, dens=0.4, knots=False)
    a.setl(a.rect(bx0, Hh - 10, sx1 + 1, Hh - 9), 1)
    a.setl(a.rect(bx0, Hh - 2, sx1 + 1, Hh), 3)
    # costado del respaldo (madera) y su tapa de arriba
    back = a.rect(bx0, 2, bx1, Hh - 10)
    a.fill(back, 'roble', 2)
    a.grain(back, seed=5, horiz=False, dens=0.35)
    a.setl(back & (a.xs == bx1 - 1), 3)
    cap = a.rect(bx0, 0, bx1 + 1, 4)
    a.fill(cap, 'roble', 1); a.setl(a.rect(bx0, 0, bx1 + 1, 1), 0)
    # cojin del respaldo (rojo capitone)
    cush = a.rrect(bx1 - 1, 4, bx1 + 6, Hh - 12, 2)
    a.fill(cush, 'rojo', 2)
    a.setl(cush & (a.xs == bx1 - 1), 3)
    a.setl(cush & (a.xs == bx1 + 4), 1)
    a.tufts(cush, dx=4, dy=7, d=1)
    # asiento
    seat = a.rrect(bx1 + 5, 6, sx1, Hh - 12, 3)
    a.fill(seat, 'rojo', 1)
    a.setl(a.edge(seat, 'r') & seat, 2)
    a.setl(a.edge(seat, 'b') & seat, 3)
    a.setl(seat & (a.ys == (Hh - 12) // 2), 2)                                 # union de dos cojines
    a.setl(seat & (a.ys == (Hh - 12) // 2 + 1), 0)
    a.tufts(seat, dx=7, dy=8, d=1)
    # frente del asiento (cara que mira abajo)
    fr = a.rect(bx1 + 5, Hh - 12, sx1, Hh - 10)
    a.fill(fr, 'rojo', 3)
    img = a.img()
    if flip:
        from PIL import Image
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    return img, {'choque': [1, 2, img.width - 2, img.height - 4], 'orden_y': -(img.height - 18)}


def reservado_der():
    return _reservado(False)


def reservado_izq():
    return _reservado(True)


def banquito():
    a = Art(20, 26)
    legs(a, (3, 14), 9, 25, 3, 'madera_osc')
    a.fill(a.rect(5, 18, 15, 20), 'madera_osc', 3)                            # travesano
    a.setl(a.rect(5, 18, 15, 19), 2)
    top = a.ell(10, 6, 9.5, 5)
    side = a.ell(10, 8, 9.5, 5) & ~top
    a.fill(side, 'madera', 3)
    top_face(a, top, 'madera', seed=2)
    a.setl(a.ell(7, 4.5, 4, 2) & top, 0)
    img = a.img()
    return img, {'choque': [3, img.height - 6, img.width - 6, 6]}


def taburete_barra():
    a = Art(18, 34)
    for x0, x1 in ((3, 5), (13, 15)):
        a.fill(a.line([(x0 + 1, 10), (x0, 33)], 2), 'madera_osc', 2)
    a.fill(a.line([(9, 10), (9, 31)], 2), 'madera_osc', 3)
    a.fill(a.rect(3, 24, 16, 26), 'oro', 2); a.setl(a.rect(3, 24, 16, 25), 1)     # aro de laton
    side = a.ell(9, 8, 8.5, 4.5)
    a.fill(side, 'vino', 3)
    top = a.ell(9, 6, 8.5, 4.5)
    a.fill(top, 'rojo', 2)
    a.shade_round(top, 9, 6, 8.5)
    a.setl(a.ell(7, 4.5, 3.5, 1.6) & top, 0)
    a.setl(a.pix([(8, 6), (9, 7), (10, 6)]), 4)
    img = a.img()
    return img, {'choque': [3, img.height - 6, img.width - 6, 6]}


# ------------------------------------------------------------------ alfombras y tapetes
def alfombra_peluda():
    a = Art(120, 62)
    rs = np.random.RandomState(1)
    base = a.ell(60, 31, 58, 29)
    # borde de pelo: mechones redondos alrededor
    fur = base.copy()
    for k in range(70):
        th = k / 70 * 2 * np.pi
        r = 1.0 + rs.uniform(-0.04, 0.05)
        cx, cy = 60 + 56 * r * np.cos(th), 31 + 27.5 * r * np.sin(th)
        fur |= a.ell(cx, cy, rs.uniform(2.4, 3.6), rs.uniform(1.8, 2.6))
    a.fill(fur, 'blanco', 2)
    a.setl(fur & ~a.ell(60, 31, 55, 26.5), 3)
    a.setl(fur & ~a.ell(60, 31, 55, 26.5) & (a.ys < 26), 2)
    a.setl(a.edge(fur, 'b') & fur, 4)
    # mechones internos: arcos cortos en racimos (luz arriba, sombra abajo)
    for _ in range(26):
        x, y = rs.randint(14, 104), rs.randint(10, 50)
        if not a.ell(60, 31, 48, 20)[y, x]:
            continue
        a.setl(a.pix([(x - 1, y + 1), (x, y + 1), (x + 1, y + 1), (x + 2, y)]), 3)
        a.setl(a.pix([(x - 1, y), (x, y), (x + 1, y)]), 1)
    a.setl(a.ell(46, 22, 26, 8) & base & (a.l == 2), 1)
    img = a.img()
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def alfombra_roja():
    W, Hh = 136, 78
    a = Art(W, Hh)
    a.fill(a.rect(6, 2, W - 6, Hh - 2), 'vino', 2)
    # flecos en los extremos
    for x in range(1, 6):
        for y in range(4, Hh - 4, 2):
            a.fill(a.pix([(x, y), (W - 1 - x, y)]), 'crema', 1 + (x == 1))
    # bandas del borde
    a.fill(a.rect(6, 2, W - 6, Hh - 2) & ~a.rect(9, 5, W - 9, Hh - 5), 'azul', 3)
    a.fill(a.rect(9, 5, W - 9, Hh - 5) & ~a.rect(14, 10, W - 14, Hh - 10), 'rojo', 2)
    # zigzag dorado en la banda
    for x in range(10, W - 10):
        y = 7 + (x % 4 if x % 8 < 4 else 4 - x % 4) // 2
        a.fill(a.pix([(x, y), (x, Hh - 1 - y)]), 'oro', 2)
    for y in range(10, Hh - 10):
        x = 11 + (y % 4 if y % 8 < 4 else 4 - y % 4) // 2
        a.fill(a.pix([(x, y), (W - 1 - x, y)]), 'oro', 2)
    a.fill(a.rect(14, 10, W - 14, Hh - 10) & ~a.rect(15, 11, W - 15, Hh - 11), 'oro', 3)
    # campo y medallon
    cx, cy = W // 2, Hh // 2
    dia = np.abs(a.xs + 0.5 - cx) / 30 + np.abs(a.ys + 0.5 - cy) / 19
    a.fill((dia <= 1) & (dia > 0.86), 'oro', 2)
    a.fill((dia <= 0.86), 'azul', 3)
    a.fill((dia <= 0.62), 'rojo', 1)
    a.fill((dia <= 0.40), 'oro', 2)
    a.fill((dia <= 0.22), 'vino', 1)
    for sx in (-1, 1):                                                         # esquinas del campo
        for sy in (-1, 1):
            ex, ey = cx + sx * 46, cy + sy * 20
            d2 = np.abs(a.xs + 0.5 - ex) / 9 + np.abs(a.ys + 0.5 - ey) / 6
            a.fill(d2 <= 1, 'oro', 2); a.fill(d2 <= 0.55, 'azul', 3)
    # motas florales en el campo
    for x in range(22, W - 22, 8):
        for y in range(16, Hh - 16, 8):
            if dia[y, x] > 1.12 and (np.abs(x - cx) < 36 or np.abs(y - cy) > 8):
                a.fill(a.pix([(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)]), 'rojo', 1)
    # luz suave de la ventana en el lado de arriba (bloque, sin degradado)
    a.lvl(a.rect(6, 2, W - 6, 4), -1)
    img = a.img()
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def tapete_entrada():
    a = Art(60, 28)
    m = a.rrect(0, 0, 60, 28, 3)
    a.fill(m, 'vino', 2)
    a.setl(a.edge(m, 't') & m, 1)
    inner = a.rect(4, 4, 56, 24)
    a.fill(inner, 'pan', 2)
    for y in range(4, 24):                                                    # trenzado de fibra
        for x in range(4, 56):
            if (x + (y // 2) * 2) % 4 == 0:
                a.setl(a.pix([(x, y)]), 3)
    a.setl(a.rect(4, 4, 56, 5), 4)
    # copo de nieve en el centro
    cx, cy = 30, 14
    pts = [(cx + d, cy) for d in range(-5, 6)] + [(cx, cy + d) for d in range(-5, 6)]
    pts += [(cx + d, cy + d) for d in range(-3, 4)] + [(cx + d, cy - d) for d in range(-3, 4)]
    a.fill(a.pix(pts), 'crema', 0)
    a.fill(a.pix([(cx - 1, cy - 4), (cx + 1, cy - 4), (cx - 1, cy + 4), (cx + 1, cy + 4), (cx - 4, cy - 1), (cx - 4, cy + 1), (cx + 4, cy - 1), (cx + 4, cy + 1)]), 'crema', 0)
    img = a.img()
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


OBJS = {
    'mesa-redonda-mantel': mesa_redonda_mantel, 'puf-verde': puf_verde,
    'reservado-der': reservado_der, 'reservado-izq': reservado_izq,
    'banquito': banquito, 'taburete-barra': taburete_barra,
    'alfombra-peluda': alfombra_peluda, 'alfombra-roja': alfombra_roja, 'tapete-entrada': tapete_entrada,
}
