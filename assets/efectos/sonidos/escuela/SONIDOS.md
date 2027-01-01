# Sonidos de la escuela

Cada sonido se activa solo al poner aquí un archivo con ese nombre (`.mp3`, `.ogg` o `.wav`). No hay que tocar código:
el juego ya los pide en su momento (`client/src/escuela-sonidos.ts`). Si falta alguno, ese momento queda en silencio.
Usan el volumen "Juego" de la configuración. Los marcados con ∞ se repiten mientras dura la acción: mejor que empiecen y
terminen igual, para que no se note el corte.

| Archivo | Cuándo suena | Qué buscar |
|---|---|---|
| `pizarra-abrir` | Se abre la pizarra | Golpe suave en madera |
| `tiza-tomar` | Se elige otra tiza | Tiza que se levanta de la repisa, muy corto |
| `tiza-escribir` ∞ | Mientras se escribe | Tiza sobre pizarra, sin chillido |
| `borrador-tomar` | Se agarra el borrador | Toque de madera con fieltro |
| `borrador-pasar` ∞ | Mientras se frota el borrador | Fieltro frotando la pizarra |
| `pizarra-listo` | Botón "Terminar" | Aviso corto y positivo |
| `cuaderno-tomar` | Se toma un cuaderno de la mesa | Agarrar un cuaderno |
| `cuaderno-abrir` | "Escribir" o "Leer" | Cuaderno que se abre |
| `cuaderno-hoja` | Se pasa o se agrega una hoja | Pasar una hoja |
| `cuaderno-cerrar` | Se cierra el cuaderno | Cuaderno que se cierra |
| `cuaderno-firmar` | Se firma | Pluma firmando, o un sello |
| `libro-tomar` | Se saca un libro del estante | Libro que se desliza entre otros |
| `varita-tomar` | Se toma la varita | Varilla de madera, muy corto |
| `balon-tomar` | Se toma o se recoge un balón | Palma contra balón |
| `balon-bote` | El balón rebota en el piso | Un solo bote de básquet |
| `balon-lanzar` | Se lanza | "Fuush" corto |
| `balon-aro` | Pega en el aro y no entra | Golpe en aro metálico |
| `balon-red` | Entra | Red de básquet, "swish" |
| `balon-atrapar` | Un pase llega a un compañero | Balón atrapado con las dos manos |
| `balon-robar` | "¡ROBADA!" | Manotazo rápido, con chispa cómica |
| `cancha-punto` | Sube el marcador | Chicharra corta o público breve |
| `cancha-gana` | Un equipo llega a 10 | Silbato final y aplausos |
