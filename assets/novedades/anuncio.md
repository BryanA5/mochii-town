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

  COMENTARIOS
    Todo lo que esté entre  <!- -  y  - ->  (sin los espacios) no se muestra,
    como este bloque. Sirve para dejarte notas o esconder algo sin borrarlo.
-->
version: 0.1.5-beta
titulo: Novedades de la v0.1.5-beta

- 🗑️ Hay un **basurero** en la cocina: bota ahí lo que lleves en la mano (los platos preparados no)
- ⏱️ Lo que se deja en el **suelo** desaparece después de 1 minuto
- 🍎 La comida se lleva con la mano en alto
- 🎨 En el celular, los dibujos de otros se abren con **un solo toque**
- 🚫 Puedes **bloquear los dibujos** de alguien por 5 horas. Al ocultar o bloquear a un jugador, tampoco ves los suyos
- 🗺️ Retoques en el pueblo y en el restaurante

¿Ideas o problemas? Cuéntanos en [nuestro Discord](https://discord.gg/Q9uQ4dF4Vx).
