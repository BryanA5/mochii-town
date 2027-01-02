# Sprites de Human Town

Aquí están los dibujos del personaje que usa el juego. Edítalos y luego ejecuta:

```
npm run sprites:import
```

Ese comando convierte los PNG al archivo del juego (`shared/src/poses.gen.ts`). Si el juego está
abierto con `npm run dev`, se actualiza solo.

## Formato

- PNG de **80×80** píxeles, un píxel por cuadrito (escala 1x), con **fondo transparente**.
  También acepta lienzos de 37×56 (como tu hoja de sprites) y aumentos exactos (x2, x5...).
  Un fondo de un solo color también sirve: se toma el color de la esquina de arriba a la izquierda.
- Lo que se sale del cuadro (pelo, coletas, colas y accesorios altos o anchos) va en un PNG de **128×128**: es el
  mismo cuadro de 80×80 con espacio alrededor (24 px a los lados y 28 arriba). Pega `parado.png` en (24, 28) y dibuja
  encima. El juego ya no corta lo que se sale hasta ese tamaño.
- Los pies tocan la **fila 73** (contando desde 0). Mantén al personaje en la misma posición que `parado.png`.
- Usa solo los colores de la paleta. Si un color no es exacto, se usa el más parecido y el
  comando te avisa.

## Archivos

| Archivo | Qué es |
|---|---|
| `cuerpo/parado.png` | Modelo base. Su cabeza se copia a todas las poses (si tiene ojos dibujados, se le quitan: los ojos son capas). La cabeza va desde arriba hasta donde empieza el cuello (se detecta sola; ahora son 23 filas, de la 13 a la 35). En cada pose se pega donde está la cabeza de esa pose (si sube o baja por el rebote al caminar, la sigue). Los ojos, las pupilas, las cejas y la boca **no** van aquí: son capas aparte que se dibujan encima. |
| `cuerpo/caminar-1.png`, `caminar-2.png`... | Caminar: se reproducen en orden, 110 ms cada uno. Puedes poner los que quieras. |
| `cuerpo/sentarse-1..3.png` | Inclinarse, agacharse, sentado. |
| `cuerpo/acostarse-1..2.png` | Arrodillarse, recostado. |
| `cuerpo/comer-1..2.png`, `sentarse-comer-1..2.png`, `acostarse-comer-1..2.png` | Comer: iguales a `parado`, `sentarse-3` y `acostarse-2`, pero con la mano izquierda del personaje (el brazo de la derecha de la imagen) subiendo: `-1` a la altura del pecho, `-2` bajo el mentón. Las genera `python tools/comer/brazo.py assets/sprites` (el brazo está dibujado píxel a píxel en `tools/comer/plantillas.py`; con `--izq` usa el otro brazo, `plantillas_izq.py`). Si las retocas a mano, no vuelvas a correr el script. |
| `cuerpo/patinar-1.png`, `patinar-2.png` | Patinar: `parado` con una pierna empujando hacia atrás y afuera (1: la de la derecha de la imagen, 2: la otra). Deslizarse es `parado`. Las hace `python tools/patinar.py assets/sprites`: gira la pierna (como RotSprite) y deja el torso igual, así la ropa de arriba no cambia (sus `patinar-N.png` son copias de `parado.png`) y la de piernas se gira igual que la pierna. Las medias y el calzado salen de `tools/ropa_pies.py`. |
| `cuerpo/saludar-1..2.png`, `sentarse-saludar-1..2.png`, `acostarse-saludar-1..2.png` | Saludar con la mano: `-1` la mano arriba junto a la cabeza, `-2` ladeada hacia afuera; el juego las alterna. Las hace `python tools/comer/saludar.py assets/sprites` y luego `python tools/comer/ropa_comer.py assets/sprites` las prendas de torso; pantalones, medias y calzado salen solos de la pose base. Asentir, negar y llorar no tienen sprites: el juego mueve la cabeza y dibuja las lágrimas (`FaceOverride.head` y `.tears` en `shared/src/character.ts`). |
| `cuerpo/acostarse-trineo.png` | Sentado en el trineo de la carrera: `acostarse-2` con las piernas bajando en la diagonal de la pista (2:1) y todo 15 px más arriba. La hace `python tools/trineos/pose.py assets/sprites`, que corre igual cada pantalón, media y calzado (y copia las prendas de torso): **si agregas una prenda, vuelve a correrlo**. El pelo, los accesorios y las colas son los mismos de siempre. |
| `cuerpo/lanzar-1..2.png`, `sentarse-lanzar-1..2.png`, `acostarse-lanzar-1..2.png` | Tirar la bola de nieve con el brazo de la comida: `-1` el brazo atrás con la mano junto a la cabeza, `-2` el brazo estirado soltándola. Las hace `python tools/comer/lanzar.py assets/sprites`; la ropa de torso, `tools/comer/ropa_comer.py` (como las de comer); la de piernas es la de la pose base. |
| `cuerpo/tocar-1..2.png`, `sentarse-tocar-1..2.png`, `acostarse-tocar-1..2.png` | Tocar la guitarra: solo cambian los dos brazos. El grande rasguea sobre la boca de la guitarra (`-1` arriba, `-2` abajo) y el chico agarra el mástil. Las hace `python tools/comer/tocar.py assets/sprites`. La ropa de torso (las dos mangas) sale de `tools/comer/ropa_tocar.py`. Piernas, medias y calzado son copia de la pose base. |
| `guitarra/<pose>.png` | La guitarra de cada pose de tocar (80x80, colores fijos). Se dibuja sobre el torso y su ropa, y deja un hueco donde están los brazos, que quedan delante. La hace `tocar.py`. |
| `cuerpo/trompeta-*`, `violin-*` (y `sentarse-`/`acostarse-`) + `trompeta/<pose>.png`, `violin/<pose>.png` | Tocar trompeta y violín, igual que la guitarra. Trompeta: manos en los pistones y campana al frente; `-2` tiene los pistones apretados. Violín: apoyado en el hombro, con la mano chica en el mástil y el arco en la grande; `-1` y `-2` mueven el arco de un lado al otro. Las hace `python tools/comer/instrumentos.py assets/sprites`. Las mangas se hacen con `ropa_tocar.py`; piernas, medias y calzado son copias de la base. |
| `cuerpo/flauta-*`, `piano-*` (y `sentarse-`/`acostarse-`) + `flauta/<pose>.png`, `piano/<pose>.png` | Tocar flauta y piano. Flauta: traversa, de la boca hacia la izquierda de la imagen, la mano chica cerca de la boca y la grande al final; en `-2` los dedos se corren. Piano: un teclado chico sostenido frente a la panza con las teclas arriba; `-1` aprieta la mano grande y `-2` la chica. Las hace `python tools/comer/instrumentos.py assets/sprites flauta piano`. Mangas con `ropa_tocar.py`; piernas, medias y calzado son copias de la base. |
| `patines/<pose>.png` | Las cuchillas de los patines (solo el metal) bajo los pies, en las poses de pie (parado, caminar, patinar, comer, lanzar). Colores fijos. En el hielo el personaje se dibuja 3 px más arriba y esto va debajo del cuerpo. Las hace `python tools/patines.py assets/sprites` (vuelve a correrlo si cambias los pies de una pose). |
| `cuerpo/partes/<pose>.png` | Mapa de partes de cada pose (80×80, mismos nombres que en `cuerpo/`), pintado sobre la silueta del cuerpo sin la cabeza. `#ff0000` torso y cuello, `#00c800` brazo izquierdo (el de la izquierda de la imagen), `#0000ff` brazo derecho, `#ffff00` mano izquierda, `#00ffff` mano derecha, `#ff00ff` piernas y cadera. Con él se marcan las partes del cuerpo: la mano es justo la que pintas, el codo queda a medio camino entre el hombro y la mano (con al menos 4 filas de antebrazo) y el resto es brazo; eso decide dónde terminan las mangas de la ropa automática. El cuello, la cadera y la rodilla también se miden en cada pose: el cuello es la parte angosta bajo la cabeza (el torso empieza donde se ensancha en los hombros) y, de pie y al caminar, las piernas empiezan en la entrepierna (la primera fila donde las piernas son dos) y la rodilla queda a medio camino entre la entrepierna y el pie. La ropa dibujada por código se mide con esas partes, así que sigue al cuerpo si lo alargas o acortas. También lo usa la ropa automática (abajo). Opcional: el antebrazo se puede pintar aparte, `#006400` (brazo izquierdo) o `#000080` (brazo derecho); entonces el codo es donde tú lo pintes (hace falta cuando la mano está más arriba que el codo, como en `comer-2`). Si falta el mapa de una pose, las partes se calculan solas y el comando avisa. `sprites:import` no lo lee como pose y `sprites:export` no lo toca. |
| `peinados/1-nombre.png`... | Peinados. El número es el orden en el editor y el nombre es el que se muestra (los guiones se cambian por espacios). Dibuja el pelo sobre `parado.png` en otra capa y exporta solo esa capa, o todo junto: el comando separa el pelo por sus colores. Un peinado de una captura a escala 5 sobre este mismo modelo se pasa con `python tools/peinados/convertir.py captura.png assets/sprites/peinados/N-nombre.png` (lo alinea con la cara y lo deja en los tonos de pelo). Lo que queda detrás del cuerpo (por ejemplo, el pelo largo a los costados) se dibuja detrás de los brazos. |
| `peinados/atras/1-nombre.png`... | Opcional: **solo** los píxeles del peinado que van **detrás del cuerpo**, con el mismo nombre que en `peinados/`. Si existe, manda: lo de `atras/` va detrás (del cuerpo y de toda la ropa) y el resto del peinado va adelante (encima del cuerpo y de toda la ropa). Si no existe, el pelo se separa solo: lo que cae sobre el cuerpo de `parado.png` va adelante y lo demás detrás. En los dos casos, lo que el cuerpo tapa detrás se rellena con el tono 2, por si un brazo se balancea hacia afuera. Con la cabeza girada, el peinado se refleja junto con ella. Los 18 peinados ya tienen su `atras/` completo (la melena entera por detrás del cuerpo): lo hace `python tools/accesorios/relleno_peinados.py`, sin tocar `peinados/`. Con `atras/` ya no se agrega el relleno automático. |
| `ropa/torso/1-nombre/` | Prendas de torso dibujadas por ti: una carpeta por prenda, con un PNG por pose y los mismos nombres que en `cuerpo/` (`parado`, `caminar-1`…`caminar-13`, `sentarse-1..3`, `acostarse-1..2`), en coordenadas del cuadro. `parado.png` es obligatorio. **Si falta otra pose, se dibuja sola** desde `parado.png` con la ropa automática (el mismo algoritmo de `tools/ropa_auto.py`, ahora dentro del comando): el torso se copia movido como el cuello, cada manga se redibuja fila por fila sobre el brazo con el puño justo encima de la mano, lo que dibujaste fuera del cuerpo en `parado.png` (mangas anchas, capucha, basta) se respeta también en las demás poses (ver **ropa holgada** abajo), las manos nunca se tapan y, al sentarse o acostarse, las piernas quedan delante. Esas poses no se escriben: se rehacen en cada importación, así que si cambias `parado.png` cambian con él. Para retocarlas a mano, ejecuta `npm run sprites:import -- --escribir-ropa`: escribe los PNG que faltan y desde ahí se usan como dibujo tuyo. Aparecen en el editor después de las prendas actuales, con el nombre de la carpeta (los guiones se cambian por espacios). **Color:** dibújalas en grises. El color "Tela" que elija el jugador tiñe cada píxel según su luminancia, así que con el blanco por defecto se ven idénticas al PNG. Un color que no sea gris también se tiñe y cambia de tono (el comando te avisa). |
| `ropa/piernas/1-nombre/` | Prendas de piernas (pantalones, faldas...), igual que `ropa/torso/`: una carpeta por prenda y un PNG por pose, en grises. Van encima de las piernas (y del short); al sentarse o acostarse, encima de la ropa de torso. Si falta una pose de caminar, se dibuja sola siguiendo las piernas: la cadera se copia movida como la cadera y cada pierna del pantalón se redibuja fila por fila sobre la pierna, con el borde justo encima del pie (los pies nunca se tapan); una falda (`"tipo": "falda"` en `prenda.json`) se mueve entera con la cadera, sin seguir cada pierna. Para las poses sentadas usa `python tools/ropa_piernas.py ropa/piernas/1-nombre`: recorre cada pierna desde la cintura hasta el tobillo (aunque esté doblada o estirada) y la pinta con la tela de la prenda usando el sombreado del propio cuerpo (piel → tela, sombra → sombra de la tela, contorno → contorno), con la pretina, los puños y las rayas a la misma altura que en parado, hasta donde llega en parado; el pie nunca se tapa. Las 5 prendas actuales tienen sus 13 pasos de caminar sacados de tus videos. Las 4 prendas de `ropa/torso/` también tienen sus 13 pasos de caminar sacados de tus videos (`Imagenes_referencia/ropa-torso_referencia`). Aparecen en el editor en "inferior". |
| `ropa/cabeza/1-nombre.png` | Accesorios de cabeza (gorros, lazos...): un solo PNG alineado con `parado.png`, en grises. Siguen a la cabeza como el pelo: en cada pose van donde está la cabeza y, con la cabeza girada, se reflejan con ella. Van encima del pelo de adelante. |
| `ropa/cabeza/fijo/1-nombre.png` (y `ropa/cuello/fijo/`) | Opcional: las partes del accesorio que **no se tiñen** y quedan siempre con el color dibujado (por ejemplo, la bolita y el borde blanco del gorro navideño). Mismo nombre y misma posición que el accesorio; basta con pintar esos píxeles (cualquier color: solo cuenta que no sean transparentes). El resto del accesorio se tiñe como siempre. |
| `ropa/cuernos/1-nombre.png` | Cuernos y orejas de animal (conejo, gato, zorro...): un solo PNG alineado con `parado.png`, en grises (se tiñen), y opcionalmente `ropa/cuernos/fijo/1-nombre.png` con lo que no se tiñe (el rosado de dentro de las orejas). Siguen a la cabeza igual que `ropa/cabeza/`. Van **encima del pelo de adelante y de la cabeza**, y debajo de los gorros de `ropa/cabeza/`. |
| `ropa/orejas/1-nombre.png` | Orejas (de elfo...): un solo PNG alineado con `parado.png`, pintado con los **colores de la piel** del cuerpo (`#ffe6df` piel, `#ecd2cf` sombra, `#64435d` contorno), así que toman el tono de piel del jugador igual que el cuerpo. Tapan la oreja normal de la cabeza (que queda debajo, sin borrarse). Siguen a la cabeza y van **detrás del pelo de adelante**, como la oreja normal. La opción 0 es la oreja normal. |
| `ropa/medias/1-nombre/<pose>.png` y `ropa/calzado/1-nombre/<pose>.png` | Medias y calzado: un PNG por pose, como `ropa/piernas/`, en grises (se tiñen). Basta con dibujar `parado.png`: `python tools/ropa_pies.py assets/sprites/ropa/calzado/1-nombre` dibuja las otras 24 poses siguiendo la pierna (cada píxel queda a la misma distancia de la planta del pie que en parado, así el zapato o la media mide lo mismo caminando, sentado o acostado). Con `--todo` las rehace. Una media que sobresale de la pierna lleva `prenda.json` con `{"suelta": true}`. Las medias van bajo el pantalón y el calzado encima. Los que vienen con el juego salen de `python tools/pies_diseno.py assets/sprites`. |
| `ropa/cara/1-nombre.png` | Accesorios de cara (mascarilla, marcas, curita...): un solo PNG alineado con `parado.png`, en grises. Siguen a la cabeza como `ropa/cabeza/`, van encima de los ojos y la boca y debajo del pelo de adelante. |
| `ropa/lentes/1-nombre.png` | Lentes: igual que `ropa/cara/` (encima de la cara, debajo del pelo de adelante). El vidrio de los lentes claros va vacío para que se vean los ojos. Los de `ropa/cara/` y `ropa/cuello/` que vienen con el juego salen de `python tools/accesorios_diseno.py assets/sprites`; los 9 lentes (rectangulares, redondos, de sol, pixel, grandes, deportivos, media montura, ovalados, monóculo), de `python tools/accesorios/lentes.py assets/sprites/ropa/lentes`. |
| `coletas/izquierda/N-nombre.png`, `coletas/derecha/N-nombre.png`, `coletas/atras/N-nombre.png` | Coletas (en la paleta de pelo de 6 tonos: toman el color de pelo). Izquierda y derecha son de la izquierda/derecha de la imagen (se pueden combinar para dos coletas); `atras/` son colas de caballo sueltas. Van **detrás de todo**: del cuerpo, de la ropa y del pelo de atrás. Siguen a la cabeza igual que el peinado (en cada pose solo se mueven, no cambian de dibujo; con la cabeza girada se reflejan con ella). Son dibujos propios y completos, con la raíz dentro de la cabeza: `python tools/accesorios/coletas.py`. |
| `ropa/colas/N-nombre.png` | Colas de animal (y alas), en grises (se tiñen con su propio color). Van detrás del cuerpo y del pelo de atrás (y delante de las coletas). En cada pose se mueven con la cadera (el centro del borde de abajo del torso rojo en `cuerpo/partes/`), sin cambiar de dibujo, y nunca bajan del suelo (fila 73). Son dibujos propios y completos, con la raíz detrás de la cadera (41, 51): `python tools/accesorios/colas.py`. Para que una cola nueva siga a la cadera al sentarse sin chocar con el suelo, su punto más bajo no debe pasar de la fila 62. Las poses de comer, lanzar y tocar usan la cadera de su pose base. |
| `ropa/audifonos/N-nombre.png` | Audífonos: un solo PNG alineado con `parado.png`, en grises (se tiñen). Siguen a la cabeza como `ropa/cuernos/`. Van **encima del pelo de adelante y de los cuernos/orejas de animal**, y debajo de los gorros de `ropa/cabeza/`. |
| `ropa/capuchas/N-nombre.png` y `capuchas/atras/` | Capuchas: un PNG alineado con `parado.png` (128x128), en grises, con el hueco de la cara. `atras/` (mismo nombre) es el forro que se ve detrás de la cara. Siguen a la cabeza. Van encima del pelo y debajo de cuernos, audífonos y gorros. El juego esconde el pelo que quedaría fuera de la capucha, las coletas y las orejas; el pelo largo sale por debajo. |
| `ropa/capas/N-nombre.png` y `capas/frente/` | Capas: el PNG principal va detrás del cuerpo (y detrás de la cola y del pelo largo) y `frente/` (mismo nombre) son los hombros y el broche, delante de la ropa. Siguen al cuello; al sentarse descansan en el suelo y al caminar ondean solas: no hay que dibujar más poses. |
| `ropa/alas/N-nombre.png` | Alas: detrás de todo. Siguen al cuello y al caminar aletean solas. Para que quepan en la vista previa, entre las columnas -7 y 88 de `parado.png`. |
| `ropa/<accesorio>/color2/N-nombre.png` | Opcional, en cualquier carpeta de accesorios: los píxeles que llevan un **segundo color** que elige el jugador (como `fijo/`: solo cuenta dónde hay píxeles). |
| `ropa/<accesorio>/opciones.json` | Opcional: por cada archivo (sin `.png`), `color` = el color o los dos colores con los que empieza, y `"suelto": true` en los de cabeza que no aplastan el pelo (tiara, corona, lazo, aureola). Los accesorios de enero de 2027 salen de `python tools/accesorios/lote_cabeza.py assets/sprites` y `lote_espalda.py`. |
| `ropa/cuello/1-nombre.png` | Accesorios de cuello (bufandas, collares...): un solo PNG alineado con `parado.png`, en grises. Siguen al cuello: en cada pose se mueven igual que el cuello (el borde de arriba del torso en `cuerpo/partes/`). |
| `cejas/1-nombre.png`... | Cejas. Solo las cejas, sobre un lienzo transparente de 80×80 alineado con `parado.png` (dibújalas en otra capa encima de `parado.png` y exporta solo esa capa). El número es el orden en el editor. |
| `bocas/1-nombre.png`... | Bocas. Igual que las cejas. |
| `ojos/1-nombre.png`... | Estilos de ojos, igual que las cejas, **sin pupila**. El 1 es el ojo por defecto. Las cajas de los ojos del 1 ubican los lentes y el rubor. |
| `pupilas/N-dirección.png` | La pupila (solo `#5e5468`) para cada dirección de la mirada: `1-centro`, `2-arriba`, `3-arriba-derecha`, `4-derecha`, `5-abajo-derecha`, `6-abajo`, `7-abajo-izquierda`, `8-izquierda`, `9-arriba-izquierda`. Se reconocen por el nombre. "Derecha" es la derecha del dibujo (el personaje mira a la derecha). Se dibuja después de los ojos y **solo sobre el blanco** del ojo elegido (`#ffffff` o `#bfbbc3`): nunca se sale del ojo, y con ojos cerrados o felices no se ve. |

**Recorte de las capas de la cara:** no se recortan a la caja de la cabeza. Se dibujan sobre la cabeza
y sobre lo que haya debajo, aunque sea transparente (por ejemplo, una lengua que baja hasta la fila 43,
bajo la barbilla). Solo las tapa lo que va delante de la cara: el peinado y los accesorios de cabeza.
Las pupilas son la excepción: solo se ven sobre el blanco del ojo.

## Comer (`comida/`, `tools/comer/`)

- `comida/<comida>.png`: la comida en la mano, el mismo dibujo que en el mapa. `<comida>-1.png` y `-2.png`: con uno y dos mordiscos (del lado que queda contra la boca). `migajas-<comida>.png`: las migajas que caen al terminar.
- `comida/comida.json`: por comida, su tamaño, `agarre` (el punto que va sobre el centro de la mano) y `boca` (el punto que toca la boca al morder), y los colores de las migajas.
- `comida/manos.json`: `mano` = centro de la mano que sostiene la comida en cada pose (marco de 80×80, sale del cian `#00ffff` de `cuerpo/partes/`); `boca` = centro de la boca en las poses de comer.
- `bocas/7-masticar-abierta.png` y `8-masticar-cerrada.png`: el juego las alterna al masticar (también se pueden elegir como boca).
- Todo esto lo escribe `python tools/comer/comida_mano.py`. Si redibujas una pose, corre otra vez ese script para que `manos.json` siga a la mano.
- Prendas de torso en las poses de comer: `python tools/comer/ropa_comer.py assets/sprites` copia la prenda de la pose base (`parado`, `sentarse-3`, `acostarse-2`) y le dibuja una manga nueva siguiendo el brazo, con los mismos grises. No pisa una pose ya dibujada salvo con `--forzar`. Una prenda nueva: córrelo después de dibujarla (si no, `sprites:import` la hace con la ropa automática, que con la mano en la cara queda peor). Las prendas de piernas de esas poses son copias de las de la pose base.

## Cabello por secciones (`peinados/secciones/`)

- `base/`, `flequillo/`, `mechones/` y `atras/`: partes de pelo que se combinan entre sí, con un peinado completo y con las coletas. Un PNG por parte (`N-nombre.png`, 128×128, en los 3 amarillos del pelo), alineado con `parado.png`. `atras/` va detrás del cuerpo; las otras, delante, en este orden: peinado completo, base, mechones, flequillo. Las nuevas van **al final** de su carpeta.
- `mascara/N-nombre.png` (opcional, también en `coletas/izquierda/` y `derecha/`): los píxeles que su autor pintó de otro color, con ese color (hasta 8). El editor los ofrece como patrón "Diseño original" y cada uno se puede cambiar.
- Los de la comunidad salen de `peinados/secciones_peinados_referencia/` con `python tools/peinados/comunidad.py`. Para agregar otro, ponlo en `LISTA`.
- Coletas nuevas: al final de `izquierda/` y `derecha/`. En la lista de la izquierda salen después de las colas sueltas, para que los personajes guardados no cambien.

## Prendas de dos colores y uniformes

- `prenda.json` con `"color2"` = `{"#color del PNG": "#gris"}`: esos píxeles son el segundo color de la prenda (Color 2 en el editor).
- `python tools/ropa_uniformes.py assets/sprites` dibuja `parado.png` de las prendas 10 a 13 de torso, el pantalón 13, los zapatos 8, el gorro de chef, el corbatín y el lazo. Las demás poses ya están hechas; `--pasos` rehace el pantalón al caminar y `--mangas` las mangas del mesero.
- Qué lleva cada uniforme y en qué colores: `shared/src/atuendos.ts`.

## Escuela (`escuela/`)

- Lo que se lleva en la mano: `cuaderno-<color>`, `firmado-<color>` (el ya firmado), `libro-<color>` (8 colores), `abierto-…` (cada uno, abierto), `balon` y `balon-1..4` (girando), `varita` y `varita-mano`.
- De las ventanas y la barra: `tiza`, `borrador`, `robar`. Los hace `tools/mapa/escuela/mano.py`; el juego los usa en `client/src/escuela-mano.ts`.

## Conejos (`conejos/`)

- `conejo.png`: una fila de 10 cuadros de 28×24 mirando a la derecha, con los pies en la fila 22 y el centro en la columna 13: sentado, parpadeo, oreja, parado-1 y -2 (se lava la cara), salto-1..3, sale-1 y -2 (sale de la nieve). Lo hace `python tools/conejos/conejos.py assets/sprites/conejos`; el juego los mueve en `client/src/conejos.ts`.

## Ropa holgada (`prenda.json`)

Opcional, dentro de la carpeta de una prenda (`ropa/torso/N-nombre/` o `ropa/piernas/N-nombre/`):

```json
{ "tipo": "holgada", "holgura": 4 }
```

- `"holgada"` (lo normal, aunque no haya `prenda.json`): lo que dibujaste **fuera del cuerpo** en
  `parado.png` se conserva en las poses automáticas. Las mangas anchas mantienen su ancho alrededor
  del brazo al caminar, y la capucha (o un cuello grande que cae sobre el hombro) se mueve entera con
  el cuello, sin aplastarse.
- `"ajustada"`: todo se recorta a la silueta del cuerpo de cada pose (el comportamiento antiguo).
- `"falda"`: la prenda entera se mueve rígida con la cadera (o el cuello, en un vestido), sin seguir
  cada pierna y sin crecer piernas abajo.
- `"holgura"`: cuántos píxeles como máximo puede salir la prenda del cuerpo. Si no lo pones, se mide
  en `parado.png` (hasta 6).

No hace falta una base distinta para cada prenda: se dibuja solo `parado.png` y, si una pose queda
mal, se dibuja a mano ese PNG y manda sobre el automático.

## Orden de capas

De atrás hacia adelante: coletas, colas, pelo de atrás, cuerpo (con el short), prendas de piernas, brazos, ropa de
torso, manos, accesorios de cuello, cabeza, pelo de adelante (con sus mechones), cuernos/orejas de animal, audífonos y accesorios de cabeza.
Los brazos van delante de las prendas de piernas, como al estar de pie con los brazos a los lados.
Al sentarse o acostarse, las piernas y la prenda de piernas pasan delante de la ropa de torso.

## Paleta

Cuerpo (la piel se recolorea desde estos tonos; el short blanco es parte del modelo base y no cambia de color):

| Color | Uso |
|---|---|
| `#64435d` | contorno |
| `#ffe6df` | piel |
| `#ecd2cf` | sombra de piel |
| `#d8b8bb` | sombra profunda |
| `#ffffff` | short (debajo de la cabeza el blanco se lee como short, en la cara es el blanco del ojo) |
| `#f0f0f0` | sombra y dobladillo del short |

Ojos y pupilas (siguen los colores de ojos que elija el jugador):

| Color | Uso |
|---|---|
| `#000000` | pestañas (color de pestañas) |
| `#ffffff` | blanco del ojo (color del blanco) |
| `#bfbbc3` | brillo del ojo (se oscurece igual que el blanco) |
| `#ecd2cf` | sombra del párpado (sigue la sombra de piel) |
| `#5e5468` | pupila (color de ojos) |

Cejas y bocas:

| Color | Uso |
|---|---|
| `#b79aa2` | cejas (y nariz): sigue el color de cejas |
| `#e2c7c6` | ceja clara: sigue el color de cejas |
| `#b09199` | boca (fijo) |
| `#ffafc3` | lengua (fijo) |

Pelo, con 6 tonos (el jugador elige el color base y los demás se ajustan solos):

| Tono | Color | Uso |
|---|---|---|
| 1 | `#442825` | contorno |
| 2 | `#583e34` | sombra profunda |
| 3 | `#70534a` | sombra |
| 4 | `#85675a` | media sombra |
| 5 | `#987a68` | base |
| 6 | `#b39a8d` | brillo |

En todas las capas de la cara, los colores de contorno y piel del cuerpo siguen el color de piel del
jugador. En las cejas y bocas, `#b79aa2` y `#e2c7c6` siguen el color de cejas. Cualquier otro color se
queda tal cual lo dibujaste. En ojos y pupilas, `#000000`, `#ffffff`, `#bfbbc3` y `#5e5468` siguen los
colores de ojos (en cejas y bocas esos colores quedan fijos, por ejemplo unos dientes blancos).

## Empezar de nuevo desde lo que tiene el juego

`npm run sprites:export` reescribe estos PNG con lo que el juego usa ahora (borra tus cambios sin importar). No toca `cuerpo/partes/` y no escribe las poses de ropa que se dibujaron solas.

## Referencias de pelo, colas y accesorios (`tools/accesorios/`)

`python tools/accesorios/referencias.py` pasa las capturas de `Imagenes_referencia/` (modelo pelado sobre fondo verde, a escala 5) al juego: los peinados 11 a 18, los audífonos, las orejas de gato esponjosas y los cuernos largos (`orejas_cuernos-referencia/`) y la boina (`accesorio_cabeza_referencia/boina.png`). Alinea cada captura con `parado.png`, se queda con lo que no es cuerpo ni fondo y pasa el pelo a la paleta de pelo. Los cuernos largos se acortan 5 filas para que entren en el cuadro. Si retocas a mano uno de esos PNG, no vuelvas a correr el script.
