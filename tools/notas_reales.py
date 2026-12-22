"""Notas de instrumentos grabados de verdad (no sintetizados): guitarra, trompeta, violin, flauta y piano.

Fuentes (todas CC0, dominio publico; se descargan aparte, no van en el repositorio):
  - Guitarra clasica (nylon): FreePats "Spanish Classical Guitar" SFZ+FLAC
    https://freepats.zenvoid.org/Guitar/acoustic-guitar.html
  - Trompeta (Brass/Trumpet/sus, v3) y violin solista (Strings/Solo Violin/Arco Vib, _f): VSCO 2 Community Edition
    https://github.com/sgossner/VSCO-2-CE
  - Flauta (Woodwinds/Flute/susvib, _1): VSCO 2 Community Edition (como la trompeta, nombrada una octava abajo)
  - Piano de cola (Chordophones/Zithers/Grand Piano, Steinway B/Sus, _vl3_): VCSL
    https://github.com/sgossner/VCSL

Uso:
  python tools/notas_reales.py <carpeta de fuentes> assets/efectos/sonidos [instrumentos...]
(sin instrumentos: todos). La carpeta de fuentes tiene:  guitarra/<nota>.flac (C4.flac, A#3.flac...),
trompeta/*.wav,  violin/*.wav,  flauta/*.wav,  piano/*.wav
(los nombres originales de cada libreria). Escribe <instrumento>/<nota><octava>.wav (do..si, octavas 3 a 5,
mono 32 kHz) y, para trompeta y violin, <instrumento>/bucles.json: el tramo [inicio, fin] en segundos que se
repite mientras se mantiene la nota (el final ya esta fundido con el inicio: se repite sin saltos).

Cada nota sale de la grabacion de tono mas cercano, afinada al tono exacto (la trompeta no baja de fa3, el
violin de sol3 ni la flauta de do4: las mas graves se bajan desde ahi y suenan algo mas oscuras).
"""
import glob, json, os, re, sys, wave
from fractions import Fraction
import numpy as np
from scipy.signal import resample_poly

SR = 32000
NOTAS = [('do', 0), ('re', 2), ('mi', 4), ('fa', 5), ('sol', 7), ('la', 9), ('si', 11)]
NOMBRES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def leer(path):
    try:
        import soundfile as sf
        x, sr = sf.read(path, always_2d=True)
        return x.mean(1), sr
    except ImportError:
        if not path.lower().endswith('.wav'):
            raise SystemExit('Falta "soundfile" (pip install soundfile) para leer FLAC')
        from scipy.io import wavfile
        sr, x = wavfile.read(path)
        x = x.astype(np.float64)
        if x.ndim > 1: x = x.mean(1)
        return x / (np.abs(x).max() + 1e-9), sr


def midi_de(nombre, desplazamiento=0):
    m = re.search(r'([A-G])(#?)(-?\d)', nombre)
    return 12 * (int(m.group(3)) + 1) + NOMBRES[m.group(1)] + (1 if m.group(2) else 0) + desplazamiento


def cents_medidos(x, sr, midi):
    """Desafinacion de la grabacion (cents) en su parte sostenida: mediana de varias ventanas."""
    f = 440 * 2 ** ((midi - 69) / 12)
    lag0 = sr / f
    out = []
    for t in np.linspace(0.35, min(1.2, len(x) / sr - 0.2), 8):
        seg = x[int(t * sr):int(t * sr) + 4096]
        if len(seg) < 4096: continue
        seg = seg - seg.mean()
        c = np.correlate(seg, seg, 'full')[len(seg) - 1:]
        lo, hi = int(lag0 * 0.94), int(lag0 * 1.06) + 2
        k = lo + int(np.argmax(c[lo:hi]))
        if 0 < k < len(c) - 1:  # pico afinado entre muestras
            a, b, d = c[k - 1], c[k], c[k + 1]
            k = k + 0.5 * (a - d) / (a - 2 * b + d + 1e-12)
        out.append(1200 * np.log2(lag0 / k))
    return float(np.median(out)) if out else 0.0


def cambiar_tono(x, ratio):
    """ratio > 1 sube el tono (y acorta), como acelerar la cinta."""
    fr = Fraction(ratio).limit_denominator(2000)
    return resample_poly(x, fr.denominator, fr.numerator)


def recortar_inicio(x):
    umbral = np.abs(x).max() * 0.02
    i = int(np.argmax(np.abs(x) > umbral))
    return x[max(0, i - int(SR * 0.004)):]


def bucle(x, desde, hasta, largo_min, largo_max):
    """El tramo [a, b] que mejor se repite: la forma de onda antes de b se parece a la de antes de a."""
    W = 6144  # mas largo que un ciclo de vibrato (~0.18 s)
    mejor = (-2.0, 0, 0)
    env = np.sqrt(np.convolve(x * x, np.ones(1024) / 1024, 'same'))
    for a in range(int(desde * SR), int(hasta * SR), 160):
        wa = x[a - W:a]
        na = np.linalg.norm(wa) + 1e-9
        for L in range(int(largo_min * SR), int(largo_max * SR), 7):
            b = a + L
            if b >= len(x): break
            wb = x[b - W:b]
            s = float(wa @ wb) / (na * (np.linalg.norm(wb) + 1e-9)) - 0.5 * abs(env[a] - env[b]) / (env[a] + 1e-9)
            if s > mejor[0]: mejor = (s, a, b)
    _, a, b = mejor
    # afinar b muestra a muestra y fundir el final con lo que hay antes del inicio
    wa = x[a - W:a]
    b = max(range(b - 8, b + 9), key=lambda bb: float(wa @ x[bb - W:bb]))
    X = min(int(0.12 * SR), a)
    w = np.linspace(0, 1, X)
    y = x.copy()
    y[b - X:b] = x[b - X:b] * np.sqrt(1 - w) + x[a - X:a] * np.sqrt(w)
    return y[:b], a, b, mejor[0]


def aplanar(y, a, b):
    """Fuerza pareja en lo que se repite (el arco y el soplido cambian de fuerza): el empalme no se nota."""
    k = int(0.09 * SR)
    env = np.sqrt(np.convolve(y * y, np.ones(k) / k, 'same')) + 1e-9
    a0 = max(0, a - int(0.25 * SR))
    meta = np.sqrt(np.mean(y[a:b] ** 2))
    g = np.ones(len(y))
    g[a0:] = meta / env[a0:]
    rampa = np.linspace(0, 1, a - a0)
    g[a0:a] = 1 + (g[a0:a] - 1) * rampa
    return y * g


def guardar(path, s):
    with wave.open(path, 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(s, -1, 1) * 32767).astype(np.int16).tobytes())


def fuentes(carpeta, patron, desplazamiento):
    lista = []
    for p in sorted(glob.glob(os.path.join(carpeta, patron))):
        x, sr = leer(p)
        if sr != SR: x = resample_poly(x, SR, sr)
        m = midi_de(os.path.basename(p), desplazamiento)
        lista.append((m, x, cents_medidos(x, SR, m), os.path.basename(p)))
    if not lista: raise SystemExit(f'No hay grabaciones en {carpeta}/{patron}')
    return lista


def hacer(nombre, lista, salida, sostenida, largo=2.6, fundido=0.35):
    os.makedirs(salida, exist_ok=True)
    bucles = {}
    for octava in (3, 4, 5):
        for nom, semi in NOTAS:
            midi = 12 * (octava + 1) + semi
            m, x, cents, archivo = min(lista, key=lambda s: (abs(s[0] - midi), s[0] < midi))
            ratio = 2 ** ((midi - m - (cents if abs(cents) < 40 else 0) / 100) / 12)
            y = recortar_inicio(cambiar_tono(x, ratio))
            if sostenida:
                y = y[:int(SR * 3.4)]
                y, a, b, q = bucle(y, 0.5, 1.0, 0.5, 1.1)
                y = aplanar(y, a, b)
                # misma fuerza en todas: el volumen de la parte que se repite
                rms = np.sqrt(np.mean(y[a:b] ** 2))
                y = y * (0.16 / (rms + 1e-9))
                y = y * min(1.0, 0.95 / (np.abs(y).max() + 1e-9))
                bucles[f'{nom}{octava}'] = [round(a / SR, 5), round(b / SR, 5)]
                extra = f'bucle {a / SR:.2f}-{b / SR:.2f} s (parecido {q:.3f})'
            else:
                y = y[:int(SR * largo)]
                f = int(SR * fundido)
                if len(y) > f: y[-f:] *= np.linspace(1, 0, f) ** 2
                rms = np.sqrt(np.mean(y[:int(SR * 0.4)] ** 2))
                y = y * (0.2 / (rms + 1e-9))
                y = y * min(1.0, 0.95 / (np.abs(y).max() + 1e-9))
                extra = f'{len(y) / SR:.2f} s'
            guardar(os.path.join(salida, f'{nom}{octava}.wav'), y)
            print(f'  {nombre}/{nom}{octava}.wav  de {archivo} ({midi - m:+d} semitonos, {cents:+.0f} c)  {extra}')
    if sostenida:
        with open(os.path.join(salida, 'bucles.json'), 'w') as f:
            json.dump(bucles, f, indent=1)


if __name__ == '__main__':
    src, out, quiero = sys.argv[1], sys.argv[2], set(sys.argv[3:])
    hay = lambda n: not quiero or n in quiero
    if hay('guitarra'): hacer('guitarra', fuentes(os.path.join(src, 'guitarra'), '*.flac', 0), os.path.join(out, 'guitarra'), False)
    # VSCO nombra la trompeta y la flauta una octava abajo (su C3 suena como do4)
    if hay('trompeta'): hacer('trompeta', fuentes(os.path.join(src, 'trompeta'), '*_v3_*.wav', 12), os.path.join(out, 'trompeta'), True)
    if hay('violin'): hacer('violin', fuentes(os.path.join(src, 'violin'), '*_f.wav', 0), os.path.join(out, 'violin'), True)
    if hay('flauta'): hacer('flauta', fuentes(os.path.join(src, 'flauta'), '*_1.wav', 12), os.path.join(out, 'flauta'), True)
    # el piano suena largo: mientras se mantiene la tecla se apaga solo
    if hay('piano'): hacer('piano', fuentes(os.path.join(src, 'piano'), '*_vl3_*.wav', 0), os.path.join(out, 'piano'), False, 4.5, 1.5)
