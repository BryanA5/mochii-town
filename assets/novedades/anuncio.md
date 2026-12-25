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
version: 0.1.4-beta
titulo: ¡Bienvenido a la v0.1.4-beta!

![Cocinar una pizza en el restaurante de Mochii Town](cocina.mp4)

**¡Abrió el restaurante de Mochii Town, con cocina incluida!**

🍕 La cafetería ahora es un **restaurante**. Entra a la cocina, busca las recetas en el libro, saca los ingredientes de los estantes y prepáralos: corta, amasa, bate, fríe y llévalos al **horno especial**. Hay 11 platos para descubrir.

![Servir y comer en las mesas del restaurante](restaurante.mp4)

🍝 Lleva tu plato a la mesa, siéntate con tus amigos y compártelo: cualquiera puede recogerlo y comérselo.

![Un jugador en llamas por equivocarse de receta](cocina-quemado.mp4)

🔥 Eso sí: el horno siempre te pregunta si estás seguro. Si la receta está mal, ¡sales corriendo en llamas!

---

![Dibujos en Mochii Town](anunciodibujo2.mp4)
![Hoja de dibujo en Mochii Town](anunciodibujo1.png)

**¡Dibuja, guarda tus obras en la mochila y muéstralas en el mundo!**

🥳 Acabamos de añadir una función para **dibujar**, la cual puedes encontrar en tu mochila. Dibuja y pasa el tiempo, muestra el resultado a tus amigos y a la comunidad de Mochii town.
Demuestra el artista interior que llevas dentro 🎨. 

![Carrera de nieve en Mochii Town](trineo.mp4)

**¡Explora la montaña más alta, y participa en el minijuego de carrera de trineos!**

¡Compite solo, o contra 2, 3 y hasta contra 4 jugadores en una carrera bajando la montaña! 
Sé cuidadoso y no caigas en los obstáculos, reta a tus amigos, y sé el rey o reina de la montaña 🏔️. 

---

## Novedades de la v0.1.4-beta

- ✨ NUEVO MODELO DE AVATAR
- 🎀 Nuevos **peinados** y **ropa** 
- 🎒 Se añadió la **mochila** para cada jugador, ahora puedes llevar instrumentos, comida, dibujos u objetos y sacarlos cuando gustes. 
- 🎶 Instrumentos musicales **flauta**, **piano**,  **guitarra**, **violín** y **trompeta**
- 🍽️ La cafetería se convirtió en **restaurante**, con música propia
- 👩‍🍳 **Cocina** con libro de recetas, horno especial y 11 platos para preparar
- 🪑 Ahora puedes sentarte encima de los taburetes, y las piernas pasan por debajo de las mesas

## Errores corregidos 

- Bugs al cargar mapas, cafetería, montaña y aparecer fuera del mundo.
- Se arregló el problema que causaba el no poder escuchar los instrumentos al entrar al server.

<!--
### Arreglos

- El perfil propio de los Supporter ya se ve bien
- Volvió el aviso de *"Desconectado"* cuando se cae la conexión -->

¿Ideas o problemas? Cuéntanos en [nuestro Discord](https://discord.gg/Q9uQ4dF4Vx).
