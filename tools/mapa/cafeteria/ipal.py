"""Paleta de interiores (cafeteria): se agrega a la de pt.py (luces calidas, sombras frias)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))   # tools/mapa (pt.py)
import pt
from pt import hx

EXTRA = {
    # piso de madera miel
    'fw0': '#eec796', 'fw1': '#dfb07c', 'fw2': '#cb9a6a', 'fw3': '#ad7d58', 'fw4': '#8a5f4a', 'fw5': '#5f3e3a',
    # madera de muebles (nogal calido)
    'mw0': '#d99a62', 'mw1': '#bf7d4c', 'mw2': '#a0643f', 'mw3': '#7f4c38', 'mw4': '#5e3631', 'mw5': '#3b2229',
    # papel tapiz naranja
    'wp0': '#f6b862', 'wp1': '#eaa350', 'wp2': '#dc8d45', 'wp3': '#c3733d', 'wp4': '#9c5636',
    # pared de cocina terracota
    'tc0': '#e58c5c', 'tc1': '#d0744b', 'tc2': '#b65d40', 'tc3': '#924638', 'tc4': '#6d3333',
    # piedra crema del piso de cocina
    'ks0': '#ece3d2', 'ks1': '#dbcfba', 'ks2': '#c2b5a0', 'ks3': '#9f9282', 'ks4': '#776a66',
    # remate oscuro de los muros
    'wc0': '#8c5a45', 'wc1': '#6e4339', 'wc2': '#4e2d2f', 'wc3': '#2e1b24',
    # crema (zocalo, marcos)
    'cr0': '#fbeed3', 'cr1': '#eed8b2', 'cr2': '#d6bb92', 'cr3': '#b29676', 'cr4': '#86705f',
    # tela blanca (manteles)
    'cl0': '#fffdf8', 'cl1': '#f1eadf', 'cl2': '#dcd2c8', 'cl3': '#b7abaa', 'cl4': '#8b8091',
    # naranja (aro del mantel)
    'or0': '#ffc35c', 'or1': '#f0a03c', 'or2': '#cf7a2e',
    # vidrio
    'gl0': '#f1fbff', 'gl1': '#cbe6f2', 'gl2': '#9ec5da', 'gl3': '#7398b8', 'gl4': '#506a92',
    # rosado (glaseado)
    'pk0': '#ffe0e8', 'pk1': '#f8b2c6', 'pk2': '#e1849f', 'pk3': '#b35d7c',
    # chocolate
    'ch0': '#9a6446', 'ch1': '#784836', 'ch2': '#55302a', 'ch3': '#3a1f22',
    # azul (frascos)
    'bl0': '#a9c8ff', 'bl1': '#6f93e6', 'bl2': '#4a63bb', 'bl3': '#33408a',
    # tapete gris peludo
    'fz0': '#f4f4f6', 'fz1': '#dfe0e6', 'fz2': '#c4c6d1', 'fz3': '#9ea2b4',
    # fondo
    'bk': '#0b0910',
}
for k, v in EXTRA.items():
    pt.P[k] = hx(v)
    pt.KEYS.append(k)
    pt.KID[k] = len(pt.KEYS)
for ramp in (['fw0', 'fw1', 'fw2', 'fw3', 'fw4', 'fw5'], ['mw0', 'mw1', 'mw2', 'mw3', 'mw4', 'mw5'],
             ['wp0', 'wp1', 'wp2', 'wp3', 'wp4', 'wc2'], ['tc0', 'tc1', 'tc2', 'tc3', 'tc4'],
             ['ks0', 'ks1', 'ks2', 'ks3', 'ks4'], ['wc0', 'wc1', 'wc2', 'wc3'], ['cr0', 'cr1', 'cr2', 'cr3', 'cr4'],
             ['cl0', 'cl1', 'cl2', 'cl3', 'cl4'], ['or0', 'or1', 'or2', 'mw4'], ['gl0', 'gl1', 'gl2', 'gl3', 'gl4'],
             ['pk0', 'pk1', 'pk2', 'pk3'], ['ch0', 'ch1', 'ch2', 'ch3'], ['bl0', 'bl1', 'bl2', 'bl3'],
             ['fz0', 'fz1', 'fz2', 'fz3']):
    for k in ramp[:-1]:
        pt.OUT[k] = ramp[-1]
        pt.OUT_TOP[k] = ramp[-2] if len(ramp) > 2 else ramp[-1]
pt.OUT['cl0'] = pt.OUT['cl1'] = pt.OUT['cl2'] = 'cl4'
pt.OUT_TOP.update({'cl0': 'cl3', 'cl1': 'cl3', 'cl2': 'cl3'})
pt.OUT['fz0'] = pt.OUT['fz1'] = pt.OUT['fz2'] = 'fz3'
pt.OUT_TOP.update({'fz0': 'fz2', 'fz1': 'fz2'})
pt.OUT['or1'] = 'mw4'; pt.OUT['or0'] = 'or2'
for k in ('gl0', 'gl1', 'gl2'):
    pt.OUT[k] = 'gl4'; pt.OUT_TOP[k] = 'gl3'
