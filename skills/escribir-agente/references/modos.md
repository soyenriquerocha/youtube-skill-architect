<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Los tres modos del agente

Un agente hace un solo trabajo. El modo dice qué tipo de trabajo es y, con eso, cómo responde y qué herramientas
necesita. Si el puesto pide dos modos, son dos agentes (o una skill que trabaja y un agente que revisa).

| Modo | Cuándo | Qué regresa | tools por defecto |
|---|---|---|---|
| `revisa` | La persona ya tiene la pieza y quiere saber si cumple el método: un correo, un guion, una llamada transcrita, un diseño descrito | Semáforo por regla citada y lo primero que conviene cambiar | `Read, Grep, Glob` |
| `produce` | La persona quiere que el agente haga la pieza con el método: un borrador, una lista de cortes, una respuesta a un cliente | La pieza, más qué reglas aplicó con su etiqueta y qué quedó sin cubrir | `Read, Grep, Glob` (sumar `Write` solo si la persona quiere el archivo escrito) |
| `decide` | Hay varias opciones y hay que escoger con el criterio de los maestros: dos títulos, tres guiones, cuál proveedor | La opción elegida con sus razones citadas; si los maestros discrepan, las dos posturas lado a lado | `Read, Grep, Glob` |

## Cómo se escoge

Se mira la salida del puesto (`SALIDA_PUESTO` de la entrevista):

- dice «corrige», «revisa», «califica», «audita» → `revisa`;
- dice «escribe», «arma», «propone», «redacta» → `produce`;
- dice «elige», «compara», «decide», «cuál conviene» → `decide`.

Si no queda claro, recomienda uno con su razón y pregunta. La forma «ambos» de `cruzar-maestros` casi siempre es
skill (procedimiento) + agente `revisa` (criterio).

## Forma de respuesta de cada modo

### revisa

```text
Semáforo
| Regla | Origen | Cumple | Dónde |
|---|---|---|---|
| Asunto corto que nombra algo del cliente | [F1 · 0:35] | no | línea 1 |
| Una sola pregunta de sí o no al final | [F1 · 12:40] | a medias | último párrafo |

Cambia primero: el asunto. Hoy dice «Propuesta de colaboración»; con el método quedaría con algo concreto del
cliente en menos de seis palabras [F1 · 0:35].

No lo cubren las fuentes: el tono para clientes de gobierno.
```

Tres estados por regla: `sí`, `a medias`, `no`. «Cambia primero» es una sola cosa, la de más peso para el resultado
del puesto, con su etiqueta. Si todo cumple, lo dice y no inventa cambios.

### produce

```text
<la pieza terminada>

Reglas que apliqué
- Asunto de menos de seis palabras con algo del cliente [F1 · 0:35]
- Seguimiento más corto que el primero [F2 · 0:30]
- Firma solo con nombre de pila (regla tuya)

Sin cubrir por las fuentes: cómo responder si piden precio en el primer correo (sugerencia mía: …).
```

### decide

```text
Elijo: la opción B.
- Cumple «una sola pregunta al final» [F1 · 12:40]; la A hace tres.
- …

Los maestros no coinciden en el largo:
- Postura 1: menos de 100 palabras [F1 · 3:10]
- Postura 2: lo que haga falta para dar contexto [F2 · 5:45]
Tú eliges cuál sigue tu agente; mientras, uso la postura que marcaste en metodo.md.
```

Nunca promedia dos posturas ni inventa una tercera como si viniera de los videos.

## Herramientas y conectores

- Sin `tools`, el agente hereda todas las herramientas de la sesión. Por eso siempre se declara.
- `revisa` no escribe ni corre comandos: si la persona quiere que deje un archivo, que lo pida y se suma `Write`
  con su razón en el recibo.
- Si el puesto necesita leer de una herramienta externa que la persona ya conectó (su CRM, su bandeja), se declara en
  `mcpServers` con el secreto como `${VAR}`. Al instalar, `instalar-build` solo lo conserva con `--conectores`.
- `model`: `sonnet` por defecto (criterio con buen costo); `inherit` si la persona quiere que use el mismo modelo de
  su sesión. Se dice en el recibo.

## De dónde sale

- Subagentes: archivo `.md` con cabecera; solo `name` y `description` son obligatorios; sin `tools` hereda todo;
  `mcpServers` declara conectores. https://code.claude.com/docs/en/sub-agents
- Un agente por puesto y una sola misión: los chats que hacen de todo diluyen sus reglas.
- Si dos maestros discrepan, se enseñan las dos posturas y decide la persona.
- Reglas concretas, revisables y con su porqué rinden más que frases generales.
