# Brazo para comer: el brazo derecho de la imagen (azul/cian en el mapa de partes; la mano
# izquierda del personaje). Dibujado a mano píxel a píxel, en coordenadas de PARADO.
# Cada paso: (x0, y0, dibujo, piezas)
#   dibujo:  o b s d = brazo (contorno, piel, sombra, sombra fuerte); O B S = mano;
#            . = dejar la pose base (ya sin el brazo viejo)
#   piezas:  f = antebrazo, u = brazo (lo demás del dibujo en minúscula), la mano sale de las mayúsculas
COMER = {
    # paso 1: el codo abajo, la mano sube delante del pecho (antebrazo hacia la cámara)
    1: (41, 41, [
        "..........",   # 41
        "...osso...",   # 42 hombro
        "..OOOOso..",   # 43
        ".OBBBSOso.",   # 44 mano delante del pecho
        ".OBBSSOso.",   # 45
        "..OSSOsso.",   # 46
        "...obssso.",   # 47 antebrazo corto + codo
        "....oooo..",   # 48
    ], [
        "..........",
        "...uuuu...",
        "......uu..",
        ".......uu.",
        ".......uu.",
        "......uuu.",
        "...fffuuu.",
        "....ffuu..",
    ]),
    # paso 2: la mano bajo el mentón, el codo pegado al cuerpo
    2: (41, 36, [
        "..OOOO....",   # 36
        ".OBBBSO...",   # 37
        ".OBBSSO...",   # 38
        "..OSSO....",   # 39 muñeca
        "...obso...",   # 40
        "...obso...",   # 41
        "...obbso..",   # 42 antebrazo + hombro
        "...obbsso.",   # 43
        "....obsso.",   # 44
        "....obsso.",   # 45
        "....ossso.",   # 46
        ".....osso.",   # 47 codo
        "......oo..",   # 48
    ], [
        "..........",
        "..........",
        "..........",
        "..........",
        "...ffff...",
        "...ffff...",
        "...fffuu..",
        "...fffuuu.",
        "....ffuuu.",
        "....ffuuu.",
        "....ffuuu.",
        ".....ffuu.",
        "......ff..",
    ]),
}
