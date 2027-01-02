<!--
  ═══════════════════════════════════════════════════════════════════════
   ANUNCIO DE NOVEDADES (el panel que ven los jugadores al entrar)
  ═══════════════════════════════════════════════════════════════════════

  CÓMO PUBLICARLO
    1. Escribe aquí lo nuevo (borra lo de la versión anterior o déjalo abajo).
    2. npm run anuncio      → lo deja listo (y te avisa si algo está mal).
    3. npm run publicar     → lo sube; los jugadores lo ven al recargar o entrar.
    Cada jugador lo ve UNA sola vez. Si cambias el anuncio y vuelves a correr
    "npm run anuncio", todos lo ven otra vez. Si no cambiaste nada, no.
    Para un cambio chico, que no le salte a quien ya vio el anterior:
      npm run anuncio -- --sin-aviso    (igual queda en "changelog")
    Para verlo antes en tu computadora: npm run anuncio y luego npm run dev
    (si ya lo viste, ábrelo con "changelog", abajo a la izquierda del menú).

  LAS DOS PRIMERAS LÍNEAS (arriba del todo, fuera de los comentarios)
    version: 0.1.0-beta          → sale en el pie del menú: "versión 0.1.0-beta"
    titulo: ¡Bienvenido a ...!   → el título del panel. Si la quitas, queda
                                   "¡Bienvenido a la v0.1.0-beta!"

  TÍTULOS
    # Título grande
    ## Subtítulo
    ### Subtítulo chico

  TEXTO
    Una línea normal es un párrafo.
    Si escribes otra línea justo debajo, va en la línea siguiente (salto de línea).

    Una línea en blanco empieza un párrafo nuevo (con un poco más de espacio).

    **negrita**     *cursiva*     ~~tachado~~
    {verde}texto en color{/}   colores: verde, rojo, azul, amarillo, morado,
                               rosado, naranja, gris
    [texto del enlace](https://mochii.town)   (el enlace debe empezar con https://)
    Los emojis se escriben tal cual: 🎄 🎁 ✨

  LÍNEA QUE SEPARA
    ---

  LISTA (con viñetas)
    - Primer punto
    - Segundo punto con **negrita**

  IMAGEN, GIF O VIDEO (sola en su línea)
    ![descripción](foto.png)        → el archivo va en assets/novedades/
    ![descripción](animacion.gif)   → los gif se mueven solos
    ![descripción](clip.mp4)        → video .mp4 o .webm: se reproduce solo,
                                      sin sonido, en bucle (con controles)
    ![descripción](https://www.youtube.com/watch?v=XXXXXXXX)  → video de YouTube
    Si quieres varios seguidos, pon cada uno en su línea: el primero sale arriba.
    Tamaño recomendado: 1200×700 o parecido (se ajusta al ancho del panel).
    Que pesen poco (una imagen < 1 MB, un video < 5 MB): se descargan al entrar.

  EN OTROS IDIOMAS
    El mismo anuncio en inglés, ruso e indonesio está en la carpeta "idiomas":
    anuncio.en.md, anuncio.ru.md y anuncio.id.md. Se escriben igual que este.
    La línea "version:" tiene que ser la misma; si no, en ese idioma se ve este.

  COMENTARIOS
    Todo lo que esté entre  <!- -  y  - ->  (sin los espacios) no se muestra,
    como este bloque. Sirve para dejarte notas o esconder algo sin borrarlo.
-->
version: 0.1.8-beta
titulo: ¡Nuevo: luces realistas!

# 💡 Luces realistas

**El pueblo ahora tiene luz de verdad**, y cambia de día, al atardecer y de noche.

![La plaza de día, al atardecer y de noche](luces.png)

- ☀️ El sol, los faroles y las lucecitas iluminan todo, también a tu mochi, y hacen **sombras**
- ⚙️ ¿Te va lento? Apágalas en **Configuración**, pestaña **Pantalla**

---

# 🪽 ¡A volar!

**Lo pidieron y ya está aquí: con unas alas puestas, tu mochi puede volar.** Sirven todas las alas del juego.

![Mochis volando sobre la colina con sus alas](vuelo.png)

- 🦋 **Para volar:** ponte unas alas (en **Personajes**, pestaña **accesorios**) y toca el botón de las alitas, a la derecha. En PC, pulsa **C** estando de pie
- ⬇️ **Para bajar:** toca el mismo botón. En PC, pulsa **X**
- ⛰️ **Cruza por el aire** la colina, las cercas, las piedras y hasta el acantilado de la montaña. Los árboles, los postes y los edificios no se pueden atravesar
- 🚪 Para entrar a la escuela o al restaurante, primero baja al suelo

---

# 🎀 Accesorios nuevos

**🎀 ¡58 accesorios nuevos para tu personaje!** Búscalos en **Personajes**, en la pestaña **accesorios**.

![Personajes con capuchas, capas, alas y sombreros nuevos](accesorios.png)

- 🐸 **Capuchas:** gato, conejo, oso, rana, dinosaurio, tiburón y más. El pelo largo sale por debajo, y puedes sumarles cuernos, audífonos o un gorro
- 🧛 **Capas:** larga, corta, real, de vampiro, rota y estrellada. Ondean cuando caminas
- 🦋 **Alas:** de ángel, de murciélago, de hada, de mariposa, de dragón y unas alitas. ¡También aletean!
- 👑 **Para la cabeza:** sombrero de bruja, de copa, vaquero y pirata, corona, tiara, corona de flores, lazo, aureola y más
- 🦌 **Cuernos y orejas:** oso, ratón, perro, carnero, reno, antenas y unicornio
- 🥸 **Cara, lentes y cuello:** bigote, barba, antifaz, parche, pecas, lentes de corazón y de estrella, perlas, bandana, cascabel y más

Cada uno empieza con su propio color y puedes cambiarlo. ¡Muchos tienen **dos colores**!

## ✨ Otras cositas

- 📱 **El juego va más fluido en celulares**, sobre todo de noche y cuando hay mucha gente
- 🏀 **Baloncesto en celular:** mantén presionado para apuntar, y una guía te muestra hacia dónde va el balón
- 💇 El cabello **completo** ahora va encima de la **base** y los **mechones**, para combinarlos mejor
- 🔧 En algunos celulares el navegador se cerraba solo después de jugar un rato. Ya está corregido

---

# 🏫 La escuela de Mochii Town

**🏫 ¡La escuela ya abrió sus puertas!** Búscala en el pueblo y entra con tus amigos: tiene salón de clases, biblioteca, salón de arte y una cancha de baloncesto.

## ✏️ El salón de clases

![Escribiendo en un cuaderno en el salón de clases](escuela-cuaderno.mp4)

Siéntate en un pupitre, toma un **cuaderno** y pulsa **Escribir**. Puedes cambiar el color y el estilo de la letra, agregar hojas, guardarlo en tu **mochila** y **firmarlo** cuando lo termines.
También puedes escribir y dibujar con tiza en la **pizarra**, a la vista de todos.

## 📚 La biblioteca

![Leyendo en la biblioteca de la escuela](escuela-biblioteca.mp4)

Toca un **librero** para tomar un libro y ponte a leer donde más te guste: en un sillón, en la mesa o acostado en el suelo.

## 🏀 La cancha de baloncesto

![Un partido de baloncesto: robar el balón y encestar](escuela-baloncesto.mp4)

Toma un balón de la cesta, apunta al aro y lanza. Si apuntas a un compañero, se lo pasas. ¡Gana el equipo que llegue primero a **10 puntos**!

**¿Cómo se roba el balón?** Con la acción especial {morado}**Robar balón**{/}:
- Toca el **lápiz** ✏️ de la barra de abajo y entra en **Acciones**
- En **Acciones especiales**, busca {morado}**Robar balón**{/} y pulsa **Poner en la barra**
- Acércate a quien lleva el balón: cuando el botón **se encienda**, ¡púlsalo rápido!

---

🎨 Y en el **salón de arte** te esperan los caballetes para pintar.

---

## ✨ También es nuevo

- 💇 **Cabellos por secciones:** en el editor ahora armas tu propio peinado combinando **base**, **flequillo**, **mechones**, **cabello de atrás** y **coletas**
- 🎨 Cada parte del cabello puede tener su color, o marca **Mismo color en todo el cabello**. Algunos peinados traen además su **Diseño original**
- 🌎 **El juego en más idiomas:** español, inglés, ruso e indonesio. Elígelo con **Selecciona tu idioma**, debajo del botón Jugar
- 🎵 La escuela tiene su **propia música**
- 🏀 Los balones olvidados en el suelo desaparecen después de **1 minuto** (el del centro de la cancha se queda)

## 🔧 Errores corregidos

- Si se te iba la conexión y volvías a entrar, tu personaje anterior se quedaba en el mapa como un **clon**. Ya no pasa
- Ya no se puede tener el mismo personaje en dos pestañas a la vez: se queda en la última que abriste
- Los jugadores que perdían la conexión se quedaban **congelados** en el mapa. Ahora desaparecen en unos segundos
- En la lista de amigos, el nombre de la escuela salía mal escrito

---

¿Ideas o problemas? Cuéntanos en [nuestro Discord](https://discord.gg/Q9uQ4dF4Vx).
