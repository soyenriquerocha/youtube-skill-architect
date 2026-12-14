<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Videos propios: subirlos a Gemini con cuidado

Para clases, cursos o grabaciones que la persona tiene en su disco. No es para videos ajenos: esos se leen por link o
con la transcripción pegada.

## Antes de subir (decirlo siempre)

1. **Sale de tu computadora.** El archivo va a los servidores de Google.
2. **Queda hasta 48 horas.** `subir-video.mjs` lo borra al terminar, aunque el análisis falle. Si no pudo borrarlo,
   lo dice y se borra solo a las 48 h.
3. **Nivel gratis = Google puede usarlo.** En los servicios sin pago, Google usa lo que mandas para mejorar sus
   productos y personas de su equipo pueden leerlo. Con datos de clientes, alumnos o empleados: llave de paga o no se
   sube.
4. **No se puede volver a bajar.** Lo subido solo sirve para analizarlo.
5. **Tope: 2 GB por archivo.** Dos páginas oficiales difieren; el script valida el tope que comparten. Si pesa más,
   exporta una versión más ligera o recorta.

Si el video tiene a otras personas (alumnos, clientes), la ficha deja fuera sus nombres y casos. El aviso de privacidad
ante esas personas le toca a quien usa la build, no al plugin.

## Cómo se corre

1. Simula: `subir-video.mjs --archivo clase-03.mp4 --duracion 48:10 --salida trabajo/<…>/lecturas --fuente F5 --simular`.
   Muestra tamaño, tipo, modelo y los avisos de arriba.
2. Con el «sí» de la persona: el mismo comando con `--si` en lugar de `--simular`. La guardia del plugin vuelve a
   preguntar antes de dejarlo correr; en modos sin preguntas, lo niega.
3. El script sube por el protocolo reanudable, espera a que Google marque el archivo como activo (hasta 10 minutos),
   lo lee por tramos igual que un link y lo borra.

La duración se pide a mano (la ves en tu reproductor): sirve para partir en tramos y medir la cobertura.

## Audio propio con marcas finas

`--audio` manda un archivo de audio (mp3, wav, m4a…) al modelo de transcripción de Gemini con español LATAM
(`es-419`). Úsalo cuando quieras comprobar citas de tus propias clases palabra por palabra. Si la API de transcripción
pide otro formato de pedido, el script muestra su error y no inventa nada: revisa la página oficial
https://aistudio.google.com/docs/transcribe y cambia el modelo con `--modelo`.

## Si algo falla

| Mensaje | Qué hacer |
|---|---|
| «pesa … GB y el tope es 2 GB» | Exporta más ligero o parte el video |
| «no reconozco la extensión» | Convierte a mp4, mov, webm, mp3, wav o m4a con tu editor |
| «estado FAILED» | Google no pudo abrir el archivo: revisa que reproduzca bien |
| «no quedó activo en 10 minutos» | Vuelve a intentar más tarde; el archivo ya se borró |
| «No pude borrar …» | Se borra solo a las 48 h; si te urge, bórralo desde AI Studio |
