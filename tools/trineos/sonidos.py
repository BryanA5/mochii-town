"""Sonidos de la carrera de trineos y del teleferico (sinteticos). Uso: python sonidos.py assets/efectos/sonidos"""
import sys, wave
import numpy as np
SR = 22050
rs = np.random.RandomState(3)
T = lambda s: np.arange(int(SR * s)) / SR


def filtro(x, f0, f1=None, q=.7):
    """pasa bajos de un polo doble con el corte moviendose de f0 a f1"""
    f = np.linspace(f0, f1 or f0, len(x)); a = 1 - np.exp(-2 * np.pi * f / SR); y = z = 0.; out = np.empty(len(x))
    for i in range(len(x)):
        y += a[i] * (x[i] - y); z += a[i] * (y - z); out[i] = z
    return out


def alto(x, f): return x - filtro(x, f)
def ruido(s): return rs.uniform(-1, 1, int(SR * s))
def env(t, a, d): return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def nota(f, s, d=.12, arm=(1, .35, .12)):
    t = T(s); return sum(k * np.sin(2 * np.pi * f * (i + 1) * t) for i, k in enumerate(arm)) * env(t, .004, d)
def pon(*partes):
    n = max(int(SR * t0) + len(x) for t0, x in partes); y = np.zeros(n)
    for t0, x in partes: i = int(SR * t0); y[i:i + len(x)] += x
    return y


def guarda(out, n, x, pico=.75):
    x = x / max(1e-9, np.abs(x).max()) * pico; k = min(200, len(x) // 8)
    if n not in ('trineo-deslizar', 'telesilla'): x[-k:] *= np.linspace(1, 0, k)
    w = wave.open(f'{out}/{n}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()


def bucle(x, n):
    """cruza el final con el comienzo para que se repita sin corte"""
    f = np.linspace(0, 1, n); y = x[:-n].copy(); y[:n] = y[:n] * np.sqrt(f) + x[-n:] * np.sqrt(1 - f); return y


out = sys.argv[1]
# deslizarse: roce de nieve, suave
x = ruido(2.6); t = T(2.6); x = alto(filtro(x, 1500), 240) * (1 + .22 * np.sin(2 * np.pi * 3.1 * t) + .12 * np.sin(2 * np.pi * 7.3 * t)); guarda(out, 'trineo-deslizar', bucle(x, 6000), .35)
t = T(.16); guarda(out, 'trineo-carril', alto(filtro(ruido(.16), 3800, 1500), 500) * env(t, .02, .05), .4)
t = T(.6); golpe = np.sin(2 * np.pi * (95 - 50 * t) * t) * env(t, .003, .09) * 1.4
guarda(out, 'trineo-choque', pon((0, golpe), (0, filtro(ruido(.6), 3200, 500) * env(t, .004, .16) * 1.6), (.02, nota(190, .25, .04)), (.09, nota(140, .25, .05))), .8)
t = T(.75); brillo = sum(np.sin(2 * np.pi * f * (1 + .10 * t) * t) * env(t, .01 + i * .02, .16) for i, f in enumerate((1568, 2093, 2637, 3136)))
guarda(out, 'trineo-hielo', brillo * .5 + alto(filtro(ruido(.75), 2500, 7000), 1500) * env(t, .08, .22) * 1.2, .5)
t = T(.4); guarda(out, 'trineo-salto', np.sin(2 * np.pi * (240 * t + 520 * t * t)) * env(t, .02, .13) + filtro(ruido(.4), 1800) * env(t, .01, .06) * .8, .5)
t = T(.3); guarda(out, 'trineo-nieve', filtro(ruido(.3), 1400, 300) * env(t, .006, .08), .55)
guarda(out, 'trineo-cuenta', nota(523, .3, .1), .5)
guarda(out, 'trineo-ya', pon((0, nota(784, .6, .22)), (0, nota(1047, .6, .22) * .7), (0, nota(1319, .6, .2) * .4)), .6)
guarda(out, 'trineo-meta', pon(*[(i * .11, nota(f, .7, .2)) for i, f in enumerate((523, 659, 784))], (.36, nota(1047, 1.1, .4)), (.36, nota(784, 1.1, .4) * .6), (.36, nota(659, 1.1, .4) * .5)), .65)
# teleferico: motor grave con traqueteo
t = T(2.6); m = sum(k * np.sin(2 * np.pi * f * t + .3 * np.sin(2 * np.pi * 5 * t)) for f, k in ((55, 1), (110, .6), (165, .25), (220, .15)))
r = np.zeros(len(t))
for i in range(0, len(t) - 900, int(SR * .2)): r[i:i + 900] += filtro(rs.uniform(-1, 1, 900), 1100) * np.exp(-np.arange(900) / 170)
guarda(out, 'telesilla', bucle(m * .5 + r * 2.2 + filtro(ruido(2.6), 300)[:len(t)] * .8, 6000), .4)
