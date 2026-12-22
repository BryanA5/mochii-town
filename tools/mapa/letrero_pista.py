"""Letrero verde de carretera 'PISTA DE PATINAJE' (con 'sobre hielo ->' escrito a mano), visto en angulo
como un panel publicitario: el lado izquierdo mas cerca (mas alto y con su grosor visible), el derecho se aleja.
python tools/mapa/letrero_pista.py assets/mapa/objetos  -> letrero-pista.png y letrero-pista-sombra.png"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arte3 import Art, ramp, shadow

F = {  # 7 filas; '1' = trazo
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'I': ['111', '010', '010', '010', '010', '010', '111'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    'J': ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
    ' ': ['000', '000', '000', '000', '000', '000', '000'],
}
H = {  # a mano (minusculas), 7 filas con 2 de ascendente
    's': ['000', '000', '011', '100', '010', '001', '110'],
    'o': ['000', '000', '010', '101', '101', '101', '010'],
    'b': ['100', '100', '110', '101', '101', '101', '110'],
    'r': ['000', '000', '101', '110', '100', '100', '100'],
    'e': ['000', '000', '010', '101', '111', '100', '011'],
    'h': ['100', '100', '110', '101', '101', '101', '101'],
    'i': ['1', '0', '1', '1', '1', '1', '1'],
    'l': ['10', '10', '10', '10', '10', '10', '01'],
    ' ': ['00', '00', '00', '00', '00', '00', '00'],
    '>': ['000000', '000000', '000100', '000010', '111111', '000010', '000100'],
}


def text_w(s, font, sp=1):
    return sum(len(font[c][0]) + sp for c in s) - sp


def letrero():
    PW, PH = 60, 35                    # panel (sin perspectiva)
    RISE_T, RISE_B = 6, 4              # cuanto sube el borde de arriba / abajo en el lado derecho
    SIDE = 3                           # grosor visible del lado izquierdo
    X0, Y0 = SIDE + 1, 9               # esquina sup-izq del frente
    POST = 17
    W, Hh = X0 + PW + 2, Y0 + PH + POST + 4
    a = Art(W, Hh, {'verde_cartel': ramp('#227c50', step=0.07), 'blanco_c': ramp('#f4f6f2', step=0.06),
                    'plumon': ramp('#34303e', n_light=1, step=0.05), 'poste': ramp('#a4aab8', step=0.08)})

    def top(x):                        # x: 0..PW-1 sobre el panel
        return Y0 - int(round(x * RISE_T / (PW - 1)))

    def bot(x):
        return Y0 + PH - int(round(x * RISE_B / (PW - 1)))

    def at(x, f):                      # alto de una fila f (0 arriba .. 1 abajo) en la columna x
        return top(x) + f * (bot(x) - top(x))

    # postes (atras del panel): el de la derecha esta mas lejos, su base queda mas arriba
    for px, base in ((10, Hh - 4), (PW - 13, Hh - 7)):
        x = X0 + px
        m = a.rect(x, top(px) + 4, x + 3, base)
        a.fill(m, 'poste', 2)
        a.setl(m & (a.xs == x), 1); a.setl(m & (a.xs == x + 2), 3)
        a.setl(m & (a.ys >= bot(px)) & (a.ys < bot(px) + 2), 4)              # sombra del panel en el poste
        a.fill(a.ell(x + 1.5, base - 0.3, 4.5, 2.2) & (a.ys >= base - 2), 'nieve', 1)   # montoncito de nieve
        a.setl(a.ell(x + 1.5, base - 0.3, 4.5, 2.2) & (a.ys >= base - 1), 2)
    # lado (grosor) del panel, a la izquierda
    side = np.zeros((Hh, W), bool)
    for i in range(SIDE):
        side[top(0) - SIDE + 1 + i: bot(0) - SIDE + 1 + i + 1, X0 - SIDE + i] = True
    a.fill(side, 'verde_cartel', 4)
    # cara de arriba (grosor del borde de arriba, vista desde arriba)
    upper = np.zeros((Hh, W), bool)
    for x in range(PW):
        upper[top(x) - 2:top(x), X0 + x] = True
    for i in range(SIDE):
        upper[top(0) - SIDE + i:top(0) - SIDE + i + 1, X0 - SIDE + i:X0] = True
    a.fill(upper, 'poste', 1)
    # frente verde
    face = np.zeros((Hh, W), bool)
    for x in range(PW):
        face[top(x):bot(x), X0 + x] = True
    a.fill(face, 'verde_cartel', 2)
    a.setl(face & (a.xs >= X0 + PW - 3), 3)                                    # el lado lejano un poco mas oscuro
    # borde blanco redondeado, a 2 px del canto
    ring = np.zeros((Hh, W), bool)
    for x in range(2, PW - 2):
        corner = x in (2, PW - 3)
        t, b = top(x) + 2 + (1 if corner else 0), bot(x) - 3 - (1 if corner else 0)
        if x in (2, PW - 3):
            ring[t:b + 1, X0 + x] = True
        else:
            ring[t, X0 + x] = True; ring[b, X0 + x] = True
    a.fill(ring, 'blanco_c', 1)
    # brillo de la luz de arriba en el canto superior del frente
    a.setl(a.edge(face, 't') & face, 1)

    def write(s, font, f_row, mat, lvl, cx=None, wob=None):
        w = text_w(s, font)
        x = (PW - w) // 2 if cx is None else cx
        for i, c in enumerate(s):
            g = font[c]; gw = len(g[0])
            mid = x + gw / 2
            y = int(round(at(mid, f_row)))
            if wob:
                y += wob[i % len(wob)]
            pts = [(X0 + x + gx, y + gy) for gy, row in enumerate(g) for gx, v in enumerate(row) if v == '1']
            a.fill(a.pix(pts), mat, lvl)
            x += gw + 1

    write('PISTA DE', F, 0.13, 'blanco_c', 0)
    write('PATINAJE', F, 0.40, 'blanco_c', 0)
    write('sobre hielo >', H, 0.66, 'plumon', 1, wob=[0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0])
    # nieve en la cara de arriba
    snow = np.zeros((Hh, W), bool)
    rs = np.random.RandomState(4)
    for x in range(-SIDE, PW):
        t = top(max(x, 0)) - (SIDE + x if x < 0 else 0)
        d = 2 + (1 if rs.rand() < 0.35 else 0)
        snow[t - 3:t - 3 + d, X0 + x] = True
    a.fill(snow, 'nieve', 1)
    a.setl(a.edge(snow, 'b') & snow, 2)
    a.setl(a.edge(snow, 't') & snow, 0)
    for gx in (9, 26, 44):                                                     # goteos de nieve
        x = X0 + gx
        a.fill(a.pix([(x, top(gx) - 1), (x + 1, top(gx) - 1), (x, top(gx))]), 'nieve', 1)
    return a.img()


if __name__ == '__main__':
    out = sys.argv[1]
    im = letrero()
    im.save(os.path.join(out, 'letrero-pista.png'))
    shadow(58, 8).save(os.path.join(out, 'letrero-pista-sombra.png'))
    print('letrero-pista', im.size)
