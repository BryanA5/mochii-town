# Human Town

Juego social 2D pixel-art (navegador) para la comunidad latina. Crea tu personaje humano chibi, pasea por el pueblo, siéntate, acuéstate y conversa.

## Requisitos
- Node.js 22+ (probado con 26) y Git
- Archivo `.env` en la raíz (ver `.env.example`)

## Comandos
```bash
npm install        # una vez
npm run dev        # servidor (ws://localhost:2567) + cliente (http://localhost:5173)
npm run typecheck  # revisar tipos
npm run sprites    # genera tools/out/preview.png con todos los sprites
npm run sprites:import   # convierte assets/sprites/*.png al juego (ver assets/sprites/LEEME.md)
npm run map:import       # carga el mapa de Tiled (assets/mapa/mapa.tmj) al juego (ver assets/mapa/LEEME_MAPA.md)
npm run build      # build de producción del cliente (client/dist)
```

## Estructura
| Carpeta | Qué hay |
|---|---|
| `shared/src/character.ts` | Generador de sprites del personaje (capas, contorno automático, animaciones) |
| `shared/src/world.ts` | Colisiones y punto de aparición del mapa (lo usan cliente y servidor) |
| `shared/src/map.gen.ts` | Mapa importado de Tiled (generado por `npm run map:import`, no editar) |
| `client/src/mapArt.ts` | Dibuja el mapa: suelo, sombras, objetos, luces de faroles/fogatas y guirnaldas |
| `shared/src/protocol.ts` | Mensajes entre cliente y servidor |
| `client/src/` | Dashboard, editor de personaje, juego (Canvas 2D + Vite) |
| `server/src/` | Servidor WebSocket en tiempo real + filtro de groserías |

## Sprites
- Los dibujos del personaje están en `assets/sprites/` como PNG de 80×80 (cuerpo, caminar, sentarse, acostarse, peinados, cejas y bocas). Se editan con cualquier programa de pixel art y se cargan al juego con `npm run sprites:import`. Formato, paleta y nombres de archivo: `assets/sprites/LEEME.md`.
- `shared/src/poses.gen.ts` se genera desde esos PNG: no lo edites a mano.
- Nunca muestra la espalda ni el perfil: se refleja (espejo) para mirar hacia donde camina, y mantiene esa dirección al sentarse o acostarse.
- Cada píxel guarda su nivel de sombra y su zona del cuerpo (calculada al importar); la piel y la ropa se recolorean (el short blanco es parte del modelo base) respetando esas sombras.
- Peinados: 6 tonos (1 contorno ... 5 base, 6 brillo); el color elegido reemplaza el tono 5 y los demás mantienen la proporción. Todo el peinado es el item "Peinado (adelante)": lo que cae a los costados del cuerpo se dibuja detrás de los brazos. El "pelo de atrás" aparecerá en el editor cuando haya estilos.
- Movimiento solo con teclado: WASD / flechas corre, con Shift camina (mismos sprites, más lento). H gira la cabeza, P acerca y O aleja la cámara, doble clic hace que el personaje mire ahí.

## Base de datos (Supabase)
- `profiles`: se crea solo al registrarse (rol, ban).
- `characters`: personajes del usuario (`appearance` en JSON), máx. 20 por cuenta, protegido con RLS.
- Sin sesión iniciada, los personajes se guardan en el navegador y se suben al iniciar sesión por primera vez.

## Variables del servidor
- `PORT` (2567), `REQUIRE_AUTH=true` para exigir cuenta, `MAX_PLAYERS` (100).
- Cliente: `VITE_SERVER_URL` para apuntar a un servidor desplegado (por defecto `ws://<host>:2567`).
