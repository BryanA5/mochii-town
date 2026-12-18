# Brazo para comer: el brazo grande (izquierda de la imagen, verde/amarillo en el mapa de partes).
# Cada pieza es fila -> (x desde, x hasta) del RELLENO; el contorno se pone solo.
# Se dibujan en orden (brazo, antebrazo delante, mano delante de todo).
# Coordenadas de la pose PARADO; sentado/acostado se mueven con el hombro (ver brazo.py).

COMER = {
    # paso 1: el codo abajo, la mano sube delante del pecho (antebrazo hacia la cámara)
    1: [
        ('brazo', {42: (35, 37), 43: (34, 37), 44: (34, 37), 45: (33, 37), 46: (33, 36),
                   47: (32, 36), 48: (32, 35), 49: (32, 35)}),
        ('antebrazo', {46: (35, 37), 47: (33, 36), 48: (32, 35), 49: (32, 34)}),
        ('mano', {43: (35, 38), 44: (35, 38), 45: (35, 38)}),
    ],
    # paso 2: la mano bajo el mentón, el antebrazo cruza el pecho en diagonal
    2: [
        ('brazo', {42: (35, 37), 43: (34, 37), 44: (34, 37), 45: (33, 37), 46: (33, 36),
                   47: (32, 36), 48: (32, 35), 49: (32, 35)}),
        ('antebrazo', {39: (37, 38), 40: (36, 38), 41: (36, 38), 42: (35, 37), 43: (35, 37),
                       44: (34, 36), 45: (34, 36), 46: (33, 35), 47: (33, 35), 48: (32, 34),
                       49: (32, 34)}),
        ('mano', {36: (38, 41), 37: (38, 41), 38: (38, 41)}),
    ],
}
