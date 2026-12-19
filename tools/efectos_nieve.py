"""Bola de nieve: sprites, mira del cursor, ícono del botón y sonidos.

python tools/efectos_nieve.py            (desde la raíz del proyecto)

Escribe en assets/efectos/:
  bola-nieve.png            la bola (en la mano y volando)
  bola-nieve-sombra.png     su sombra en el suelo mientras vuela
  nieve-estallido-1..5.png  el estallido al llegar (5 cuadros)
  mira.png                  cursor de mira (33x33, el centro es el píxel 16,16)
  boton-bola-nieve.png      ícono del botón lateral (48x48)
  sonidos/nieve-agarrar.wav, nieve-lanzar.wav, nieve-estallar.wav
Estilo: luz de arriba a la izquierda, sombras azuladas, contorno azul oscuro (no negro).
"""
import math, os, random, wave
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'assets', 'efectos')

OL = (74, 92, 132)       # contorno
C = {'W': (255, 255, 255), 'L': (228, 238, 252), 'l': (198, 216, 240), 'M': (162, 186, 222),
     'D': (128, 154, 200), 'o': OL}


def ball(r, cx=None, cy=None, size=None):
    """Bola sombreada en grupos de color: luz arriba a la izquierda, sombra fría abajo a la derecha."""
    size = size or int(2 * r + 3)
    cx = cx if cx is not None else size / 2
    cy = cy if cy is not None else size / 2
    im = Image.new('RGBA', (size, size))
    for y in range(size):
        for x in range(size):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            d = math.hypot(dx, dy)
            if d > r + 0.5:
                continue
            if d > r - 0.6:
                im.putpixel((x, y), OL + (255,))
                continue
            # luz de esfera (arriba-izquierda-frente), en escalones: sin degradé lineal
            nx, ny = dx / r, dy / r
            nz = math.sqrt(max(0.0, 1 - nx * nx - ny * ny))
            l = -0.5 * nx - 0.6 * ny + 0.62 * nz
            k = 'W' if l > 0.72 else 'L' if l > 0.45 else 'l' if l > 0.18 else 'M' if l > -0.1 else 'D'
            im.putpixel((x, y), C[k] + (255,))
    return im


def save(im, name):
    im.save(os.path.join(OUT, name))


def blob(im, cx, cy, r, rnd, squash=1.0):
    """Montón de nieve irregular con contorno."""
    pts = {}
    for y in range(int(cy - r - 2), int(cy + r + 3)):
        for x in range(int(cx - r - 2), int(cx + r + 3)):
            dx, dy = (x + 0.5 - cx), (y + 0.5 - cy) / squash
            a = math.atan2(dy, dx)
            rr = r * (1 + 0.18 * math.sin(3 * a + 1.3) + 0.12 * math.sin(5 * a + 0.4))
            d = math.hypot(dx, dy)
            if d <= rr:
                l = (-dx * 0.55 - dy * 0.85) / max(rr, 1)
                pts[(x, y)] = 'W' if l > 0.25 else 'L' if l > -0.15 else 'l' if l > -0.5 else 'M'
    for (x, y), k in pts.items():
        edge = any((x + a, y + b) not in pts for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if 0 <= x < im.width and 0 <= y < im.height:
            im.putpixel((x, y), (OL if edge else C[k]) + (255,))


def splat_frames():
    rnd = random.Random(4)
    chunks = [(a + rnd.uniform(-0.25, 0.25), rnd.uniform(0.85, 1.2), rnd.choice((1.0, 1.4, 1.8)))
              for a in [i * 2 * math.pi / 9 for i in range(9)]]
    frames = []
    W, H = 28, 22
    cx, cy = 14, 12
    for f in range(5):
        im = Image.new('RGBA', (W, H))
        # el montoncito que queda en el suelo
        blob(im, cx, cy + 3, [5.5, 5.0, 4.5, 4.2, 4.0][f], rnd, squash=0.55)
        if f == 0:   # la bola reventando
            blob(im, cx, cy - 1, 5.2, rnd)
        for a, sp, s in chunks:
            if f == 0:
                continue
            dist = sp * (3 + f * 2.6)
            x = cx + math.cos(a) * dist
            y = cy - 1 + math.sin(a) * dist * 0.65 + 0.45 * f * f       # caen con gravedad
            size = s * (1.0 if f < 3 else 0.7)
            if size >= 1.3:
                blob(im, x, y, size, rnd)
            elif 0 <= int(x) < W and 0 <= int(y) < H:
                im.putpixel((int(x), int(y)), C['W'] + (255,))
                if int(y) + 1 < H:
                    im.putpixel((int(x), int(y) + 1), OL + (255,))
        if f >= 3:   # se desvanece
            im.putalpha(im.getchannel('A').point(lambda v: int(v * (0.7 if f == 3 else 0.4))))
        frames.append(im)
    return frames


def crosshair():
    S = 33
    im = Image.new('RGBA', (S, S))
    c = 16
    W = (255, 255, 255, 255)
    K = (30, 40, 64, 255)
    pts = set()
    for a in range(0, 720):
        t = a / 720 * 2 * math.pi
        pts.add((round(c + 10 * math.cos(t)), round(c + 10 * math.sin(t))))
    for i in list(range(3, 9)) + list(range(24, 30)):
        pts.add((i, c)); pts.add((c, i))
    pts.add((c, c))
    # contorno oscuro alrededor para que se vea sobre la nieve
    for x, y in pts:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if q not in pts and 0 <= q[0] < S and 0 <= q[1] < S:
                    im.putpixel(q, K)
    for p in pts:
        im.putpixel(p, W)
    return im


def button():
    im = Image.new('RGBA', (48, 48))
    b = ball(15, size=40)
    im.alpha_composite(b, (2, 7))
    # brillo y un copito
    for p in [(14, 13), (15, 13), (14, 14)]:
        im.putpixel(p, (255, 255, 255, 255))
    flake = [(38, y) for y in range(3, 14)] + [(x, 8) for x in range(33, 44)] + \
            [(35, 5), (36, 6), (40, 10), (41, 11), (41, 5), (40, 6), (36, 10), (35, 11),
             (37, 4), (39, 4), (37, 12), (39, 12), (34, 7), (34, 9), (42, 7), (42, 9)]
    for x, y in flake:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if q not in flake and im.getpixel(q)[3] == 0:
                    im.putpixel(q, OL + (255,))
    for p in flake:
        im.putpixel(p, (255, 255, 255, 255))
    return im


# ------------------------------------------------------------------ sonidos
SR = 22050


def noise(n, rnd):
    return rnd.uniform(-1, 1, n)


def bandpass(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))


def write_wav(path, x):
    x = x / (np.abs(x).max() + 1e-9) * 0.85
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


def sounds():
    rnd = np.random.default_rng(7)
    d = os.path.join(OUT, 'sonidos')
    os.makedirs(d, exist_ok=True)
    # agarrar: crujido de nieve apretada (granitos cortos)
    n = int(SR * 0.28)
    x = np.zeros(n)
    t = 0
    while t < n - 800:
        L = int(rnd.integers(150, 500))
        g = bandpass(noise(L, rnd), 1500, 6500) * np.exp(-np.linspace(0, 5, L)) * rnd.uniform(0.3, 1)
        x[t:t + L] += g
        t += int(rnd.integers(150, 900))
    x *= np.exp(-np.linspace(0, 2.5, n))
    write_wav(os.path.join(d, 'nieve-agarrar.wav'), x)
    # lanzar: zumbido de aire que sube y baja
    n = int(SR * 0.32)
    tt = np.linspace(0, 1, n)
    x = np.zeros(n)
    base = noise(n, rnd)
    for i in range(8):
        a, b = int(i * n / 8), int((i + 1) * n / 8)
        fc = 700 + 2200 * math.sin(math.pi * (i + 0.5) / 8)
        x[a:b] = bandpass(base, fc * 0.6, fc * 1.6)[a:b]
    x *= np.sin(np.pi * tt) ** 1.5
    write_wav(os.path.join(d, 'nieve-lanzar.wav'), x)
    # estallar: golpe blando + crujidos
    n = int(SR * 0.4)
    tt = np.arange(n) / SR
    thump = bandpass(noise(n, rnd), 60, 900) * np.exp(-tt * 22)
    crunch = bandpass(noise(n, rnd), 1200, 7000) * np.exp(-tt * 14) * 0.6
    x = thump + crunch
    write_wav(os.path.join(d, 'nieve-estallar.wav'), x)


def main():
    os.makedirs(OUT, exist_ok=True)
    save(ball(3.4, size=9), 'bola-nieve.png')
    sh = Image.new('RGBA', (9, 3))
    for x in range(1, 8):
        for y in range(3):
            if (x in (1, 7)) and y != 1:
                continue
            sh.putpixel((x, y), (60, 80, 130, 90))
    save(sh, 'bola-nieve-sombra.png')
    for i, f in enumerate(splat_frames(), 1):
        save(f, 'nieve-estallido-%d.png' % i)
    save(crosshair(), 'mira.png')
    save(button(), 'boton-bola-nieve.png')
    sounds()
    print('listo', OUT)


if __name__ == '__main__':
    main()
