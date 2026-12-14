<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Formato del corpus (un JSON por video)

Lo escriben `leer-video.mjs` y `subir-video.mjs` (en `lecturas/`) y `parsear-transcripcion.mjs` (en `bloques/`), los
tres con la misma forma. Lo leen `validar-ficha.mjs`, `buscar-frase.mjs` y el comprobador de citas. Si cambias un
campo aquí, cambia los seis scripts.

## Contenido
1. [Dónde vive](#dónde-vive)
2. [Campos](#campos)
3. [Ejemplo](#ejemplo)
4. [Cómo se compara el texto](#cómo-se-compara-el-texto)
5. [Qué nunca sale de trabajo/](#qué-nunca-sale-de-trabajo)

## Dónde vive

```text
trabajo/<AAAA-MM-DD>-<puesto>/
  seleccion.json        la tabla de elegir-videos (con "entra": true/false)
  lecturas/F<n>.json    leído por Gemini (link público o video propio)
  bloques/F<n>.json     transcripción pegada, convertida en bloques
  avance.json           qué tramos se leyeron y, si se detuvo, por qué y hasta cuándo
```

Un número de fuente (`F<n>`) es el mismo en `seleccion.json`, en el corpus, en las fichas y en `fuentes.md`.

## Campos

| Campo | Tipo | Qué es |
|---|---|---|
| `fuente` | `"F3"` | Número de fuente |
| `via` | `gemini` · `pegada` · `propio` | Cómo se leyó |
| `video_id` | texto o `null` | ID de 11 caracteres; `null` en videos propios |
| `url` | texto o `null` | Link del video; `null` en videos propios |
| `archivo_local` | texto | Solo en videos propios: nombre y tamaño del archivo (para reanudar sin confundir) |
| `titulo`, `canal`, `idioma`, `licencia` | texto o `null` | Metadatos mínimos para atribuir |
| `duracion_s` | entero o `null` | Duración en segundos |
| `modelo` | texto | Solo vía Gemini: el modelo que leyó |
| `generado` | `AAAA-MM-DD` | Fecha local de la lectura |
| `tramos_leidos` | `[[inicio, fin], …]` | Segundos recorridos, ya unidos |
| `cobertura` | 0 a 1 | Fracción del video leída (vía Gemini) |
| `lineas_con_marca` | 0 a 1 | Solo vía pegada: fracción de líneas que traían marca |
| `avisos` | lista de textos | Lo raro que encontró el script |
| `ideas` | lista | Solo vía Gemini: `{segundo, marca, tipo, idea, cita, pantalla}` y `cita_larga: true` si pasó de 25 palabras |
| `bloques` | lista | `{inicio, fin, texto}`: lo dicho, por tramos de unos 30 segundos. Es lo que se usa para buscar y comprobar citas |

`tipo` de una idea: `paso`, `cifra`, `advertencia`, `ejemplo`, `pantalla`, `pagado` u `otro`.

## Ejemplo

```json
{
  "fuente": "F1",
  "via": "gemini",
  "video_id": "zzDemo00001",
  "url": "https://www.youtube.com/watch?v=zzDemo00001",
  "titulo": "Correos en frío que sí se contestan",
  "canal": "Canal Demo Ventas",
  "idioma": "es",
  "licencia": "youtube",
  "duracion_s": 750,
  "modelo": "gemini-3.5-flash-lite",
  "generado": "2026-12-13",
  "tramos_leidos": [[0, 750]],
  "cobertura": 1,
  "avisos": [],
  "ideas": [
    { "segundo": 31, "marca": "0:31", "tipo": "paso", "idea": "Pedir una sola cosa al final", "cita": "una sola petición, no tres", "pantalla": "" }
  ],
  "bloques": [
    { "inicio": 0, "fin": 31, "texto": "hola, hoy vamos a ver cómo escribir un correo en frío" },
    { "inicio": 31, "fin": 80, "texto": "una sola petición, no tres" }
  ]
}
```

## Cómo se compara el texto

Siempre igual en los seis scripts: minúsculas, sin acentos (se quitan las marcas diacríticas, así «ñ» queda «n»),
todo lo que no es letra o número se vuelve espacio y los espacios se juntan. Así una cita se encuentra aunque los
subtítulos automáticos hayan cambiado un acento o una coma. Las marcas de tiempo se aceptan como `M:SS`, `MM:SS`,
`H:MM:SS` y minutos mayores a 59 (`75:30`), y todo se convierte a segundos antes de comparar.

## Qué nunca sale de trabajo/

`lecturas/`, `bloques/` y `fichas/` traen el texto completo de videos ajenos: se quedan en la carpeta de trabajo y la
plantilla los deja fuera de git. La build solo lleva citas cortas con su etiqueta y los links en `fuentes.md`. Los
datos de la API (títulos, listas) se piden de nuevo pasados 28 días.
