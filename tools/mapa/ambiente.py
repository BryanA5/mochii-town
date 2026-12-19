"""Tus dibujos nuevos de assets/MiscreacionesLibreSprites llevados al mapa (a escala del juego, con variantes
de color), escritos en assets/mapa/propios/ con su .json (choque, capa, luces). Despues corre
python tools/mapa/agregar_objeto.py para sumarlos al tileset.

- cojin.png            -> cojin-rojo, cojin-verde (reemplazan a los viejos) y cojin-morado/azul/celeste/amarillo
- regalo1..3.png       -> regalo-1..3 (reemplazan a los viejos) y regalo-N-b / regalo-N-c (otros colores)
- poste_madera_con_farol / _2faroles -> poste-farol-celeste/-morado, poste-2faroles-celeste/-morado (con luz)
- farol.png, farol_redondo.png -> farolito-<color>, farol-redondo-<color> (chicos, con luz)
                                   y farol-redondo-colgado-<color> (cuelga de un arbol: se pone delante del tronco)
- arbol_nevado_2.png   -> arbol-nevado-2 y arbol-nevado-2-espejo
- arbusto1.png / arbusto2.png -> reemplazan a arbusto-redondo y matorral
"""
import colorsys, json, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mios  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'assets', 'mapa', 'propios')
os.makedirs(OUT, exist_ok=True)

# colores de las linternas: tono (grados) y color de su luz
COLORES = {
    'celeste': (197, '#8fe3ff'), 'morado': (282, '#d39bff'), 'rosa': (318, '#ff9be0'),
    'ambar': (36, '#ffd296'), 'verde': (128, '#a8ffb0'), 'azul': (225, '#9bb6ff'),
}


def hsv_arrays(img):
    a = np.array(img).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a[..., :3].max(2), a[..., :3].min(2)
    d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rr = m & (mx == r); gg = m & (mx == g) & ~rr; bb = m & ~rr & ~gg
    h[rr] = ((g - b)[rr] / d[rr]) % 6
    h[gg] = (b - r)[gg] / d[gg] + 2
    h[bb] = (r - g)[bb] / d[bb] + 4
    h = h * 60
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    return a, h, s, mx


def set_hue(img, sel_fn, new_hue_fn):
    """Cambia el tono de los pixeles elegidos (saturacion y brillo se quedan)."""
    a, h, s, v = hsv_arrays(img)
    sel = sel_fn(h, s, v) & (a[..., 3] > 0)
    out = np.array(img).copy()
    for y, x in zip(*np.nonzero(sel)):
        nh = new_hue_fn(h[y, x]) % 360
        r, g, b = colorsys.hsv_to_rgb(nh / 360, s[y, x], v[y, x])
        out[y, x, :3] = [round(r * 255), round(g * 255), round(b * 255)]
    return Image.fromarray(out, 'RGBA')


def near(h, c, w):
    return np.abs(((h - c + 180) % 360) - 180) < w


def hue_of(img, min_s=0.35, skip_wood=False):
    """Tono dominante de los pixeles saturados."""
    _, h, s, v = hsv_arrays(img)
    sel = (s > min_s) & (v > 0.3) & (np.array(img)[..., 3] > 0)
    if skip_wood:
        sel &= ~((h > 8) & (h < 50))
    hist, edges = np.histogram(h[sel], bins=36, range=(0, 360))
    return float(edges[hist.argmax()] + 5)


def recolor_main(img, target, width=45, min_s=0.3, skip_wood=False):
    """El color principal (p. ej. la tela de la linterna) pasa a `target` grados.
    skip_wood: no cuenta los tonos de madera (cafe) al buscarlo."""
    c = hue_of(img, min_s, skip_wood)
    return set_hue(img, lambda h, s, v: (s > min_s) & near(h, c, width), lambda _: target)


def glow_center(img, hue, width=40, min_s=0.3):
    """Centro (x, y) de los pixeles de ese tono, en el PNG."""
    _, h, s, v = hsv_arrays(img)
    ys, xs = np.nonzero((s > min_s) & near(h, hue, width) & (np.array(img)[..., 3] > 0))
    return (float(xs.mean()), float(ys.mean())) if len(xs) else None


def save(img, name, cfg):
    img.save(os.path.join(OUT, name + '.png'))
    json.dump(cfg, open(os.path.join(OUT, name + '.json'), 'w', encoding='utf8'))
    print(f'{name}: {img.size[0]}x{img.size[1]}')


def luz(img, cx, cy, radio, color):
    """dx,dy,radio,#color,alto: el halo en el suelo debajo de (cx, cy), su brillo a la altura de la linterna."""
    w, h = img.size
    return f'{round(cx - w / 2)},0,{radio},{color},{round(h - cy)}'


def base_choque(img, alto=8, inset=2):
    a = np.array(img)[..., 3] > 0
    xs = np.nonzero(a.any(0))[0]
    h = img.size[1]
    return [int(xs.min()) + inset, h - alto, int(xs.max() - xs.min()) + 1 - 2 * inset, alto]


def main():
    # ---- cojines (en el suelo, sin choque)
    cojin = mios.convert('cogin.png', height=26)
    for nombre, tono in [('rojo', None), ('verde', 140), ('morado', 282), ('azul', 222), ('celeste', 195), ('amarillo', 46)]:
        im = cojin if tono is None else recolor_main(cojin, tono, width=40)
        save(im, f'cojin-{nombre}', {'capa': 'suelo', 'sombra': True})

    # ---- regalos: el de siempre y dos combinaciones mas (todo el color gira)
    for i, (f, alto) in enumerate([('regalo1.png', 26), ('regalo2.png', 28), ('regalo3.png', 27)], 1):
        im = mios.convert(f, height=alto)
        save(im, f'regalo-{i}', {'choque': base_choque(im, 6)})
        for suf, giro in [('b', 120), ('c', 220)]:
            save(set_hue(im, lambda h, s, v: s > 0.3, lambda h, g=giro: h + g), f'regalo-{i}-{suf}', {'choque': base_choque(im, 6)})

    # ---- postes de madera con faroles colgando (celeste y morado), cada farol alumbra de su color
    for f, nombre, alto in [('poste_madera_con_farol.png', 'poste-farol', 104), ('poste_madera_con_2faroles.png', 'poste-2faroles', 108)]:
        im = mios.convert(f, height=alto)
        base_hue = hue_of(im, 0.4)
        for color in ('celeste', 'morado'):
            tono, lcol = COLORES[color]
            v = recolor_main(im, tono, width=35, min_s=0.35, skip_wood=True)
            # una luz por farol: a cada lado del poste si hay dos
            _, h, s, val = hsv_arrays(v)
            ys, xs = np.nonzero((s > 0.35) & near(h, tono, 30) & (np.array(v)[..., 3] > 0))
            groups = [xs < v.size[0] / 2, xs >= v.size[0] / 2] if nombre == 'poste-2faroles' else [np.ones_like(xs, bool)]
            luces = ';'.join(luz(v, xs[g].mean(), ys[g].mean(), 95, lcol) for g in groups if g.any())
            # choque: solo el palo (en el medio de la base)
            a = np.array(v)[..., 3] > 0
            bx = np.nonzero(a[-4:].any(0))[0]
            cx = (bx.min() + bx.max()) / 2
            save(v, f'{nombre}-{color}', {'choque': [int(cx - 9), v.size[1] - 8, 18, 8], 'luces': luces})
        _ = base_hue

    # ---- faroles chicos en el suelo y faroles redondos (tambien colgados de los arboles)
    farol = mios.convert('farol.png', height=30)
    redondo = mios.convert('farol_redondo.png', height=20)
    for color, (tono, lcol) in COLORES.items():
        v = recolor_main(farol, tono, width=40, min_s=0.35)
        c = glow_center(v, tono) or (v.size[0] / 2, v.size[1] / 2)
        save(v, f'farolito-{color}', {'choque': base_choque(v, 5), 'luces': luz(v, c[0], c[1], 55, lcol)})
        r = recolor_main(redondo, tono, width=40, min_s=0.35)
        c = glow_center(r, tono) or (r.size[0] / 2, r.size[1] / 2)
        save(r, f'farol-redondo-{color}', {'choque': base_choque(r, 5), 'luces': luz(r, c[0], c[1], 50, lcol)})
        # colgado: un cordel arriba y aire debajo (su punto de apoyo queda en el suelo, delante del arbol)
        CORDEL, AIRE = 8, 46
        w, hh = r.size
        col = Image.new('RGBA', (w, CORDEL + hh + AIRE), (0, 0, 0, 0))
        col.alpha_composite(r, (0, CORDEL))
        for y in range(CORDEL + 2):
            col.putpixel((w // 2, y), (74, 52, 46, 255))
        cy = CORDEL + c[1]
        save(col, f'farol-redondo-colgado-{color}', {'choque': None, 'sombra': False, 'luces': luz(col, c[0], cy, 50, lcol)})

    # ---- arbol nuevo (y volteado)
    arbol = mios.convert('arbol_nevado_2.png', height=168)
    # choque como los otros arboles: una franja de 18 px en la base, casi del ancho de la copa
    w, h = arbol.size
    ch = {'choque': [round(w * 0.07), h - 19, round(w * 0.86), 18]}
    save(arbol, 'arbol-nevado-2', ch)
    save(mios.espejo(arbol), 'arbol-nevado-2-espejo', ch)

    # ---- arbustos que reemplazan a los viejos (mismo nombre: todos los del mapa cambian)
    save(mios.convert('arbusto1.png', width=42), 'arbusto-redondo', {})
    save(mios.convert('arbusto2.png', width=34), 'matorral', {'choque': None})


if __name__ == '__main__':
    main()
