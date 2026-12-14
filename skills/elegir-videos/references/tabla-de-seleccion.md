<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# La tabla de selección

Lo que sale de `listar-canal.mjs`, cómo leerlo con la persona y cómo queda `seleccion.md`.

## Contenido
1. [Columnas](#columnas)
2. [Marcas](#marcas)
3. [Cómo ayudar a decidir sin decidir](#cómo-ayudar-a-decidir-sin-decidir)
4. [Formato de seleccion.md](#formato-de-seleccionmd)
5. [Cuánto cuesta listar](#cuánto-cuesta-listar)
6. [Cuánto cupo de Gemini se come](#cuánto-cupo-de-gemini-se-come)

## Columnas

| Columna | De dónde sale | Para qué sirve |
|---|---|---|
| `F` | Orden de la lista (F1, F2…) | Es el número de fuente que usarán las etiquetas `[F3 · 12:40]` |
| Título, canal, fecha | `videos.list` → `snippet` | Reconocer el video; lo más nuevo suele estar más vigente |
| Duración | `contentDetails.duration` (ISO 8601, convertida a M:SS o H:MM:SS) | Estimar cupo y tramos |
| Licencia | `status.license`: `youtube` (estándar) o `creativeCommon` | Solo importa si la build se va a publicar o vender |
| Reclamado | `contentDetails.licensedContent` | Un socio de contenido reclamó el video: más cuidado al compartir |
| Subtítulos | `contentDetails.caption` | Sin subtítulos no hay «Mostrar transcripción»: solo se lee con Gemini |
| ¿Apto? | Calculado | `no` si es directo en curso o próximo, privado, o sin duración todavía |

Sin `YOUTUBE_API_KEY` la tabla solo trae los links: lo demás queda `[FALTA]`.

## Marcas

| Marca | Qué significa | Qué hacer |
|---|---|---|
| `posible corto` | Dura menos de 3 minutos | No hay campo oficial de Shorts. Rara vez cabe un método completo; entra si el puesto trata de eso |
| `directo grabado` | Fue una transmisión en vivo ya terminada | Suele ser largo y con tramos muertos: mejor después de los videos editados |
| `Gemini no lo lee por link` | No listado o privado | Si es de la persona, puede subirlo como video propio; si es ajeno, queda fuera |
| `no apto todavía` | Sin duración (estreno o directo sin terminar) | Volver a listar otro día |

## Cómo ayudar a decidir sin decidir

Haz estas preguntas, una vez, y deja que conteste:

1. ¿Cuáles **enseñan** el método paso a paso y cuáles solo **muestran** un resultado? Los que muestran sirven de
   ejemplo, no de regla.
2. ¿Hay dos videos del mismo tema? El más nuevo suele reemplazar al viejo; pregunta cuál manda.
3. Si va a publicar o vender lo que salga: ¿prefiere solo videos `creativeCommon`?
4. ¿Hay un tema del puesto que ningún video cubre? Dilo antes de leer, no después.

Recomendación por defecto si pregunta «¿tú cuáles?»: empezar con 2 o 3 que enseñan, sumar el resto cuando la primera
versión convenza. Es una recomendación; la marca la pone ella.

## Formato de seleccion.md

```markdown
# Selección · <puesto>
Fecha: <AAAA-MM-DD> · Fuente: <canal, playlist o links> · Lista válida hasta: <vence>
Puesto: <le paso X y me regresa Y>

## Entraron (<n>)
| F | Título | Duración | Enseña o muestra | Por qué |
|---|---|---|---|---|

## Quedaron fuera (<n>)
| F | Título | Por qué |
|---|---|---|

## Lo que el puesto necesita y ningún video cubre
- <tema> o «nada detectado»

## Cupo
<horas, tokens, días de cupo gratis; costo solo si son videos propios>
Decisión: <piloto de 2 | lote completo con «sí» del AAAA-MM-DD>
```

## Cuánto cuesta listar

YouTube Data API da 10,000 unidades al día por proyecto de Google Cloud. Cada página de 50 videos cuesta 1 unidad y
cada grupo de 50 detalles, otra. Un canal de 500 videos sale en unas 22 unidades. El script avisa desde 8,000 en el
día (pásale `--usadas-hoy` si ya gastaste). Crear otra llave en el mismo proyecto no da más cupo.

## Cuánto cupo de Gemini se come

`estimar-cupo.mjs` multiplica los segundos por 100 tokens (resolución baja) y compara las horas contra las 8 horas
de YouTube que el nivel gratis lee al día. Leer por link no se cobra mientras siga en vista previa; los videos propios
sí gastan tokens, con el precio de `scripts/precios.json`. Si pasa de 20 videos o de 8 horas, sale 1: muestra la cifra,
propone el piloto de 2 y espera el «sí».
