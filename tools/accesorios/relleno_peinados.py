"""Completa los peinados por detras: escribe peinados/atras/<peinado>.png con el pelo que tapa el cuerpo
(la nuca y la melena entera, con mechones y puntas), para que no queden huecos al caminar, sentarse, acostarse o
girar la cabeza. No cambia ningun pixel de los peinados: solo agrega lo que faltaba.
python tools/accesorios/relleno_peinados.py        (se puede correr las veces que haga falta)"""
import glob, os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SP = os.path.join(ROOT, 'assets', 'sprites')
PELO = {1: (0x44, 0x28, 0x25), 2: (0x58, 0x3e, 0x34), 3: (0x70, 0x53, 0x4a), 4: (0x85, 0x67, 0x5a),
        5: (0x98, 0x7a, 0x68), 6: (0xb3, 0x9a, 0x8d)}
# numero de peinado: fila donde terminan las puntas de la melena por detras (el menton esta en la 35)
FIN = {1: 40, 2: 63, 3: 67, 4: 52, 5: 39, 6: 38, 7: 36, 8: 36, 9: 61, 10: 47, 11: 41, 12: 68, 13: 34, 14: 32, 15: 58,
       16: 35, 17: 36, 18: 40}
NUCA = 36                                              # hasta aqui es nuca: la tapa la cabeza


def leer(p):
    a = np.array(Image.open(p).convert('RGBA')).astype(int)
    T = np.zeros((80, 80), int)
    pal = np.array([PELO[k] for k in range(1, 7)])
    for y, x in zip(*np.nonzero(a[:, :, 3] > 127)):
        d = np.abs(pal - a[y, x, :3]).sum(1)
        if d.min() < 30:
            T[y, x] = d.argmin() + 1
    return T


def relleno(H, fin):
    """H: pelo ya dibujado. Devuelve los tonos de lo que falta entre un lado y el otro."""
    R = np.zeros((80, 80), int)
    filas = [y for y in range(80) if H[y].any()]
    y0 = min(y for y in filas if y >= 16 and H[y].any())
    izq = der = None
    zona = np.zeros((80, 80), bool)
    for y in range(y0, fin + 1):
        xs = np.nonzero(H[y])[0]
        a, b = (xs[0], xs[-1]) if len(xs) else (99, -1)
        a, b = min(a, 30), max(b, 50)                  # como minimo, el ancho de la nuca
        if y > NUCA and izq is not None:                # sin saltos bruscos de una fila a otra
            a, b = max(a, izq - 2), min(b, der + 2)
        izq, der = a, b
        zona[y, a:b + 1] = True
    # puntas: la melena termina en mechones de distinto largo
    ancho = 6.0
    for x in range(80):
        u = (x + 1.5) / ancho
        k = int(np.floor(u)); f = abs((u - k) * 2 - 1)
        largo = fin - (f ** 1.4) * 4.2 - (k * 7 % 3) * 1.1
        if fin > NUCA + 2:
            zona[int(np.ceil(largo)) + 1:, x] = False
    falta = zona & (H == 0)
    R[falta] = 3
    # hebras: lineas entre mechones, con una onda suave
    for k in range(-1, 15):
        for y in range(y0, fin + 1):
            x = int(round(k * ancho - 1.5 + 0.9 * np.sin(y * 0.16 + k * 1.9)))
            if 0 <= x < 80 and falta[y, x] and (y + k * 5) % 13 > 1:
                R[y, x] = 2
            if 0 <= x + 3 < 80 and falta[y, x + 3] and 4 < (y + k * 5) % 17 < 12:
                R[y, x + 3] = 4 if y > NUCA + 4 else 3
    # sombra debajo del pelo de adelante
    for y in range(1, 80):
        for x in range(80):
            if falta[y, x] and (H[y - 1, x] or (y > 1 and H[y - 2, x])):
                R[y, x] = 2
    # contorno en el borde de afuera
    M = (R > 0) | (H > 0)
    for y, x in zip(*np.nonzero(falta)):
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if not (0 <= yy < 80 and 0 <= xx < 80) or not M[yy, xx]:
                R[y, x] = 1
    return R


def main():
    cuerpo = np.array(Image.open(os.path.join(SP, 'cuerpo', 'parado.png')).convert('RGBA'))[:, :, 3] > 127
    atras = os.path.join(SP, 'peinados', 'atras')
    os.makedirs(atras, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(SP, 'peinados', '*.png'))):
        n = os.path.basename(f)
        num = int(n.split('-')[0])
        if num not in FIN:
            continue
        H = leer(f)
        p = os.path.join(atras, n)
        if os.path.exists(p):                           # lo que ya iba detras (sin el relleno de una vez anterior)
            B = leer(p); B[H == 0] = 0
        else:
            B = np.where(cuerpo, 0, H)
        R = relleno(H, FIN[num])
        T = np.where(R > 0, R, B)
        im = np.zeros((80, 80, 4), np.uint8)
        for k, c in PELO.items():
            im[T == k, :3] = c; im[T == k, 3] = 255
        Image.fromarray(im).save(p)
        print(n, (R > 0).sum(), 'pixeles agregados detras')


if __name__ == '__main__':
    main()
