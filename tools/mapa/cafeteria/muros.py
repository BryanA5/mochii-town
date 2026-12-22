"""Caras de muro de la cafeteria con mas detalle (papel tapiz con motivo, molduras, zocalo con paneles y veta,
azulejos biselados en la cocina). Reescribe SOLO las casillas de muro de interior.png (4-6 salon, 7-9 cocina);
el remate de arriba y el rodapie quedan iguales para que calcen con las esquinas.
python tools/mapa/cafeteria/muros.py assets/mapa/interiores/interior.png"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from arte3 import Art, ramp

T = 32
POS = {'salon': (4, 5, 6), 'cocina': (7, 8, 9)}
MATS = {'papel': ramp('#e9a252', step=0.06), 'papel2': ramp('#d98a4a', step=0.06), 'moldura': ramp('#eed8b2', step=0.06),
        'zocalo': ramp('#b8784a', step=0.075), 'estuco': ramp('#cf744c', step=0.05), 'azulejo': ramp('#ece3d2', step=0.05),
        'talavera': ramp('#3e6eb0', step=0.08), 'viga': ramp('#7a4a30', step=0.07)}


def tile_pos(i):
    return (i % 8) * T, (i // 8) * T


def salon(a):
    # moldura de arriba (corona) 8..14
    a.fill(a.rect(0, 8, T, 14), 'moldura', 1)
    a.setl(a.rect(0, 8, T, 9), 0); a.setl(a.rect(0, 10, T, 11), 2); a.setl(a.rect(0, 12, T, 13), 1)
    a.setl(a.rect(0, 13, T, 14), 3)
    # papel tapiz 14..60: rayas anchas de dos tonos y un motivo de rombo con punto (se repite cada 16 px)
    wp = a.rect(0, 14, T, 60)
    a.fill(wp, 'papel', 2)
    for x0 in (0, 16):
        a.fill(a.rect(x0 + 10, 14, x0 + 16, 60), 'papel2', 2)
        a.fill(a.rect(x0 + 10, 14, x0 + 11, 60), 'papel2', 3)
    for j, y in enumerate(range(20, 60, 12)):
        for x0 in (0, 16):
            cx = x0 + 5
            cy = y
            pts = [(cx, cy - 2), (cx - 1, cy - 1), (cx + 1, cy - 1), (cx - 2, cy), (cx + 2, cy), (cx - 1, cy + 1),
                   (cx + 1, cy + 1), (cx, cy + 2)]
            a.fill(a.pix(pts), 'papel', 0 if j % 2 == 0 else 1)
            a.fill(a.pix([(cx, cy)]), 'papel2', 3)
            a.fill(a.pix([(x0 + 13, y + 6)]), 'papel2', 1)
    a.setl(a.rect(0, 14, T, 16), 3)                                       # sombra bajo la moldura
    # baranda 60..65
    a.fill(a.rect(0, 60, T, 65), 'zocalo', 1)
    a.setl(a.rect(0, 60, T, 61), 0); a.setl(a.rect(0, 62, T, 63), 2); a.setl(a.rect(0, 64, T, 65), 3)
    # zocalo con panel 65..88
    z = a.rect(0, 65, T, 88)
    a.fill(z, 'zocalo', 2)
    a.setl(a.rect(0, 65, T, 67), 3)
    p = a.rect(3, 69, 29, 85)
    a.fill(p, 'zocalo', 2)
    a.setl(a.rect(3, 69, 29, 70), 4); a.setl(a.rect(3, 69, 4, 85), 3)
    a.setl(a.rect(4, 84, 29, 85), 1); a.setl(a.rect(28, 70, 29, 85), 1)
    a.fill(a.rect(6, 72, 26, 82), 'zocalo', 1)
    a.setl(a.rect(6, 72, 26, 73), 3); a.setl(a.rect(6, 81, 26, 82), 0)
    a.grain(a.rect(7, 73, 25, 81), seed=2, horiz=True, dens=0.35, knots=False)
    a.grain(a.rect(0, 67, 3, 88) | a.rect(29, 67, 32, 88), seed=5, horiz=False, dens=0.5, knots=False)


def cocina(a):
    # viga y estuco 8..52
    a.fill(a.rect(0, 8, T, 13), 'viga', 2)
    a.setl(a.rect(0, 8, T, 9), 1); a.setl(a.rect(0, 12, T, 13), 4)
    a.grain(a.rect(0, 9, T, 12), seed=3, dens=0.6, knots=False)
    st = a.rect(0, 13, T, 52)
    a.fill(st, 'estuco', 2)
    a.setl(a.rect(0, 13, T, 15), 3)
    for (x, y, w, h) in ((4, 22, 5, 2), (20, 30, 4, 2), (11, 40, 6, 2), (26, 19, 3, 1), (2, 46, 3, 1)):
        a.setl(a.rect(x, y, x + w, y + h), 3)                              # manchas del estuco (racimos)
        a.setl(a.rect(x + 1, y - 1, x + w - 1, y), 1)
    # guarda de talavera 52..58
    a.fill(a.rect(0, 52, T, 58), 'azulejo', 1)
    for x0 in range(0, T, 8):
        cx, cy = x0 + 3.5, 55
        a.fill(a.ell(cx + 0.5, cy, 3, 2.6), 'talavera', 2)
        a.fill(a.pix([(int(cx), int(cy) - 1), (int(cx) + 1, int(cy) - 1), (int(cx), int(cy)), (int(cx) + 1, int(cy))]), 'azulejo', 0)
        a.setl(a.rect(x0 + 7, 52, x0 + 8, 58), 3)
    a.fill(a.rect(0, 51, T, 52), 'estuco', 4); a.fill(a.rect(0, 58, T, 59), 'azulejo', 4)
    # azulejos tipo metro biselados 59..88
    for j, y in enumerate(range(59, 88, 5)):
        off = 0 if j % 2 == 0 else 4
        for x in range(-8 + off, T, 8):
            t = a.rect(x, y, x + 8, min(88, y + 5))
            a.fill(t, 'azulejo', 1)
            a.setl(t & a.edge(t, 't'), 0); a.setl(t & a.edge(t, 'l'), 0)
            a.setl(t & a.edge(t, 'b'), 3); a.setl(t & a.edge(t, 'r'), 3)
            if (j * 3 + x) % 7 == 0:
                a.setl(t & ~a.edge(t, 'b') & ~a.edge(t, 'r') & ~a.edge(t, 't') & ~a.edge(t, 'l'), 2)


def cara(kind, old):
    a = Art(T, 96, MATS)
    (salon if kind == 'salon' else cocina)(a)
    face = a.img(outline=False)
    full = Image.new('RGBA', (T, 96)); full.alpha_composite(face, (0, 8))
    out = old.copy()
    out.paste(full.crop((0, 8, T, 88)), (0, 8))
    return out


if __name__ == '__main__':
    p = sys.argv[1]
    im = Image.open(p).convert('RGBA')
    for kind, ids in POS.items():
        old = Image.new('RGBA', (T, 96))
        for k, i in enumerate(ids):
            old.paste(im.crop((*tile_pos(i), tile_pos(i)[0] + T, tile_pos(i)[1] + T)), (0, k * T))
        new = cara(kind, old)
        for k, i in enumerate(ids):
            im.paste(new.crop((0, k * T, T, (k + 1) * T)), tile_pos(i))
    im.save(p)
    print('muros listos en', p)
