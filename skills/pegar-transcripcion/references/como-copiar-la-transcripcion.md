<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo copiar la transcripción de un video

Dos caminos sin llave: el panel «Mostrar transcripción» (cualquier video público con subtítulos) y la exportación de
subtítulos de YouTube Studio (solo tus propios videos).

## Del panel «Mostrar transcripción»

1. Abre el video en una computadora (es donde está probado este paso).
2. Despliega la descripción del video (clic en «más» debajo del título).
3. Baja hasta el botón **«Mostrar transcripción»** y dale clic. Se abre un panel con el texto.
4. Revisa que se vean las **marcas de tiempo** junto a cada línea (0:00, 0:12…). Si el panel tiene una opción para
   mostrarlas u ocultarlas, déjalas visibles.
5. Haz clic al inicio del panel, baja hasta el final con Mayúsculas presionado (o arrastra) y copia.
6. Pega todo en el chat tal cual, sin limpiar nada.

Si el botón no aparece, el video no tiene subtítulos: se lee con Gemini por link o se elige otro video. Ayuda oficial:
https://support.google.com/youtube/answer/15930243

### Si las marcas no se copian

Pasa seguido: el panel muestra las marcas pero no siempre las deja en el texto copiado. Prueba en este orden:

1. Copia de nuevo desde el borde izquierdo del panel, empezando justo antes de la primera marca.
2. Prueba con otro navegador.
3. Si sigue sin marcas, el script no pasa (sin minuto no hay cita). Usa Gemini con el link o elige otro video.

## De YouTube Studio (tus videos)

1. Entra a YouTube Studio en la web.
2. **Subtítulos** → elige el video → **Editar** → **Opciones** → **Descargar subtítulos**.
3. Los formatos dependen de lo que ofrezca Studio. Si te deja elegir `.vtt` o `.srt`, usa uno de esos: son los que
   el script entiende. Comparte el archivo.

Ayuda oficial: https://support.google.com/youtube/answer/2734705

## Qué entiende el script

| Forma | Ejemplo |
|---|---|
| Marca en su propia línea y el texto abajo | `0:12` / `lo primero es decidir qué pides` |
| Marca al inicio de la línea | `0:12 lo primero es decidir qué pides` |
| Minutos y segundos, o horas | `12:40`, `1:02:03` |
| Minutos mayores a 59 | `75:30` (se lee como 1:15:30) |
| WEBVTT y SRT | `00:00:12.000 --> 00:00:15.000` |

Los títulos de capítulo (líneas cortas sin marca entre dos tramos) se ignoran. El texto se junta en bloques de unos 30
segundos: es la unidad que después se cita.

## Ejemplo de lo que se pega

Ficticio. Así se ve un pegado típico del panel y pasa el script:

```text
Introducción
0:00
hola, hoy vamos a ver cómo escribir un correo en frío
0:12
lo primero es decidir qué le vas a pedir al final
0:31
una sola petición, no tres
```

## Avisos que puede dar

| Aviso | Qué suele ser |
|---|---|
| Hueco de más de 45 s | Se copió solo una parte del panel, o hay un tramo de música |
| Última marca lejos del final | La copia se cortó antes de terminar el video |
| Marcas hacia atrás | Se mezclaron dos copias o dos videos |
| Marcas después del final | El texto es de otro video, o la duración está mal |
