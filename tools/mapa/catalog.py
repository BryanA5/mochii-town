"""Catalogo de objetos: genera PNG, sombra, punto de apoyo, zona de choque y luces.
Dibujo (estilo 3/4 cenital, bloques limpios y sombras frias): arbol.py, pino.py, objetos.py, colina.py
y la paleta/herramientas en pt.py."""
import numpy as np
from PIL import Image
import pt
import objetos as OB
import objetos2 as O2
import mios
import colina as CL
from arbol import make_tree
from pino import make_pine

SHADOW_COL = (28, 36, 64, 255)


def canopy_shadow(img, base_y, sx=0.9, sy=0.32, dx=6, extra=None):
    """sombra = silueta aplastada, apoyada en la base y corrida a la derecha"""
    a = np.array(img)[..., 3] > 0
    h, w = a.shape
    ys, xs = np.nonzero(a)
    top = ys.min()
    sh_h = max(4, int((base_y - top) * sy))
    sw = int(w * sx)
    m = Image.fromarray((a * 255).astype(np.uint8)).resize((sw, sh_h), Image.NEAREST)
    m = np.array(m) > 0
    W = w + 2 * abs(dx) + 8
    out = np.zeros((h + 6, W), bool)
    ox = (W - sw) // 2 + dx
    oy = base_y - sh_h + 4
    out[oy:oy + sh_h, ox:ox + sw] |= m[: max(0, min(sh_h, out.shape[0] - oy))]
    return out, (W - w) // 2


def ellipse_shadow(w, h, rx, ry, dx=0, dy=0):
    """sombra eliptica con borde organico (no un ovalo perfecto)"""
    W, H = int(rx * 2 + 4 + abs(dx) * 2), int(ry * 2 + 4)
    return pt.ellipse(W, H, W / 2 + dx, H / 2, rx, ry, 0.06, int(rx * 7 + ry), (3, 5, 7))


def to_png(mask):
    a = np.zeros(mask.shape + (4,), np.uint8)
    a[mask] = SHADOW_COL
    return Image.fromarray(a, 'RGBA')


# nombre -> dict(img, ancla(ax,ay), choque [(x,y,w,h)...] en la imagen, sombra, capa, luces, frames)
CAT = {}
# luces: (dx, dy, radio, color) respecto al punto de apoyo (centro de la base)
WARM = '#ffad55'
FIRE = '#ff8636'


def add(name, cv, col, capa='objeto', shadow='ell', sh=None, frames=None, luces=None, props=None):
    img = cv.img() if hasattr(cv, 'img') else cv
    w, h = img.size
    ax, ay = w // 2, h - 1
    if col is not None and not isinstance(col, list):
        col = [col]
    e = dict(img=img, ancla=(ax, ay), choque=col, capa=capa)
    if frames:
        e['frames'] = [f.img() if hasattr(f, 'img') else f for f in frames]
    if luces:
        e['luces'] = luces
    if props:
        e['props'] = props
    if shadow == 'canopy':
        m, offx = canopy_shadow(img, h - 1, **(sh or {}))
        ys, xs = np.nonzero(m)
        y0 = ys.min(); m = m[y0:ys.max() + 1, xs.min():xs.max() + 1]
        e['sombra'] = (to_png(m), xs.min() - offx - ax, y0 - ay)
    elif shadow == 'ell':
        rx, ry, dx, dy = sh
        m = ellipse_shadow(w, h, rx, ry, dx)
        e['sombra'] = (to_png(m), -m.shape[1] // 2, -m.shape[0] // 2 + dy)
    elif shadow == 'rect':
        x0, y0, sw, shh = sh                     # en coordenadas de la imagen
        m = np.ones((shh, sw), bool)
        e['sombra'] = (to_png(m), x0 - ax, y0 - ay)
    CAT[name] = e


# Alto de la zona de choque de los arboles (px a escala normal, crece con el tamano)
TREE_CHOQUE_ALTO = 18
WARM = '#ffd296'          # luz calida de faroles (ambar/durazno)
FIRE = '#ffb070'          # fuego


def tree_choque(img, k=1.0, frac=1.0):
    """arbol: tan ancho como la copa (de hoja a hoja), en la base del tronco"""
    a = np.array(img)[..., 3] > 0
    h = a.shape[0]
    xs = np.nonzero(a.any(axis=0))[0]
    x0, x1 = int(xs.min()) + 3, int(xs.max()) - 3
    if frac < 1:
        c, hw = (x0 + x1) / 2, (x1 - x0) / 2 * frac
        x0, x1 = int(c - hw), int(c + hw)
    hh = max(12, int(round(TREE_CHOQUE_ALTO * k)))
    return (x0, h - 1 - hh, x1 - x0 + 1, hh)


def add_tree(name, kind, k=1.0, seed=1, hiedra=False):
    cv, base = make_tree(kind, k, seed, hiedra)
    img = cv.img().crop((0, 0, cv.w, base + 3))
    w = img.width
    add(name, img, tree_choque(img, k), shadow='ell', sh=(w * 0.4, w * 0.12, 6, -4))


def add_pine(name, k=1.0, seed=3, tiers=5, deco=False, luces=None):
    cv, base = make_pine(k, seed, tiers, deco)
    img = cv.img().crop((0, 0, cv.w, base + 2))
    w = img.width
    add(name, img, tree_choque(img, k, 0.92), shadow='ell', sh=(w * 0.38, w * 0.11, 6, -3), luces=luces)


def light_list(cv, lights, ground_dy=-3, r=110, col=WARM):
    """luz: halo en el suelo debajo de la linterna y brillo en la linterna (alto = distancia hasta ella)"""
    ax, ay = cv.w // 2, cv.h - 1
    out = []
    for lx, ly in lights:
        gy = ground_dy
        out.append((int(round(lx - ax)), gy, r, col, int(round(ay + gy - ly))))
    return out


FACE_H = CL.FACE + CL.LIP + 4


def build():
    CAT.clear()
    # ---------------------------------------------------- arboles y pinos
    add_tree('arbol-ancho', 'ancho', 1.0, 1)
    add_tree('arbol-alto', 'alto', 1.0, 4)
    add_tree('arbol-hiedra', 'ancho', 1.0, 7, True)
    for kind, s, nm, hv in (('ancho', 11, 'ancho', False), ('alto', 14, 'alto', False), ('ancho', 17, 'hiedra', True)):
        add_tree(f'arbol-{nm}-chico', kind, 0.82, s, hv)
        add_tree(f'arbol-{nm}-grande', kind, 1.16, s + 1, hv)
    add_pine('pino', 1.0, 3, 5)
    add_pine('pino-alto', 1.12, 5, 5)
    add_pine('pino-mediano', 0.88, 15, 4)
    add_pine('pino-chico', 0.75, 8, 3)
    add_pine('pino-grande', 1.25, 13, 5)
    if mios.disponible(mios.NAVIDAD):
        # tu arbol de navidad; sus bolas, guirnaldas y focos pasan a los colores que el juego enciende de noche
        img = mios.recolor(mios.convert(mios.NAVIDAD, height=232, ncol=40),
                           {'#940720': '#c14240', '#fbbc2b': '#f9c957', '#f3ebcc': '#c9b27a', '#cfae76': '#c9b27a'})
    else:
        cv, base = O2.pino_navidad()
        img = cv.img().crop((0, 0, cv.w, base + 2))
    add('pino-navidad', img, tree_choque(img, 1.15, 0.92), shadow='ell', sh=(img.width * 0.38, img.width * 0.11, 6, -3),
        luces=[(0, -4, 140, '#ffe0a8', 100)])
    # ---------------------------------------------------- tus arboles, pino y trineo (assets/MiscreacionesLibreSprites)
    if mios.disponible():
        for suf, k in (('', 1.0), ('-chico', 0.84), ('-grande', 1.16)):
            img = mios.convert(mios.ARBOL, height=round(168 * k))
            for esp, im in (('', img), ('-espejo', mios.espejo(img))):
                add(f'arbol-nevado{suf}{esp}', im, tree_choque(im, k, 0.9), shadow='ell',
                    sh=(im.width * 0.42, im.width * 0.12, 6, -4))
            img = mios.convert(mios.PINO, height=round(196 * k))
            for esp, im in (('', img), ('-espejo', mios.espejo(img))):
                add(f'pino-nevado{suf}{esp}', im, tree_choque(im, k, 0.85), shadow='ell',
                    sh=(im.width * 0.4, im.width * 0.11, 6, -3))
        img = mios.convert(mios.TRINEO, width=74)
        for esp, im in (('', img), ('-espejo', mios.espejo(img))):
            add(f'trineo{esp}', im, (6, im.height - 24, im.width - 12, 20), shadow='ell', sh=(im.width * 0.44, 6, 2, -4))
    frs = [O2.farolito(i) for i in range(4)]
    cv, li = frs[0]
    add('farolito', cv, (4, cv.h - 11, cv.w - 8, 10), shadow='ell', sh=(10, 3, 2, -2), frames=[f[0] for f in frs],
        luces=light_list(cv, [li], -3, 95))
    # ---------------------------------------------------- objetos
    cv, col = OB.tocon()
    add('tocon', cv, col, shadow='ell', sh=(20, 5, 3, -3))
    cv, col = OB.banca()
    # se puede pisar el asiento: el choque es solo el respaldo y el orden con los personajes va en orden_y
    add('banca', cv, (3, 8, 80, 16), shadow='ell', sh=(42, 6, 3, -3), props={'orden_y': -26})
    frs = [OB.farol_doble(i) for i in range(4)]
    cv, col, li = frs[0]
    add('farol-doble', cv, col, shadow='ell', sh=(30, 5, 4, -2), frames=[f[0] for f in frs],
        luces=light_list(cv, li, -3, 105))
    frs = [OB.farol(i) for i in range(4)]
    cv, col, li = frs[0]
    add('farol', cv, col, shadow='ell', sh=(18, 5, 2, -2), frames=[f[0] for f in frs],
        luces=light_list(cv, li, -3, 105))
    fr = [OB.antorcha(i) for i in range(4)]
    add('antorcha', fr[0], (3, fr[0].h - 9, fr[0].w - 6, 8), shadow='ell', sh=(6, 2, 3, -1), frames=fr,
        luces=[(0, -2, 80, FIRE, fr[0].h - 8)])
    cv, col = OB.roca()
    add('roca-nevada', cv, col, shadow='ell', sh=(cv.w * .46, 5, 4, -3))
    cv, col = OB.roca(11, 56, 42)
    add('roca-nevada-chica', cv, col, shadow='ell', sh=(cv.w * .46, 4, 3, -2))
    cv, col = OB.arbusto()
    add('arbusto-nevado', cv, col, shadow='ell', sh=(cv.w * .46, 5, 4, -3))
    cv, col = OB.arbusto(19, 48, 44)
    add('arbusto-nevado-chico', cv, col, shadow='ell', sh=(cv.w * .46, 4, 3, -2))
    cv, col = OB.piedras()
    add('piedras-nevadas', cv, col, shadow='ell', sh=(cv.w * .44, 4, 3, -3))
    add('cojin-rojo', OB.cojin('rojo'), None, capa='suelo', shadow=None)
    add('cojin-verde', OB.cojin('verde'), None, capa='suelo', shadow=None)
    cv, col = OB.cerca()
    add('cerca', cv, col, shadow='rect', sh=(4, cv.h - 6, cv.w - 6, 5))
    cv, col = OB.cerca(rota=True)
    add('cerca-rota', cv, col, shadow='rect', sh=(4, cv.h - 6, cv.w - 6, 5))
    cv, col = OB.cerca(n=2)
    add('cerca-corta', cv, col, shadow='rect', sh=(4, cv.h - 6, cv.w - 6, 5))
    # ---------------------------------------------------- colinas
    face_col = (0, CL.LIP, 32, CL.FACE)
    for v in range(3):
        add(f'colina-pared-{v + 1}', CL.face_module(v), face_col, shadow='rect', sh=(0, FACE_H - 4, 32, 12))
    add('colina-pared-fin-izq', CL.face_module(3, 'izq'), (6, CL.LIP, 26, CL.FACE), shadow='rect', sh=(4, FACE_H - 4, 28, 12))
    add('colina-pared-fin-der', CL.face_module(4, 'der'), (0, CL.LIP, 26, CL.FACE), shadow='rect', sh=(0, FACE_H - 4, 28, 12))
    add('colina-borde-izq', CL.side_module('izq'), (2, 0, 12, 32), shadow=None)
    add('colina-borde-der', CL.side_module('der'), (0, 0, 12, 32), shadow=None)
    add('colina-escalera', CL.escalera(64), None, capa='suelo', shadow=None)
    # ---------------------------------------------------- objetos pequenos
    fr = [OB.fogata(i) for i in range(4)]
    add('fogata', fr[0], (6, fr[0].h - 16, fr[0].w - 12, 12), shadow=None, frames=fr, luces=[(0, -8, 140, FIRE, 12)])
    c = OB.caramelo()
    add('poste-caramelo', c, (3, c.h - 8, 12, 7), shadow='ell', sh=(8, 3, 2, -2))
    ct = OB.cartel()
    add('cartel', ct, (10, ct.h - 7, 14, 6), shadow='ell', sh=(10, 2, 3, 0))
    for v in (1, 2, 3):
        g = O2.regalo(v)
        add(f'regalo-{v}', g, O2.bbox_col(g, 0.45, 1), shadow='ell', sh=(11, 3, 2, -1))
    # ---------------------------------------------------- relleno: piedras, matas, arbustos, arbolitos, troncos
    def small(name, cv, col, shw=0.46, shh=4):
        add(name, cv, col, shadow='ell', sh=(cv.w * shw, shh, 3, -2))
    small('piedrita', O2.piedrita(), None, 0.4, 2)
    small('piedrita-2', O2.piedrita(5), None, 0.4, 2)
    for nm in ('rocas', 'rocas-grandes', 'roca-musgo', 'roca-musgo-alta', 'roca-hiedra'):
        cv = O2.CATALOGO[nm]()
        small(nm, cv, O2.bbox_col(cv, 0.42))
    small('matita', O2.matita(), None, 0.4, 3)
    small('matorral', O2.matorral(), None, 0.42, 3)
    for nm in ('arbusto-roseta', 'planta-hojas', 'arbusto-redondo', 'arbusto-grande', 'arbusto-bajo'):
        cv = O2.CATALOGO[nm]()
        small(nm, cv, O2.bbox_col(cv, 0.35, 3))
    cv = O2.tronco_caido()
    small('tronco-caido', cv, (8, cv.h - 22, cv.w - 12, 18), 0.44, 5)
    cv = O2.tronco_hueco()
    small('tronco-hueco', cv, (6, 10, cv.w - 12, cv.h - 14), 0.36, 6)
    for nm, fn, k in (('arbolito', O2.arbolito, 0.85), ('arbolito-grande', O2.arbolito_grande, 1.0), ('arbol-flaco', O2.arbol_flaco, 0.9)):
        cv, base = fn()
        img = cv.img().crop((0, 0, cv.w, base + 3))
        add(nm, img, tree_choque(img, k, 0.9), shadow='ell', sh=(img.width * 0.42, img.width * 0.13, 4, -3))
    for nm, fn in (('arbolito-joven', O2.arbolito_joven), ('arbolito-pelado', O2.arbolito_pelado)):
        cv, base = fn()
        img = cv.img().crop((0, 0, cv.w, base + 3))
        # palito: choque un poco mas grueso que el tronco
        add(nm, img, (img.width // 2 - 6, img.height - 10, 12, 9), shadow='ell', sh=(img.width * 0.4, 3, 3, -2))
    m = OB.muneco()
    add('muneco-nieve', m, (6, m.h - 12, 22, 10), shadow='ell', sh=(13, 3, 4, -1))
    add('manta-picnic', OB.manta(), None, capa='suelo', shadow=None)
    add('canasta', OB.canasta(), (2, 10, 18, 9), shadow='ell', sh=(9, 2, 2, 0))
    add_comida()
    return CAT


def add_comida():
    """Comida (comida.py). Las que se comen llevan comida=<nombre> y reaparece=<segundos>: al
    recogerla desaparece del mapa, vuelve a salir en el mismo sitio y el jugador la lleva en la mano
    (assets/sprites/comida/). Plato, sandia entera y la manta a cuadros son solo decoracion."""
    import comida as CO
    for nm, fn in CO.COMIDAS.items():
        cv = fn()
        add(nm, cv, None, shadow='ell', sh=(max(3, cv.w * 0.4), max(2, cv.h * 0.13), 1, -1),
            props={'comida': nm, 'reaparece': 20})
    # el plato va en la capa objetos (sobre la manta) y ordena por su borde de arriba: lo que se pone
    # encima se dibuja delante
    add('plato', CO.plato(), None, shadow=None, props={'orden_y': -12})
    s = CO.sandia()
    add('sandia', s, (3, s.h - 11, s.w - 6, 9), shadow='ell', sh=(s.w * 0.45, 3, 3, -1))
    add('manta-cuadros', CO.manta_cuadros(), None, capa='suelo', shadow=None)
    add('manta-cuadros-chica', CO.manta_cuadros(74, 50, 4, 3), None, capa='suelo', shadow=None)


if __name__ == '__main__':
    build()
    for k, e in CAT.items():
        print(k, e['img'].size, e['choque'], e.get('luces'))
