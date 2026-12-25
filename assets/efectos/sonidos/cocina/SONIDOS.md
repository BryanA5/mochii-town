# Sonidos de la cocina

Cada sonido se activa solo al poner aquí un archivo con ese nombre (`.mp3`, `.ogg` o `.wav`). No hay que tocar código:
el juego ya los pide en su momento (`client/src/cocina-sonidos.ts`). Si falta alguno, ese momento queda en silencio.
Usan el volumen "Juego" de la configuración. Los marcados con ∞ se repiten sin parar mientras dura la acción: mejor que
empiecen y terminen igual, para que no se note el corte.

| Archivo | Cuándo suena | Qué buscar |
|---|---|---|
| `libro-abrir` | Se abre el libro de cocina | Tapa de libro grueso al abrirse |
| `libro-pagina` | Flechas del libro | Pasar una hoja |
| `estante-abrir` | Se abre un estante | Puerta de madera de alacena, corta |
| `nevera-abrir` | Se abre la refrigeradora | Puerta de refrigeradora que se despega, con un poco de zumbido |
| `nevera-cerrar` | Se cierra la refrigeradora | Puerta con goma que cierra suave |
| `tomar` | Botón "Usar" de un ingrediente | Toque corto, agarrar un objeto |
| `horno-abrir` | Se abre la vista del horno | Puerta metálica de horno |
| `horno-poner` | Se coloca un ingrediente en el horno | Bandeja o rejilla metálica, leve |
| `horno-quitar` | Se quita un ingrediente | Igual, más corto |
| `horno-cocinar` ∞ | Los 9 segundos que cocina el horno | Fuego de horno bajo, con burbujeo suave |
| `horno-campana` | Termina de cocinar | Campanita de cocina, un solo "ding" |
| `plato-destapar` | Se levanta la cúpula de metal | Metal que se levanta, con brillo |
| `plato-listo` | Aparece el plato, con confeti | "Tadá" corto y alegre |
| `sarten-freir` ∞ | Toda la partida de la sartén (baja si el huevo está en el aire o lejos del fuego) | Aceite friendo un huevo |
| `sarten-golpe` | El huevo choca con el borde o cae en la sartén | Golpe blando en metal |
| `sarten-lanzar` | El huevo sale por el aire | "Fuush" corto |
| `sarten-caer` | El huevo se cae fuera | Plaf húmedo, cómico |
| `cortar` | Cada corte del cuchillo | Un corte sobre tabla de madera |
| `amasar` | El rodillo pasa sobre la masa (cada 0,4 s) | Rodillo de madera, masa que se aplasta |
| `batidora` ∞ | 3 segundos de batidora | Licuadora encendida, sin que sature |
| `preparado` | Se termina un corte, masa, batido o se saca de la sartén | Aviso corto y positivo |
| `fuego` ∞ | Alguien en llamas cerca, durante 10 s (más bajo si está lejos) | Llamas crepitando; puede llevar un grito cómico |
| `error` | "Los ingredientes no fueron los correctos" | Error cómico, trompeta triste corta |
| `plato-poner` | Se deja un plato o un ingrediente | Plato de loza sobre mesa |
| `plato-levantar` | Se recoge un plato | Loza que se levanta, leve |
