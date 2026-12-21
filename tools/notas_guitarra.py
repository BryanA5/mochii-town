"""Sonidos de la guitarra: 21 notas (do re mi fa sol la si en 3 octavas), cuerda pulsada (Karplus-Strong).
Fila de abajo = graves (octava 3), del medio = octava 4, de arriba = agudas (octava 5).
python tools/notas_guitarra.py assets/efectos/sonidos/guitarra"""
import os, sys, wave
import numpy as np

SR = 22050
NOTAS = [('do', 0), ('re', 2), ('mi', 4), ('fa', 5), ('sol', 7), ('la', 9), ('si', 11)]


def cuerda(freq, dur=2.2, seed=0):
    """se sintetiza a 8x la frecuencia de muestreo (afinacion fina) y se baja a SR"""
    from scipy.signal import resample_poly
    up = 8
    return resample_poly(_cuerda(freq, dur, seed, SR * up), 1, up)


def _cuerda(freq, dur, seed, sr):
    rs = np.random.RandomState(seed)
    n = int(round(sr / freq - 0.5))
    frac = 0.0
    buf = rs.uniform(-1, 1, n)
    buf = np.convolve(buf, [0.5, 0.5], 'same')            # ataque menos aspero
    buf -= buf.mean()
    out = np.zeros(int(sr * dur))
    decay = (0.996 if freq < 200 else 0.994 if freq < 500 else 0.990) ** (SR / sr)
    idx = 0
    prev = 0.0
    for i in range(len(out)):
        cur = buf[idx]
        nxt = buf[(idx + 1) % n]
        v = decay * ((1 - frac) * 0.5 * (cur + nxt) + frac * 0.5 * (cur + prev))
        prev = cur
        buf[idx] = v
        out[i] = cur
        idx = (idx + 1) % n
    # cuerpo de la guitarra: un poco de resonancia grave y suavizado
    body = np.convolve(out, np.exp(-np.arange(480) / 96.0) / 48.0, 'full')[:len(out)]
    s = 0.7 * out + 0.3 * body
    from scipy.signal import lfilter
    s = lfilter([1, -1], [1, -0.995], s)                     # sin corriente continua
    env = np.ones_like(s)
    fade = int(sr * 0.25)
    env[-fade:] = np.linspace(1, 0, fade)
    s *= env
    return s / (np.abs(s).max() + 1e-9) * 0.8


def guardar(path, s):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((s * 32767).astype(np.int16).tobytes())


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for octava in (3, 4, 5):
        for k, (nom, semi) in enumerate(NOTAS):
            midi = 12 * (octava + 1) + semi
            f = 440 * 2 ** ((midi - 69) / 12)
            guardar(os.path.join(out, f'{nom}{octava}.wav'), cuerda(f, seed=midi))
            print(f'{nom}{octava}.wav  {f:.1f} Hz')
