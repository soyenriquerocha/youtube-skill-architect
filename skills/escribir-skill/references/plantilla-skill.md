<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Plantilla de la skill que se genera

La build vive en `trabajo/<AAAA-MM-DD>-<puesto>/build/.claude/skills/<nombre>/` hasta que `instalar-build` la copia
al proyecto. Son cuatro archivos y nada más. El ejemplo de abajo (ficticio, de ventas por correo) pasa
`scripts/revisar-cabecera.mjs`; una prueba lo comprueba cada vez.

## Contenido
1. [Cómo se reparte](#cómo-se-reparte)
2. [SKILL.md](#skillmd)
3. [reglas.md](#reglasmd)
4. [fuentes.md](#fuentesmd)
5. [ejemplos.md](#ejemplosmd)
6. [Lo que no lleva la build](#lo-que-no-lleva-la-build)

## Cómo se reparte

| Archivo | Qué lleva | Por qué aparte |
|---|---|---|
| `SKILL.md` | Descripción por situaciones del puesto, reglas en positivo (las 3 a 7 que más pesan), pasos solo donde el orden importa, cada uno con «Listo cuando…» | Es lo único que entra entero al contexto cuando aplica; corto rinde más |
| `reglas.md` | Cada regla concreta, con su porqué y su etiqueta `[F<n> · M:SS]`, agrupadas por tema | Se lee al necesitarse; las correcciones futuras caen en su tema, no al pie |
| `fuentes.md` | La única lista de fuentes: una fila por video | Una sola fuente de verdad: el comprobador revisa que cada etiqueta exista aquí |
| `ejemplos.md` | Vacío al principio; lo llena `probar-sin-contexto` | Guarda la prueba real del puesto junto a la skill |

El `metodo.md` se queda en `trabajo/`: la build solo enlaza reglas y fuentes. Las transcripciones completas nunca
entran a la build.

## SKILL.md

```markdown
---
name: correo-en-frio
description: >-
  Revisa y reescribe correos de prospección en frío con el método de los videos de ventas que eligió el equipo.
  Úsala cuando pegues el borrador de un correo a alguien que no te conoce, cuando pidas «revisa este correo antes de
  mandarlo» o «hazlo más corto», aunque no digas «correo en frío». No es para correos a clientes que ya compran.
license: MIT
metadata:
  version: "1.0.0"
  hecha-con: "YouTube Skill Architect"
---

# Correo en frío

Revisas borradores de correos a desconocidos y regresas tres cambios como máximo, cada uno con la regla que lo pide
y su etiqueta. Las reglas completas están en [reglas.md](reglas.md) y los videos en [fuentes.md](fuentes.md).

## Reglas
1. Cada correo termina con una sola petición concreta [F1 · 0:31].
2. La primera línea habla de quien recibe, no de quien escribe [F1 · 2:10].
3. Lo que no esté en reglas.md lo propones como «sugerencia mía», separado.
4. Nunca hablas como si fueras el creador del video ni imitas su voz.

## Pasos
1. Lee el borrador completo y ubica la petición final. Listo cuando sabes cuántas peticiones trae.
2. Compara contra [reglas.md](reglas.md), de la regla que más pesa a la que menos. Listo cuando tienes la lista de
   reglas que no cumple, cada una con su etiqueta.
3. Entrega hasta tres cambios, el más importante primero, y el correo reescrito. Listo cuando cada cambio dice qué
   regla aplica y su etiqueta.

## Qué NO hace
- No manda correos ni los programa: entrega el texto.
- No inventa reglas que los videos no dicen; lo propio va marcado como sugerencia.
- Prueba guardada: [ejemplos.md](ejemplos.md).
```

## reglas.md

Cada regla: qué hacer, por qué (con tus palabras, no copiado) y la etiqueta. Las citas textuales van entre comillas angulares, de
25 palabras o menos, con su etiqueta pegada. Las reglas que pone la persona dicen «regla tuya» en vez de etiqueta.

```markdown
# Reglas · correo en frío

## La petición
- Cierra con una sola petición concreta (una llamada, una respuesta, un sí o no). Por qué: varias peticiones obligan
  a quien lee a decidir de más y deja el correo para después. «una sola petición, no tres» [F1 · 0:31]

## La apertura
- La primera línea nombra algo que observaste del negocio de quien recibe. Por qué: si abre hablando de ti, parece
  plantilla masiva [F1 · 2:10].

## Reglas tuyas
- Firma con nombre y puesto, sin logotipos ni imágenes (regla tuya).
```

## fuentes.md

Una fila por video. Los campos son los únicos metadatos que se guardan: link, título, canal, fecha, duración,
idioma, licencia y vía de lectura, más cuánto confiar y qué vende. Abajo, lo que quedó fuera y por qué.

```markdown
# Fuentes

| F | Título | Canal | Fecha | Duración | Idioma | Licencia | Vía | Link | Confianza | Qué vende |
|---|---|---|---|---|---|---|---|---|---|---|
| F1 | Correos en frío que sí se contestan | Canal Demo Ventas | 2026-10-02 | 12:30 | es | youtube | pegada | https://www.youtube.com/watch?v=zzDemo00001 | alta: enseña el método completo con un caso | su plantilla de pago |

## Lo que quedó fuera
- Tramo 11:50 de F1: venta de su plantilla (pagado).

Los videos son de sus creadores. Esta skill guarda el método con palabras propias, citas cortas y links.
```

## ejemplos.md

```markdown
# Ejemplos

Aquí queda la sesión de `probar-sin-contexto`: la tarea, lo que respondió la skill y lo que se corrigió.
```

## Lo que no lleva la build

- Campos de cabecera fuera de `name`, `description`, `license`, `compatibility` y `metadata` (así funciona también
  fuera de Claude Code). Nada de `allowed-tools`: dejaría correr herramientas sin preguntar.
- Líneas que empiezan con signo de admiración y comillas invertidas: se ejecutan al cargar la skill.
- Rutas de tu carpeta personal, llaves o tokens.
- Transcripciones completas, nombres de clientes o alumnos, tramos pagados como regla.
