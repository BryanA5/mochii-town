"""Sonidos de la guitarra: 21 notas (do re mi fa sol la si en 3 octavas), un toque corto de cuerda pulsada.
Karplus-Strong con: posicion de la punada (filtro peine: quita armonicos como una cuerda real tocada cerca
del puente), ataque de pua, cuerpo de madera (resonancias graves) y apagado rapido (~0.9 s).
Fila de abajo = graves (octava 3), del medio = octava 4, de arriba = agudas (octava 5).
python tools/notas_guitarra.py assets/efectos/sonidos/guitarra"""
import os, sys, wave
import numpy as np
from scipy.signal import lfilter, resample_poly

SR = 22050
UP = 8
NOTAS = [('do', 0), ('re', 2), ('mi', 4), ('fa', 5), ('sol', 7), ('la', 9), ('si', 11)]
DUR = 0.9


def ks(freq, sr, dur, seed):
    rs = np.random.RandomState(seed)
    n = int(round(sr / freq - 0.5))
    exc = rs.uniform(-1, 1, n)
    p = max(1, int(n * 0.18))                       # punada a 1/5.5 de la cuerda
    exc = exc - np.roll(exc, p)
    exc -= exc.mean()
    # cuerda: retardo n con promedio (perdida) -> y[t] = x[t] + g*(y[t-n] + y[t-n-1])/2
    g = 0.5 * (0.9985 if freq < 300 else 0.997) ** (SR / sr)
    L = int(sr * dur)
    x = np.zeros(L); x[:n] = exc
    a = np.zeros(n + 2); a[0] = 1; a[n] = -g; a[n + 1] = -g
    return lfilter([1.0], a, x)


def resonador(s, f, q, sr):
    w = 2 * np.pi * f / sr; r = np.exp(-w / (2 * q))
    return lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], s)


def nota(freq, seed):
    sr = SR * UP
    s = ks(freq, sr, DUR, seed)
    s = resample_poly(s, 1, UP)
    body = resonador(s, 110, 6, SR) * 2.5 + resonador(s, 220, 8, SR) * 1.5 + resonador(s, 400, 6, SR)
    s = s + 0.35 * body / (np.abs(body).max() + 1e-9) * np.abs(s).max()
    t = np.arange(len(s)) / SR
    s *= np.exp(-t * (3.2 + freq / 400))            # un toque: se apaga rapido (mas rapido en agudos)
    rs = np.random.RandomState(seed + 99)           # ataque de la pua
    k = int(SR * 0.006)
    s[:k] += rs.uniform(-1, 1, k) * np.linspace(1, 0, k) * 0.15 * np.abs(s).max()
    s = lfilter([1, -1], [1, -0.995], s)
    fade = int(SR * 0.08)
    s[-fade:] *= np.linspace(1, 0, fade)
    return s / (np.abs(s).max() + 1e-9) * 0.85


def guardar(path, s):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((s * 32767).astype(np.int16).tobytes())


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for octava in (3, 4, 5):
        for nom, semi in NOTAS:
            midi = 12 * (octava + 1) + semi
            f = 440 * 2 ** ((midi - 69) / 12)
            guardar(os.path.join(out, f'{nom}{octava}.wav'), nota(f, midi))
            print(f'{nom}{octava}.wav  {f:.1f} Hz')
