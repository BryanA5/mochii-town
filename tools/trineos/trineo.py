"""El trineo de la carrera, en 4 colores, en dos capas (atras / frente) para que el jugador quede sentado en medio.
Lienzo 128x124: como el del personaje completo (cuadro de 80x80 en 24,28) con 16 filas mas abajo, asi las tres capas se dibujan en el mismo punto."""
from iso import Iso, curva

COLORES = ['rojo', 'azul', 'verde', 'amarillo']


def patin(a, v, col, lo):
    pts = curva([(-3, v, -5), (0, v, -8), (20, v, -9), (46, v, -9), (55, v, -7), (61, v, -1), (62, v, 6), (58, v, 9), (54, v, 7)], 5)
    m = a.iline(pts, 2)
    a.fill(m, col, lo)
    a.setl(a.edge(m, 't'), max(0, lo - 1))
    a.setl(a.edge(m, 'b'), lo + 2)


def trineo(col):
    ox, oy = 24 + 27, 28 + 49
    at, fr = Iso(128, 124, ox, oy), Iso(128, 124, ox, oy)
    # ---- atras: patin de arriba, soportes, tablas, cojin
    patin(at, 9, col, 3)
    for u in (8, 26, 43):
        at.fill(at.iline([(u, 9, -2), (u, 9, -8)], 2), 'acero', 3)
    d = at.top(-2, 50, -10, 10); at.fill(d, 'mad', 1)
    for k, v in enumerate((-10, -5, 0, 5)):
        t = at.top(-2, 50, v, v + 5)
        at.setl(t, [2, 1, 2, 1][k])
    for v in (-5, 0, 5):
        at.setl(at.iline([(-2, v, 0), (50, v, 0)]) & d, 4)
    at.setl(at.iline([(-2, 9, 0), (50, 9, 0)]) & d, 0)
    for u in (3, 40):                                   # travesanos
        t = at.top(u, u + 4, -10, 10); at.fill(t, 'madc', 2); at.setl(at.edge(t, 'l'), 3); at.setl(at.edge(t, 't'), 1)
    # cojin del color del jugador, con respaldo bajo
    s = at.side(0, 25, -9, 0, 4); at.fill(s, col, 3)
    f = at.front(25, -9, 9, 0, 4); at.fill(f, col, 4)
    c = at.top(0, 25, -9, 9, 4); at.fill(c, col, 2)
    at.setl(at.top(2, 22, 0, 8, 4), 1)
    at.setl(at.iline([(8, -8, 4), (8, 8, 4)]) | at.iline([(17, -8, 4), (17, 8, 4)]), 3)
    b = at.ipoly([(-3, -9, 0), (-3, 9, 0), (-3, 9, 11), (-3, -9, 11)]); at.fill(b, col, 2)
    at.setl(at.iline([(-3, -9, 11), (-3, 9, 11)], 2) & b, 0)
    at.setl(at.iline([(-3, -9, 1), (-3, 9, 1)], 2) & b, 4)
    # ---- frente: canto de abajo, soportes, patin de abajo y la barra de adelante
    s = fr.side(-2, 50, -10, -3, 0); fr.fill(s, 'mad', 3); fr.setl(fr.edge(s, 't'), 1); fr.setl(fr.edge(s, 'b'), 4)
    for u in (8, 26, 43):
        fr.fill(fr.iline([(u, -9, -3), (u, -9, -8)], 2), 'acero', 2)
    f = fr.front(50, -10, 10, -3, 0); fr.fill(f, 'mad', 4)
    bar = fr.iline([(56, -9, 8), (56, 9, 8)], 3); fr.fill(bar, 'madc', 2); fr.setl(fr.edge(bar, 't'), 0); fr.setl(fr.edge(bar, 'b'), 4)
    patin(fr, -9, col, 2)
    return at.full(), fr.full()


if __name__ == '__main__':
    import sys, os
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for c in COLORES:
        a, f = trineo(c)
        a.save(f'{out}/trineo-{c}-atras.png'); f.save(f'{out}/trineo-{c}-frente.png')
