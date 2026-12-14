<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo corregir una regla

## Qué es una regla para el script

Cada punto de lista de `reglas.md` (`- `, `* ` o `1. `) con sus renglones sangrados de continuación, dentro de un tema
(`## Tema`). Su nombre es `R<n>` si empieza con él; si no, su número de orden en el archivo de antes.

Recomendado: numerar con `R<n>` desde la primera versión. Así una regla se reconoce aunque cambie de lugar o se
reescriba entera.

```markdown
## Asunto
- **R1.** El asunto nombra algo concreto del cliente y va corto [F1 · 0:35].
  Porqué: un asunto genérico parece correo masivo y no se abre.
- **R2.** Nada de signos de exclamación en el asunto [F2 · 1:10].
```

Al agregar una, toma el siguiente número libre (aunque quede en otro tema). Un número borrado no se reusa.

## Tres tipos de corrección

| La falla | Qué se hace | Cómo queda |
|---|---|---|
| La regla dice algo que el video no dice así | Se reescribe con lo que dice el pasaje, con su etiqueta corregida | `R4` cambiada, nombrada en `--cambia` |
| Falta una regla que el video sí enseña | Se agrega en su tema con su etiqueta | Regla nueva con `R<n>` libre |
| La persona tiene un criterio propio | Se agrega o cambia con «regla tuya» | Sin etiqueta de video, con la marca |

Si es un error de cita (minuto o fuente equivocados), basta con la etiqueta; si es de criterio (la regla está bien
citada pero no sirve al puesto), se reescribe la regla y se anota en la bitácora que fue de criterio.

## Ejemplo de antes y después

La persona dice: «En el guion de ayer me puso tres preguntas al final; el creador dice una sola en el 12:40».

Antes:

```markdown
## Cierre
- **R5.** Cierra con preguntas que inviten a responder [F1 · 12:40].
```

Después (nombrada: `--cambia R5`):

```markdown
## Cierre
- **R5.** Cierra con una sola pregunta que se conteste con sí o no [F1 · 12:40].
  Porqué: dos o más preguntas en el mismo correo bajan las respuestas.
```

Y `comprobar-citas --solo` confirma que el pasaje del 12:40 existe.

## Desacuerdos

Si el video nuevo dice lo contrario que una regla ya citada, no se borra la vieja ni se promedian: la regla enseña
las dos posturas y la persona elige cuál sigue su agente.

```markdown
- **R9.** Largo del primer correo: los maestros no coinciden.
  Postura 1: menos de 100 palabras [F1 · 3:10]. Postura 2: lo que haga falta para dar contexto [F4 · 5:45].
  Tu agente usa: postura 1 (regla tuya, 2026-12-13).
```

## Lo que diferencia-reglas.mjs revisa

- **Falla** si una regla que nadie nombró cambió de texto, cambió o perdió su etiqueta, o desapareció.
- **Falla** si una regla nueva o cambiada no trae etiqueta `[F · momento]` ni «regla tuya».
- **Falla** si en `--cambia` nombras una regla que no existe.
- **Avisa** si una regla nueva quedó fuera de cualquier tema o bajo una sección parche al pie («Reglas aprendidas»,
  «Correcciones», «Notas extra», «Varios»).
- **Avisa** si una regla nombrada quedó igual.

Para emparejar reglas sin `R<n>`, primero busca el mismo texto exacto; luego, la que comparte la mitad o más de sus
palabras (con la mitad en común suele ser la misma idea reescrita). Lo que no empareja cuenta como borrada o nueva.

## De dónde sale

- Cada corrección con su minuto se vuelve una regla fija, en un lugar claro y agrupada por tema.
- Para actualizar, se nombra la regla exacta que cambia y se aclara que el resto se queda.
- Pegar una regla de una línea al final por cada error es un antipatrón: el archivo crece sin orden.
- Si dos maestros discrepan, se muestran las dos posturas y decide la persona.
