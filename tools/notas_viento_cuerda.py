"""Sonidos de trompeta y violin: 21 notas (do..si, octavas 3, 4 y 5), sintesis aditiva por armonicos.
- trompeta: ataque de labio (sube al tono en ~30 ms), brillo que crece con la fuerza, un toque de vibrato;
  nota corta como en una melodia (~0.55 s sonando) y una cola breve: ~0.8 s en total.
- violin: arco: entra suave (~90 ms), vibrato que aparece despues, resonancias de la caja; al soltar el
  arco la cuerda sigue sonando un poco y se apaga despacio: ~1.6 s en total.
python tools/notas_viento_cuerda.py assets/efectos/sonidos"""
import os, sys, wave
import numpy as np
from scipy.signal import lfilter

SR = 22050
NOTAS = [('do', 0), ('re', 2), ('mi', 4), ('fa', 5), ('sol', 7), ('la', 9), ('si', 11)]


def adsr(n, a, d, s, r_start, r_len):
    t = np.arange(n) / SR
    e = np.where(t < a, t / a, np.where(t < a + d, 1 - (1 - s) * (t - a) / d, s))
    rel = np.clip((t - r_start) / r_len, 0, 1)
    return e * (1 - rel) ** 2


def aditiva(f0_t, amps_fn, n):
    phase = 2 * np.pi * np.cumsum(f0_t) / SR
    out = np.zeros(n)
    k = 1
    while k * f0_t.max() < SR * 0.45 and k <= 40:
        out += amps_fn(k) * np.sin(k * phase + k * 0.7)
        k += 1
    return out


def resonador(s, f, q):
    w = 2 * np.pi * f / SR; r = np.exp(-w / (2 * q))
    return lfilter([1 - r], [1, -2 * r * np.cos(w), r * r], s)


def trompeta(f, seed):
    dur = 0.8; n = int(SR * dur); t = np.arange(n) / SR
    scoop = 1 - 0.03 * np.exp(-t / 0.025)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) / 0.2, 0, 1)
    f_t = f * scoop * vib
    env = adsr(n, 0.03, 0.08, 0.82, 0.55, 0.22)
    lo = aditiva(f_t, lambda k: 1 / k ** 1.6, n)                # tono suave
    hi = aditiva(f_t, lambda k: 1 / k ** 0.75, n)               # tono brillante (metal)
    bright = np.clip(env, 0, 1) ** 1.5
    s = (lo * (1 - bright) + hi * bright * 0.7) * env
    s += 0.6 * resonador(s, 1300, 2.5)                           # formante de la campana
    rs = np.random.RandomState(seed)
    k = int(SR * 0.02)
    s[:k] += rs.uniform(-1, 1, k) * np.linspace(0.25, 0, k) * np.abs(s).max()   # soplido del ataque
    return s


def violin(f, seed):
    dur = 1.6; n = int(SR * dur); t = np.arange(n) / SR
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.18) / 0.25, 0, 1)
    f_t = f * vib
    env = adsr(n, 0.09, 0.15, 0.85, 0.75, 0.8)
    s = aditiva(f_t, lambda k: (1 / k) * (1 + 0.5 * np.sin(k * 1.3)), n) * env   # diente de sierra irregular
    rs = np.random.RandomState(seed)
    bow = lfilter([1], [1, -0.9], rs.uniform(-1, 1, n)) * 0.015 * (env > 0.05) * env
    s = s + bow
    body = resonador(s, 280, 4) + 0.8 * resonador(s, 450, 5) + 0.7 * resonador(s, 2500, 3) + 0.5 * resonador(s, 3500, 4)
    return 0.4 * s + body * 0.6


def guardar(path, s):
    s = lfilter([1, -1], [1, -0.995], s)
    fade = int(SR * 0.03); s[-fade:] *= np.linspace(1, 0, fade)
    s = s / (np.abs(s).max() + 1e-9) * 0.85
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((s * 32767).astype(np.int16).tobytes())


if __name__ == '__main__':
    base = sys.argv[1]
    for inst, fn in (('trompeta', trompeta), ('violin', violin)):
        os.makedirs(os.path.join(base, inst), exist_ok=True)
        for octava in (3, 4, 5):
            for nom, semi in NOTAS:
                midi = 12 * (octava + 1) + semi
                f = 440 * 2 ** ((midi - 69) / 12)
                guardar(os.path.join(base, inst, f'{nom}{octava}.wav'), fn(f, midi))
        print(inst, 'listo')
