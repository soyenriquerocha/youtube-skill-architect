<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Qué revisa comprobar-citas.mjs

## Contenido
1. [La etiqueta](#la-etiqueta)
2. [fuentes.md](#fuentesmd)
3. [Qué lee como corpus](#qué-lee-como-corpus)
4. [Las revisiones](#las-revisiones)
5. [Los umbrales y su porqué](#los-umbrales-y-su-porqué)
6. [Cómo leer el resultado](#cómo-leer-el-resultado)
7. [De dónde sale](#de-dónde-sale)

## La etiqueta

`[F3 · 12:40]`: la fuente 3 de `fuentes.md`, en el minuto 12:40. Un solo momento, sin rangos. Pasada la hora,
`[F3 · 1:02:03]`. Separador: el punto medio `·` con espacios.

Una **cita** es texto entre comillas («así», “así” o "así") seguido de su etiqueta:

```markdown
1. El asunto nombra algo del cliente: «el asunto tenga menos de seis palabras» [F1 · 0:35].
```

Se puede cortar con puntos suspensivos (…) si cada trozo tiene 4 palabras o más y van en el orden en que se dijeron:
`«lo primero es que el asunto … nombre algo concreto del cliente» [F1 · 0:40]`.

Una regla sin comillas y con etiqueta (paráfrasis) no se busca palabra por palabra, pero su etiqueta sí se revisa.

## fuentes.md

La única lista de fuentes de la build. Puede ser tabla (recomendada) o lista:

```markdown
| F | Video | Título | Canal | Fecha | Duración | Idioma | Licencia | Vía | Confianza |
|---|---|---|---|---|---|---|---|---|---|
| F1 | https://www.youtube.com/watch?v=… | Correos que se contestan | Canal Fulano | 2026-10-04 | 20:00 | es | youtube | gemini | alta |
| F2 | archivo propio: clase-03.mp4 | Mi clase 3 | Mío | 2026-11-20 | 15:00 | es | propia | subido | alta |
```

```markdown
- **F1** · [Correos que se contestan](https://youtu.be/…) · canal: Canal Fulano · duración: 20:00 · idioma: es
```

El script toma de cada fila: `F<n>`, el ID del video (de cualquier link de YouTube), título, canal, duración e
idioma. Sin duración no puede saber si un momento existe y lo avisa. Si una `F<n>` aparece dos veces con videos
distintos, falla.

## Qué lee como corpus

La carpeta que pasas en `--corpus` (por lo común `trabajo/<AAAA-MM-DD>-<puesto>/`), recorrida completa menos
`build/`, `.git/` y `.respaldo/`:

- **.json** de `leer-videos` o `pegar-transcripcion`: cualquier lista de objetos con un tiempo (`inicio`,
  `segundo`, `s`, `start`, `t`, `tiempo`, `marca`, `momento`, `offset`; en segundos o «M:SS») y un texto
  (`texto`, `text`, `cita`, `frase`, `contenido`). Arriba puede traer `fuente` («F3»), `url` o `video_id`,
  `idioma` y `duracion_s`.
- **.vtt** y **.srt**: subtítulos que la persona exportó de su propio YouTube Studio.
- **.txt** con marcas: la transcripción pegada de «Mostrar transcripción», con la marca en su propia línea o al
  inicio de la línea.

Cada archivo se une a su fuente por `fuente`, por el ID del video, por `F<n>` en el nombre del archivo o por un
nombre de archivo que sea el ID de 11 caracteres. Archivos rotos o sin tiempos se ignoran.

Todo se compara sin acentos, sin mayúsculas y sin puntuación: los subtítulos automáticos en español se equivocan
distinto según el dialecto y la exactitud letra por letra daría fallas falsas.

## Las revisiones

| Revisión | Falla o aviso | Qué hacer |
|---|---|---|
| La cita está en su ventana | Falla, y dice cuál de tres casos es: misma fuente en otro momento (con el momento), otra fuente (con la etiqueta correcta) o ninguna | Corregir la etiqueta, cambiar `F<n>` o borrar la cita |
| Largo de la cita | Falla arriba de 25 palabras | Recortar con puntos suspensivos (…) o parafrasear |
| Trozos cortados con … | Falla si un trozo tiene menos de 4 palabras | Juntar trozos o citar menos |
| Idioma | Falla si la cita parece en otro idioma que su fuente (español, inglés o portugués) | Parafrasear o citar en el idioma original |
| Copia sin comillas | Falla con 14 o más palabras seguidas iguales a una transcripción | Redactar con palabras propias |
| Paráfrasis pegada | Aviso si más del 10 % de un archivo de 80 palabras o más son tramos de 6 palabras iguales a las fuentes (no aplica a `fuentes.md`) | Redactar más suelto |
| Comillas sin etiqueta | Aviso si un texto entre comillas de 6 palabras o más coincide con una fuente | Ponerle su etiqueta |
| Etiqueta huérfana | Falla si `F<n>` no está en `fuentes.md` | Agregar la fuente o corregir el número |
| Etiqueta mal formada | Falla con rangos, dos momentos u otro separador | Un solo momento: `[F3 · 12:40]` |
| Fuera del video | Falla si el momento pasa de la duración (con 2 s de margen) | Corregir el momento |
| Sin etiquetas | Falla si la build no tiene ninguna | Nada se puede comprobar sin ellas |
| Fuente sin usar | Aviso | Usarla o quitarla de `fuentes.md` |
| Fuente sin transcripción | Falla si una cita apunta a una fuente que no está en el corpus | Leerla con `leer-videos` o pegarla |
| Restos | Falla con huecos de plantilla en mayúsculas entre comillas angulares o `[[…]]` (fuera de bloques de código) | Llenarlos |
| Pendientes | Aviso por cada `[FALTA: …]` | Resolver o dejarlo dicho en el recibo |
| Rutas personales | Falla con `/Users/…`, `/home/…` o `C:\Users\…` | Rutas relativas al proyecto |
| Llaves | Falla con una llave de Google (`AIza…`) en cualquier archivo | Borrarla y revocarla en la consola |

## Los umbrales y su porqué

| Constante | Valor | Por qué |
|---|---|---|
| `VENTANA_MIN_S` | 20 s a cada lado | Cubre un bloque de 30 s de la transcripción pegada más el redondeo al segundo de Gemini |
| `VENTANA_PROP` | 2 % de la duración | El desvío de minuto aparece en videos largos: un video de 60 min queda en 72 s |
| `VENTANA_MAX_S` | 120 s | Para que una cita no «case» en cualquier parte de un video de horas |
| `CITA_MAX_PALABRAS` | 25 | Aproximadamente una o dos frases: una idea, no un pasaje |
| `TROZO_MIN_PALABRAS` | 4 | Con menos, casi cualquier par de palabras aparece en algún lado |
| `COPIA_MAX_SEGUIDAS` | 14 | Más que una frase hecha del oficio o un nombre de producto largo, menos que una idea completa redactada igual |
| `TRAMO_PARECIDO` | 6 | Con menos salen coincidencias por gramática común; con más se escapa la paráfrasis pegada |
| `PROPORCION_AVISO` | 10 % | Archivo que ya se parece demasiado a las fuentes aunque ningún tramo llegue al tope |
| `PALABRAS_MIN_PROPORCION` | 80 | En un archivo de tres renglones, un solo tramo ya pasa del 10 % |
| `TOLERANCIA_DURACION_S` | 2 s | La duración de YouTube puede diferir cerca de 1 s de la reproducción real |

La ventana, el tope de cita y el de copia son puntos de partida: no hay medición pública del error de minuto de
Gemini en español ni una cifra legal de cita. La ventana se ajusta con `--ventana <segundos>`; si la ajustas, anótalo
en `memoria/aprendizajes.md` con la razón.

## Cómo leer el resultado

```text
NO PASA

Fallas:
  .claude/skills/correo-en-frio/reglas.md:4  «el asunto tenga menos de seis palabras» [F1 · 10:00]: está en la misma fuente, pero cerca de 0:30, no en 10:00 (±24 s). Corrige la etiqueta.

Archivos revisados: 4 · fuentes: 2 · canales: 2 · horas de video: 0.5
Etiquetas: 3 · citas: 2 · encontradas cerca de su momento: 1 (50 %)
Tramo copiado más largo: 6 palabras (.claude/skills/correo-en-frio/reglas.md:4) · mayor proporción parecida: 4 %

Límite: este script confirma que cada cita existe y que su momento es real; no confirma que ese momento respalde la
regla de al lado. Eso lo revisa el verificador-de-fidelidad o una persona.
```

`--json` da lo mismo en un objeto (`veredicto`, `citas`, `copia`, `fallas`, `avisos`, `limite`) que usan
`instalar-build` y el recibo. Salida 0 = PASA, 1 = NO PASA, 2 = error de uso.

## De dónde sale

- Las marcas de Gemini tienen precisión de un segundo y pueden desviarse en videos largos; por eso se busca en una
  ventana y no en un segundo fijo. Precisión de un segundo:
  https://discuss.ai.google.dev/t/improve-timestamp-accuracy-on-video-understanding/95356 · pérdida de precisión en
  videos largos: https://huggingface.co/blog/timescope-video-lmm-benchmark
- La salida con esquema de Gemini garantiza la forma, no los valores: el minuto se comprueba aparte.
  https://aistudio.google.com/docs/structured-output
- Dar crédito no vuelve legal una copia; por eso hay tope de cita y de copia.
  https://support.google.com/youtube/answer/9783148
- La ley mexicana permite citar fragmentos con su fuente, nunca una reproducción sustancial, sin dar cifra (artículo
  148 de la Ley Federal del Derecho de Autor). https://www.diputados.gob.mx/LeyesBiblio/ref/lfda.htm
- Verificar una sola vez al final con criterios claros cuesta menos que revisar a cada paso.
