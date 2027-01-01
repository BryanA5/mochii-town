# Mapa de Human Town (formato Tiled)

Abre `mapa.tmj` con Tiled (https://www.mapeditor.org). Todo está a 1x y las casillas miden 32×32. El mapa tiene 64×50 casillas (2048×1600 px).

## Carpetas
- `suelo/suelo.png` + `suelo/suelo.tsj`: casillas de nieve, camino y hielo, con sus orillas.
  - Las orillas usan un conjunto de terreno por esquinas llamado "Terreno" con tres colores: Nieve, Camino y Hielo.
  - En Tiled, pinta con la herramienta de terreno: elige "Camino" o "Hielo" y las orillas se ponen solas.
  - No pongas camino tocando hielo, porque no hay casilla para esa unión. Deja al menos una casilla de nieve entre los dos.
  - Las casillas de hielo traen la propiedad `bloqueo`: 16 caracteres, uno por cada cuadro de 8×8 px, en filas de 4. Un "1" significa que no se puede pisar.
- `objetos/`: un PNG por objeto, con fondo transparente. El tileset `objetos.tsj` es una colección de imágenes.
  - El punto de apoyo es el centro de la base (alineación `bottom`). Con ese punto se decide quién se dibuja delante.
  - La zona de choque es el rectángulo "choque" del objeto. En Tiled se edita con el Editor de colisiones del tileset.
  - Cada objeto puede tener sombra en `<nombre>-sombra.png` (propiedades `sombra`, `sombra_x`, `sombra_y`). La sombra se dibuja sobre el suelo y debajo de todo, con el color y la opacidad de las propiedades del mapa.
  - `fogata`, `antorcha`, `farol` y `farol-doble` están animados (la llama titila): 4 cuadros de 140 ms.
  - Los objetos con `capa = suelo` (manta de picnic, cojines, escaleras de la colina) se dibujan pegados al suelo, debajo de personajes y objetos, y casi nunca tienen choque.
  - Un objeto puede tener **varios** rectángulos "choque"; todos cuentan.
  - **Luces:** propiedad `luces` del objeto, con el formato `dx,dy,radio,#color,alto;…`.
    - `dx` y `dy` se miden desde el punto de apoyo (centro de la base) y marcan el centro del halo **en el suelo**, justo debajo de la linterna o la llama.
    - `alto` dice cuántos px más arriba está la linterna o la llama, donde va su brillo chico.
    - La traen `farol`, `farol-doble` (una por linterna), `antorcha`, `fogata` y `pino-navidad`.
    - Para que otro objeto alumbre, ponle esa propiedad en el tileset.
- `mapa.tmj`: el mapa. Capas:
  - `suelo`: casillas.
  - `decoracion_suelo`: objetos planos.
  - `objetos`: árboles, faroles, paredes de la colina, etc.
  - `marcas`: punto `spawn`, donde aparece el jugador.
- `vista_previa.png`: cómo debe verse el mapa de día en el juego. `vista_previa_noche.png`: de noche, con las luces.

## Objetos
- Tus dibujos (de `assets/MiscreacionesLibreSprites`, los convierte `tools/mapa/mios.py`):
  - `arbol-nevado` y `pino-nevado`, cada uno con `-chico` y `-grande` y con versión `-espejo` (volteada).
  - `trineo` y `trineo-espejo`.
  - Son los árboles grandes del mapa. Si cambias esos PNG y corres `export.py`, se vuelven a convertir.
- Árboles anteriores (siguen en el tileset): `arbol-ancho`, `arbol-alto`, `arbol-hiedra` (cada uno con `-chico` y `-grande`).
- Pinos: `pino-chico`, `pino-mediano`, `pino`, `pino-alto`, `pino-grande` y `pino-navidad` (con adornos y estrella).
- Luces: `farol` (base de piedra, una linterna), `farol-doble` (dos linternas), `farolito` (linterna sobre una piedra, para rincones), `antorcha` (animada), `fogata` (animada).
- Naturaleza: `roca-nevada`, `roca-nevada-chica`, `arbusto-nevado`, `arbusto-nevado-chico`, `piedras-nevadas`, `tocon`.
- Relleno:
  - Piedras: `piedrita`, `piedrita-2`, `rocas`, `rocas-grandes`, `roca-musgo`, `roca-musgo-alta`, `roca-hiedra`.
  - Matas y arbustos: `matita`, `matorral`, `arbusto-roseta`, `planta-hojas`, `arbusto-redondo`, `arbusto-grande`, `arbusto-bajo`.
  - Arbolitos: `arbolito`, `arbolito-grande`, `arbol-flaco`, `arbolito-joven`, `arbolito-pelado`.
  - Troncos: `tronco-caido`, `tronco-hueco`.
- Muebles: `banca`, `cerca`, `cerca-rota`, `cerca-corta`, `cojin-rojo` y `cojin-verde` (en el suelo), `manta-picnic`, `canasta`, `cartel`.
- Navidad: `poste-caramelo`, `regalo-1..3`, `muneco-nieve`.
- Estilo de dibujo (3/4 cenital):
  - Se ve la cara de arriba y el grosor de adelante.
  - Formas redondeadas e irregulares: bultos de nieve, telas infladas.
  - Sombreado en bloques limpios, sin ruido: luces cálidas y sombras frías (azul/morado).
  - Luz de arriba y de frente, con oclusión oscura abajo.
  - Contorno de 1 px que cambia de color: más suave arriba, más oscuro abajo; nunca negro puro.
  - Sombra proyectada semitransparente en el suelo.
- Paleta: el suelo es `#cdd6e9` y la nieve de los objetos va de `#e4edfa` a `#67719b`, para que los objetos resalten.

## Colinas
- La parte de arriba del mapa es una colina. Desde abajo no se puede subir; solo por las dos escaleras (`colina-escalera`).
- La pared son piezas de 32 px de ancho que encajan una al lado de la otra:
  - `colina-pared-1..3` (variantes de roca) y `colina-pared-fin-izq` / `colina-pared-fin-der` (extremos).
  - `colina-borde-izq` / `colina-borde-der`: el lado de la colina donde la pared baja un escalón.
- Cada pieza de pared choca en toda su cara de roca. La escalera es un objeto de suelo que solo choca en sus dos bordes y se pone en un hueco de 2 casillas de la pared.
- Para cambiar la forma de la colina en el generador, edita `HILL` (de qué fila a qué fila llega en cada tramo de columnas) y `STAIRS` en `tools/mapa/mapgen.py`.
- En Tiled: para abrir otra subida, borra 2 piezas de pared seguidas y pon una `colina-escalera` (su punto de apoyo va en la base de la pared, centrado en el hueco).

## Zonas de choque
- Son del tamaño del objeto en su base: rocas, arbustos, bancas, tocones y cercas ocupan toda su base.
- Los árboles y los pinos chocan en todo el ancho de la copa, en una franja de 18 px de alto a tamaño normal. Los arbolitos, igual.
- `piedrita`, `piedrita-2`, `matita` y `matorral` no tienen choque: son adornos chicos que se pisan.
- Los palos (faroles, antorchas, postes) tienen una zona más gruesa que el palo, para que no se atraviesen fácil: 18 a 27 px de ancho en los faroles y 14 px en la antorcha.
- `npm run map:import` estira hacia abajo el rectángulo de choque más bajo de cada objeto hasta 4 px por debajo de su punto de apoyo (`FRONT` en `tools/map-import.ts`). Así, al chocar de frente, el personaje queda dibujado delante del objeto y no parece que lo atraviesa.
- Propiedad `orden_y` (opcional, px desde el punto de apoyo, p. ej. `-26` en la `banca`): la línea que ordena el objeto con los personajes cuando no es la base. El choque llega hasta 4 px por debajo de esa línea, así que el personaje puede pisar el asiento, se dibuja delante y al sentarse parece sentado en la banca.
- El `pino-navidad` se ilumina solo de noche: cada bolita (#c14240, #f9c957, #c9b27a, #69a88c) brilla de su color y la estrella de arriba también. El juego las lee del dibujo: si lo redibujas con esos colores, se siguen encendiendo.
- **Tamaño:** un objeto se puede agrandar o achicar en Tiled (width/height). Todo escala desde su punto de apoyo (abajo al centro): la imagen, el choque, la sombra, `orden_y` y las luces (el radio por el promedio de las dos escalas). Voltear en Tiled todavía no se respeta: usa el PNG `-espejo`.
- **Nieve y huellas** (`client/src/snow.ts`, sprites en `assets/efectos/`): las huellas solo quedan en nieve y camino. El hielo se reconoce por su color (verde bastante mayor que rojo, como #bfe2f6), así que si cambias su paleta, mantenlo más azulado. Tampoco quedan sobre `decoracion_suelo`. Los copos que caen no se quedan sobre los objetos.
- Las esquinas de la colina en diagonal son tiras `colina-diagonal-baja-*` / `colina-diagonal-sube-*`, generadas por `tools/mapa/diagonales.py`.

## Día y noche
- Propiedades del mapa: `noche_color` (`#2d3a5f`, índigo) y `noche_oscuridad` (1.0).
- Mapa de luz a resolución completa:
  - Empieza en el color de la noche.
  - Cada luz suma un halo suave: gaussiana con corte en smoothstep, **sin bandas**.
  - El halo va aplastado en Y (×0.7) y centrado en el suelo.
- La escena se multiplica por ese mapa de luz (`multiply`).
- Encima, en modo `screen` y muy tenue (≈0.12), va un resplandor amplio y un brillo chico en cada linterna o llama.
- La luz ilumina el suelo, los objetos y a los personajes que están cerca.
- `tiled_render.py --noche` dibuja la referencia (función `night()`).

## Para agregar algo nuevo
- **Un objeto propio:**
  1. Pon el PNG en `assets/mapa/propios/`.
     - Fondo transparente, a escala 1 (1 píxel del dibujo = 1 píxel del PNG).
     - El objeto debe apoyarse en la última fila del PNG.
     - Si es animado, usa `nombre-1.png`, `nombre-2.png`, etc.
  2. Si quieres cambiar algo de lo automático, pon un `nombre.json` al lado. Por ejemplo: `{"choque": [x, y, ancho, alto], "capa": "suelo", "luces": "…", "orden_y": -20}`.
  3. Corre `python tools/mapa/agregar_objeto.py`. Lo agrega al tileset con su choque (toda la base) y su sombra, sin tocar `mapa.tmj`.
  4. En Tiled, ponlo en la capa `objetos` (o en `decoracion_suelo` si es plano).
  5. Corre `npm run map:import`.
- **Más mapa:** en Tiled ve a Map > Resize Map.
- **Mover cosas:** abre `mapa.tmj` en Tiled, selecciona con la herramienta de selección de objetos (S), arrastra y guarda. Luego corre `npm run map:import`.

## Comida y picnic
- Comida que se puede recoger (`manzana`, `naranja`, `pera`, `platano`, `palta`, `sandia-tajada`, `uvas`, `arvejas`, `zanahoria`, `pan`, `pretzel`, `pastel`, `caramelo-palo`): tienen las propiedades `comida` (su nombre) y `reaparece` (segundos, 20). Al recogerla desaparece del mapa, vuelve a salir en el mismo lugar y el jugador la lleva en la mano (`assets/sprites/comida/`). No tienen choque.
- Solo decoración: `plato` (va en la capa `objetos`, con `orden_y` -12 para que lo que pongas encima se dibuje delante), `sandia` (entera, con choque), `manta-cuadros` (grande) y `manta-cuadros-chica` (estas dos en `decoracion_suelo`).
- Hay tres picnics: en la manta que ya estaba (con la canasta), entre las dos bancas de arriba y frente a la banca de abajo a la derecha. Además una sandía junto al muro de la izquierda.
- El dibujo sale de `tools/mapa/comida.py` (lo agrega `catalog.py`, en `add_comida`).

## Hielo (patinar)
- El lago congelado ya no bloquea: las casillas de hielo tienen la propiedad `hielo` (16 caracteres 0/1, los 4x4 cuadros de 8 px de la casilla donde hay hielo, como era `bloqueo`). Ahí el personaje patina.
- Para hacer otro lago o agrandarlo, pinta con el terreno "Hielo" en Tiled (Terrain Brush): las orillas salen solas.

## Efectos (assets/efectos/)
- `bola-nieve.png` (en la mano y volando), `bola-nieve-sombra.png`, `nieve-estallido-1..5.png`, `mira.png` (cursor, el centro es el píxel 16,16), `boton-bola-nieve.png` y `sonidos/nieve-agarrar.wav`, `nieve-lanzar.wav`, `nieve-estallar.wav`. Los hace `python tools/efectos_nieve.py`.
- `z-1.png`, `z-2.png`: las "z" de `/zzz` (chica y grande).
- `copo-1.png`, `copo-2.png`, `copo-3.png`: copos que caen (1, 2 y 3 px).
- `copo-suelo.png`: copo que cayó, con su sombrita; dura unos segundos y se desvanece.
- `huella.png`: un pie (punta hacia arriba); el juego la gira según hacia dónde camina el personaje y la desvanece.

## Llevar el mapa al juego
- Después de guardar en Tiled, corre `npm run map:import`. Genera `shared/src/map.gen.ts`, que usan el cliente y el servidor, y avisa si encuentra algo raro.
- El juego dibuja igual que `tiled_render.py`: suelo → sombras → `decoracion_suelo` → objetos y personajes ordenados por la y de su base.
- Las colisiones son los rectángulos "choque", el `bloqueo` del hielo y los bordes del mapa. Se prueban en el punto de los pies del personaje.
- Lo que no viene en los PNG se agrega por código en `client/src/mapArt.ts`:
  - las luces de cada objeto (vienen en `lights` de `map.gen.ts`);
  - guirnaldas de luces entre dos `poste-caramelo` que estén lado a lado (a menos de 420 px).
- `npm run map:import` también exporta `NIGHT` (color y oscuridad de la noche) y, por objeto, `lights` (x, y, radio, color en px del mundo).
- Las imágenes nuevas de `suelo/` y `objetos/` se cargan solas; no hay que registrarlas en ningún otro lado.

## Scripts (tools/mapa/, Python + Pillow + numpy + scipy)
- `python tools/mapa/export.py`: vuelve a generar las casillas y los objetos.
  - **No** toca `mapa.tmj`.
  - Conserva el número (id) de cada imagen del tileset y deja intactos los objetos que no salen del catálogo (las diagonales y los propios). Así lo que pusiste en Tiled no se desordena.
  - Con `--mapa` sí regenera el mapa, y se pierde lo que hayas editado en Tiled. Después de `--mapa` hay que correr `python tools/mapa/diagonales.py` para que las esquinas de la colina vuelvan a ser diagonales.
  - `--mapa` reparte también el relleno (piedras, matas, arbolitos) sin pisar caminos, hielo ni la colina, y si un objeto puesto a mano toca un camino, lo corre al lugar libre más cercano.
- `python tools/mapa/export.py --mapa` ya elige el tamaño de cada árbol y pino (`-chico`, normal o `-grande`) al ponerlo.
  - Lo hace cuidando que su zona de choque no toque caminos ni hielo, y que quede espacio para pasar entre árboles.
- `python tools/mapa/variar_tamanos.py --forzar`: vuelve a repartir los tamaños sin mover nada.
  - Ojo: no revisa caminos ni espacios, por eso pide `--forzar`. Con `--todo-normal` los vuelve a todos al tamaño normal.
  - Después corre `npm run map:import`.
- Zonas de choque de los árboles (las calcula `catalog.py`):
  - En los árboles, todo el ancho de la copa (de hoja a hoja), en la base del tronco.
  - En los pinos, todo el ancho de las ramas de abajo.
  - El alto es de 18 px a tamaño normal (`TREE_CHOQUE_ALTO` en `catalog.py`) y crece con el tamaño del árbol.
- En el juego, el personaje choca con el ancho de sus pies (3 px a cada lado del centro), no con un solo punto.
- Al pasar detrás de un árbol o pino, ese árbol se vuelve semitransparente, solo en tu pantalla.
- Dibujo de los objetos:
  - `pt.py`: paleta, formas orgánicas, contorno selectivo y limpieza de píxeles sueltos.
  - `arbol.py`: árboles.
  - `pino.py`: pinos.
  - `objetos.py`: faroles, antorcha, rocas, arbustos, banca, cerca, cojín, tocón, fogata, muñeco, cartel, caramelo, manta y canasta.
  - `objetos2.py`: relleno (piedras, matas, arbustos, arbolitos, troncos), regalos y pino de navidad.
- `agregar_objeto.py`: agrega tus propios PNG de `assets/mapa/propios/` al tileset (ver "Para agregar algo nuevo").
  - `colina.py`: pared, lados y escalera.
- `tree2.py`, `pine2.py`, `objs3.py`, `cliff.py`, `pal2.py`, `shade.py`, `objs.py`, `obj_tree.py` y `obj_pine.py` son de versiones anteriores y ya no se usan.
- `python tools/mapa/tiled_render.py assets/mapa salida.png [--debug] [--noche] [--personaje parado.png] [--mapa interiores/cafeteria.tmj]`: dibuja el mapa (u otro mapa, como un interior) leyendo solo los archivos de Tiled.
  - Es la referencia de cómo el juego debe interpretar los archivos.
  - Con `--debug` marca en rojo las zonas de choque y el hielo bloqueado.

## Edificios e interiores (la cafetería)
- **Por fuera:** el objeto `cafeteria` (tileset `objetos`) está en `mapa.tmj`, arriba al centro, entre los muros de la colina, con la base en (1255, 672).
  - Sale de `assets/Estructuras/Cafetería nevada de estilo pixel art.png`, reducida a 0.28 (la puerta queda del alto del personaje) y con 40 colores.
  - Tiene tres rectángulos de choque que dejan un hueco en la puerta.
  - `puerta` = `x,y,ancho,alto` en px de la imagen (la entrada) y `destino` = `cafeteria` (el interior al que lleva).
  - `luces`: los dos faroles de la fachada, la vitrina y la ventana del techo.
  - Para hacerle sitio se quitaron el pino, el farol doble, dos guirnaldas que cruzaban por ahí y algunas plantitas y piedras. El trineo y el poste de caramelo se corrieron.
- **Por dentro:** `assets/mapa/interiores/cafeteria.tmj`. Es otro mapa con las mismas capas: `suelo`, `decoracion_suelo`, `objetos` y `marcas`.
  - Sus tilesets son `interior.tsj` (en la misma carpeta) y `../objetos/objetos.tsj`. Las rutas son relativas al `.tmj`.
  - `interior.tsj`: pisos de madera y de cocina (propiedad `suelo`: `madera` / `piedra`) y muros. Las caras de los muros y los remates llevan `bloqueo`, igual que el hielo antes.
  - Lo de afuera del local no tiene casilla. Se pinta del color de la propiedad `fondo` del mapa (casi negro), como en Pony Town.
  - En `marcas` hay dos objetos:
    - `spawn`: donde apareces al entrar.
    - `salida`: un rectángulo sobre el tapete de la entrada, con `destino` = `mapa` y `puerta` = `cafeteria`. Al pisarlo vuelves al mapa frente a la puerta de la cafetería.
  - Tiene un salón con:
    - un rincón con sofás y alfombra peluda;
    - el mostrador con la vitrina de pasteles;
    - mesas con mantel y pufs;
    - tres reservados.
  - Por el arco de piedra se pasa a la cocina: horno de leña, cocina, fregadero, encimera, mesa con harina, leña, barril y saco de harina.
- **Muebles nuevos** (todos en el tileset `objetos`, para usarlos en cualquier mapa o, más adelante, en las islas de los jugadores):
  - Salón: `mesa-redonda`, `mesa-redonda-mantel`, `mesa-ovalada`, `puf-rojo`, `puf-verde`, `sofa-rojo`, `sofa-rojo-lado`, `reservado-der`/`-izq`, `alfombra-peluda`, `alfombra-roja`, `tapete-entrada`, `mostrador`, `vitrina-pasteles`, `banquito`.
  - Pared (capa `suelo`: se pegan a la cara del muro):
    - `estante-frascos`, `pizarra-menu`, `ventana-redonda`, `cuadro-paisaje`;
    - `guirnalda-pared`, `corona-navidad`, `alacena`, `utensilios`.
  - Plantas y adornos: `planta-maceta`, `arbolito-navidad`, `flor-pascua`, `rama-blanca`, `florero-rosas`, `candelabro` (con luz).
  - Cocina:
    - `horno-piedra` (con luz de fuego) y `cocina-hornillas`;
    - `encimera`, `fregadero`, `mesa-cocina`;
    - `lena`, `saco-harina`, `barril`;
    - `arco-piedra`: el paso entre salón y cocina, sin choque.
  - Para poner sobre mesas y mostradores: `taza-cafe`, `tetera`, `cafetera`, `pastel-entero`, `cupcakes`, `cesta-pan`, `galletas`, `molinillo`. La comida que se recoge (`pan`, `pastel`, `manzana`…) también se puede poner encima.
  - Mesas, mostrador, vitrina, encimeras y sofás tienen `orden_y`. Lo que pongas encima, con la base sobre la cubierta, se dibuja delante.
- **Muebles redibujados:** los PNG de `objetos_referencia/cafeteria_referencia/` reemplazan a los generados. Así quedan: `sofa-rojo`, `sofa-rojo-lado`, `mesa-redonda`, `mesa-ovalada`, `puf-rojo`, `horno-piedra`, `fregadero`, `encimera`, `mesa-cocina`, `planta-maceta`, `flor-pascua`, `florero-rosas` y uno nuevo, `planta-corazon`. Qué archivo es cada uno y a qué tamaño queda está en `tools/mapa/cafeteria/referencias.py` (lista REFS).
- **Scripts:** `python tools/mapa/cafeteria/hacer.py` rehace los muebles (los redibujados encima) y ajusta el tamaño de sus copias en los mapas. `--todo` también rehace el tileset del interior, la fachada e `interiores/cafeteria.tmj`, y pierde lo que cambiaste a mano en ese interior.
- **Muebles version 2 (`furn4.py`, `furn5.py`, `furn6.py`, con `mueble.py` y `tools/mapa/arte3.py`):** redibujan con veta de madera, capitone, volumen por bandas y contorno de color los muebles que no venian de tus referencias (mesa con mantel, puf verde, reservados, banquito, alfombras, tapete, mostrador, vitrina, estante de frascos, pizarra, ventana redonda, cuadro, guirnalda, corona, arbolito, candelabro, cocina de hierro, alacena, utensilios, lena, saco de harina, barril, arco de piedra y las cosas de mesa). Muebles nuevos:
  - Salon: `chimenea` (animada, con medias navidenas y luz), `estanteria-libros`, `lampara-pie`, `aplique-pared`, `reloj-pared`, `planta-colgante`, `muerdago`, `perchero`, `letrero-pie`, `taburete-barra`.
  - Mostrador y mesas: `maquina-espresso`, `caja-registradora`, `frasco-galletas`, `velas` (animadas, con luz).
  - Cocina: `nevera`, `estante-cocina`, `olla` (con vapor animado), `caja-manzanas`, `sacos-cafe`.
  - `estanteria-libros` y `caja-registradora` quedaron en el tileset sin poner: ponlos donde quieras.
- **Muros:** `tools/mapa/cafeteria/muros.py` redibuja las caras de muro de `interior.png` (papel tapiz con rombos, molduras, zocalo con paneles; en la cocina estuco, guarda de talavera y azulejos biselados). `hacer.py` lo corre siempre.
- `hacer.py` tambien ajusta las sombras ya puestas en la capa `sombras` si la sombra de un mueble cambio de tamano (`sombras_ajustar.py`), y deja el tileset de sombras en el numero 1000 para que no choque con objetos nuevos.
- `python tools/mapa/tiled_render.py assets/mapa salida.png --mapa interiores/cafeteria.tmj` dibuja el interior. `interiores/vista_previa_cafeteria.png` es esa vista.

## Choques y sombras en Tiled
- Guía con capturas: `guia_choques.png`.
- **Ver los choques:** capa `choques_objetos` (panel Capas, con el ojo abierto). Hay un rectángulo rojo por cada choque de cada objeto, tal como lo usa el juego (con el estirón de 4 px del frente). Su atributo `de` dice de qué objeto es.
- **Cambiar el choque de UN objeto:** elige la capa `choques_objetos`, la herramienta "Seleccionar Objetos" (S), haz clic en el rectángulo y muévelo, estíralo o bórralo (Supr = ese objeto ya no choca). No cambies sus atributos `objeto` y `hecho`: dicen de quién es y cómo estaba.
- **Agregar un choque:** elige la capa `choques` y dibuja con "Insertar Rectángulo" (R). Si está elegida la capa `suelo`, las figuras salen en gris: solo sirven en una capa de objetos.
- **Mover un objeto:** mueve solo el objeto; el importador lleva su choque con él aunque el rectángulo se quede atrás. `npm run map:choques` pone los rectángulos en su lugar y agrega los de los objetos nuevos, sin tocar lo cambiado a mano (`node tools/map-choques.ts --de-cero` los hace todos de nuevo). Tiled tiene que estar guardado antes; después acepta "recargar".
- **Un objeto recién puesto** usa el choque de su tipo aunque todavía no tenga rectángulo.
- **Cambiar el choque de un tipo de objeto (todas sus copias):**
  1. En "Conjunto de Patrones" elige la pestaña `objetos` y el botón "Editar Conjunto de Patrones".
  2. Elige el objeto y abre el "Editor de Colisiones de Patrón" (botón con un cuadrado y un círculo).
  3. Mueve, estira, agrega o borra los rectángulos (nombre `choque`). Guarda y corre `npm run map:choques`.
- Al final siempre: guardar en Tiled y `npm run map:import`.
- **Mesas** (propiedad `mesa` = true en el tileset): se ordenan por su base, así que tapan las piernas de quien se sienta al lado, y lo que está encima (floreros, platos, comida) se dibuja justo después de la mesa.
- Un personaje ocupa 8 px a cada lado de sus pies (`FEET_HALF` en `shared/src/world.ts`): un paso tiene que medir 17 px o más de ancho.
- Si regeneras el tileset, corre después `python tools/mapa/choques_muebles.py assets/mapa` (choques de mesas, vitrina, sofás y paredes de la colina).
- **Sombras:** ahora cada sombra es un objeto suelto en la capa `sombras`, debajo de todo.
  - Se pueden mover, estirar (cambiar ancho y alto), borrar o copiar.
  - Las nuevas se ponen desde el tileset `sombras` (`objetos/sombras.tsj`, todas las `*-sombra.png`); se colocan por su esquina de arriba a la izquierda.
  - La capa se ve semitransparente en Tiled; en el juego usa el color y la opacidad del mapa (`sombra_color`, `sombra_opacidad`).
  - En un mapa con capa `sombras` la propiedad `sombra` de las casillas ya no se usa. Si pones un objeto nuevo, ponle su sombra a mano.
  - `python tools/mapa/sombras_a_capa.py <mapa.tmj>` pasa las sombras de un mapa que todavía no tenga la capa. Ya se hizo para `mapa.tmj` e `interiores/cafeteria.tmj`.

## Letrero de la pista de patinaje
- `letrero-pista`: letrero verde de carretera en angulo ("PISTA DE PATINAJE" y "sobre hielo ->" escrito a mano), con nieve arriba. Esta en (1336, 1004), entre los arboles junto a la cerca, para que se vea el camino al lago. Lo hace `python tools/mapa/letrero_pista.py <carpeta>`.

## Instrumentos (minijuego de música)
- `guitarra`: la misma guitarra que sostiene el jugador, parada en el suelo (16x41). Está a la derecha de la cafetería, donde antes estaba el montón de instrumentos (base en 1580, 796).
- Su casilla tiene la propiedad `instrumento` = `guitarra`: al hacerle clic (o tocarla) el jugador toma una guitarra y aparece el teclado de notas.
- `instrumentos-apilados` sigue en el tileset, pero ya no está en el mapa. El dibujo original está en `objetos_referencia/`.
- `trompeta` y `violin`: igual que la guitarra (propiedad `instrumento` = `trompeta` / `violin`). Están a los lados de la guitarra.
- Sonidos de los instrumentos: `assets/efectos/sonidos/<guitarra|trompeta|violin|flauta|piano>/<nota><octava>.wav`: do, re, mi, fa, sol, la, si en las octavas 3 (graves), 4 y 5 (agudas). Son grabaciones de instrumentos reales (licencia CC0, libres): guitarra clásica de FreePats (https://freepats.zenvoid.org/Guitar/acoustic-guitar.html), trompeta, violín y flauta de VSCO-2 CE (https://github.com/sgossner/VSCO-2-CE), piano de cola (Steinway B) de VCSL (https://github.com/sgossner/VCSL). Los hace `python tools/notas_reales.py <carpeta con las grabaciones> assets/efectos/sonidos`: toma la grabación más cercana a cada nota, la afina y deja todas al mismo volumen. Para rehacer solo algunos: agrega sus nombres al final (`... assets/efectos/sonidos flauta piano`).
- Las notas que el instrumento real no alcanza salen bajando de tono la más grave, y suenan algo más oscuras: la trompeta no baja de fa3, el violín de sol3 y la flauta de do4 (toda su octava 3 está bajada; do3, una octava entera).
- Cómo suenan al tocar: guitarra y piano hacen acordes; mientras mantienes la nota suena hasta apagarse sola y al soltarla se apaga (en el piano, como el apagador). Trompeta, violín y flauta tocan una nota a la vez, con legato, y la sostienen mientras la mantienes.
- La trompeta, el violín y la flauta tienen además `bucles.json`: el tramo (en segundos) que se repite mientras se mantiene la nota. Si cambias un .wav a mano, cambia también su tramo (o vuelve a correr `notas_reales.py`).
- Cuidado: los scripts viejos `tools/notas_guitarra.py` y `tools/notas_viento_cuerda.py` hacen sonidos sintéticos y sobrescriben estos.
- `flauta` (traversa, en el suelo) y `piano` (teclado chico sobre un soporte en X, el que lleva el jugador): igual que los otros (propiedad `instrumento` = `flauta` / `piano`). Están a la derecha de la trompeta. Los hace `python tools/mapa/instrumentos_mapa.py <carpeta>`; las poses del jugador, `python tools/comer/instrumentos.py assets/sprites flauta piano`.

## Guirnaldas de luces (capa `guirnaldas`)
- Cada guirnalda es una **polilínea** de Tiled (herramienta "Insertar polilínea", tecla L) en la capa `guirnaldas`. El cable cuelga entre cada dos puntos y lleva focos que cambian de color, cada uno con su luz.
- Pon los puntos donde se engancha el cable (la punta del poste, una rama). Para moverla, selecciónala y arrastra; para editar un punto, doble clic sobre ella.
- Propiedades (opcionales):
  - `alto`: cuántos px hay desde los puntos hasta el suelo que tienen debajo. Sirve para ordenarla con los personajes; por defecto 64. Úsala en guirnaldas entre postes.
  - `orden_y`: en vez de `alto`, una sola línea de orden para toda la guirnalda, en px desde su primer punto. Úsala sobre un árbol para que quede delante de la copa: la base del árbol + 2.
  - `curva`: cuánto cuelga cada tramo (px). Si no la pones, depende del largo.
- Las colocó `node tools/mapa/ambiente-mapa.ts` (una sola vez); desde ahí se editan en Tiled.

## Objetos nuevos (tools/mapa/ambiente.py)
- `cojin-rojo/verde/morado/azul/celeste/amarillo`, `regalo-1..3` y sus colores `-b`/`-c`.
- `poste-farol-celeste/-morado` y `poste-2faroles-celeste/-morado`: postes de madera; cada farol alumbra de su color.
- `farolito-<color>` y `farol-redondo-<color>`: faroles chicos en el suelo. Colores: celeste, morado, rosa, ambar, verde, azul.
- `farol-redondo-colgado-<color>`: cuelga de un árbol. Su punto de apoyo va en el suelo, delante del tronco y un poco al costado; el farol queda arriba, en el aire.
- `arbol-nevado-2` (y `-espejo`). `arbusto-redondo` y `matorral` ahora son tus dibujos `arbusto1` y `arbusto2`.
- Luciérnagas: solo de noche, en grupos que aparecen en lugares al azar (`client/src/fireflies.ts`).

## Teleférico, cima y carrera de trineos
- **Estación de abajo:** en `mapa.tmj`, a la izquierda, donde termina el camino. Son `telesilla` (columna, motor y rueda; su `puerta` lleva a `cima`), `telesilla-plataforma` (suelo), `telesilla-poste` y `letrero-cima`. Para hacerle sitio se quitaron un árbol, un farol de color, un farol (ahora a la izquierda de la estación), una roca y unas plantitas, con sus sombras y las dos guirnaldas del árbol.
- **Capa `telesilla`** (en los dos mapas): una polilínea con el recorrido del cable: el centro de la rueda, la punta de cada poste y por dónde sale del mapa. `altos` = a cuántos px del suelo está cada punto, separados por comas. Los cables, las sillas y la rueda que gira los dibuja el juego (`client/src/telesilla.ts`). Si mueves la estación o un poste, mueve también su punto.
- **Cima:** `interiores/cima.tmj` (48x30). No lleva `fondo`, así que tiene nieve, día y noche como el mapa de afuera.
  - `cima-fondo` (suelo): el cielo, los cerros, el valle con el pueblo (sus ventanas se prenden de noche), el acantilado y las laderas. Es transparente donde se camina.
  - Capa `choques`: el borde de la explanada. Capa `marcas`: `spawn` y `salida` (delante de la silla, vuelve a la `telesilla` del mapa).
  - Capa `carreras`: un rectángulo por puesto. `cupo` = jugadores; `lugares` = `x,y;x,y…`, dónde espera cada trineo (el juego los dibuja). Al pisar el rectángulo aparece la pregunta.
  - `cartel-carrera-1..4`, `poste-salida`, `caseta-trineos`, `trineos-apilados`, `letrero-pueblo`.
- **Arte de la carrera:** `assets/trineos/` (trineos de 4 colores en dos capas, rocas, tronco, rampa, montículos, hielo, salida, meta, pista, fondo). Todo sigue una diagonal 2:1.
- **Scripts** (`tools/trineos/`): `trineo.py`, `pista.py <carpeta> client/src/trineos.gen.ts` y `fondo_carrera.py` hacen `assets/trineos/`; `telesilla.py <carpeta>` hace la estación, la silla y los carteles; `poner.py <carpeta> assets/mapa` los agrega al tileset; `sonidos.py` los sonidos.
  - `cima.py assets/mapa` repinta el paisaje. Con `--mapa` también rehace `cima.tmj` y se pierde lo que movieras en Tiled.

## Basurero de la cocina
- `coc-basurero` (tileset `cocina-extra`, propiedad `uso` = `basurero`): al hacerle clic se elimina lo que el jugador lleva en la mano, menos los platos preparados. Lo dibuja `python tools/mapa/basurero.py`. Se puede mover en Tiled como cualquier mueble.
- Lo que se deja en el suelo dura 1 minuto (`FLOOR_MS` en `shared/src/cocina.ts`); sobre una mesa, 5 (`SERVE_MS`).

## Escuela
- **Fachada** `escuela` (tileset `objetos/escuela.tsj`), en la capa `objetos` de `mapa.tmj`. Su puerta lleva a `interiores/escuela.tmj`. La puso `node tools/mapa/escuela/poner_fachada.mjs`: si ya está, no hace nada. Se puede mover en Tiled junto con su sombra.
- **Interior** `interiores/escuela.tmj`: pasillo arriba, salón de clases, salón de arte, biblioteca y cancha. Los muebles son 72 piezas sueltas `esc-…`.
- **Propiedades nuevas** (en el tileset, sirven en cualquier mapa):
  - `cosa` = lo que se toma con un clic: `cuaderno-rosa`, `cuaderno-celeste`, `cuaderno-verde`, `varita`…
  - `uso` = `pizarra`, `librero` (da un libro), `caballete` (abre la mesa de dibujo) o `cesta-balones`.
  - `pizarra` y `marcador` = la zona de su imagen donde se ve lo escrito o los números.
  - `aro` = `x,y del aro,x,y del piso debajo`.
  - `asientos` = `dx,dy,alto;…` para bancas de varios puestos (`asiento` sigue siendo para uno).
- **Punto `balon`** (capa `marcas`): donde aparece el balón del centro.
- **Scripts** (`tools/mapa/escuela/`): `arma.py` dibuja los muebles y escribe el tileset. Con `--mapa` también rehace `escuela.tmj` y se pierde lo que movieras en Tiled.

## Percheros de uniformes
- `perchero-chef`, `perchero-mesero`, `perchero-profesor` y `perchero-escolar` (tileset `objetos/percheros.tsj`, propiedad `uso` = su nombre): al tocarlos ofrecen ese uniforme. Sirven en cualquier mapa y se pueden mover en Tiled. Los dibuja `python tools/mapa/percheros.py`; `node tools/mapa/poner_percheros.mjs` los puso en `restaurante.tmj` y `escuela.tmj` (si ya están, no hace nada).
