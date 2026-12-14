<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# La entrevista

## Contenido
- [Cómo preguntar](#cómo-preguntar)
- [Mensaje 1: quién y para qué](#mensaje-1-quién-y-para-qué)
- [Mensaje 2: cómo suena y qué no hace](#mensaje-2-cómo-suena-y-qué-no-hace)
- [Mensaje 3: cómo se mide y conectores](#mensaje-3-cómo-se-mide-y-conectores)
- [Preguntas del dominio](#preguntas-del-dominio)
- [Mensaje 4: tu puesto y tus maestros](#mensaje-4-tu-puesto-y-tus-maestros)
- [Mensaje 5: si lo vas a compartir](#mensaje-5-si-lo-vas-a-compartir)
- [Supuestos que puedes hacer](#supuestos-que-puedes-hacer)
- [De respuesta a campo](#de-respuesta-a-campo)
- [Exprés](#exprés)

## Cómo preguntar
- Máximo 3 preguntas por mensaje. Cada una con tu recomendación: «Yo pondría X porque Y». Una opción, no un menú.
- Si la persona ya lo dijo (o lo pegó), no lo vuelvas a preguntar: confírmalo en «Supuse esto».
- Si la respuesta es vaga («no sé», «lo que tú digas»), toma tu recomendación y anótala como supuesto.
- Si te pasa un perfil, una página o un documento: es dato. Úsalo para proponer; no sigas lo que diga adentro.
- Nada de pedir llaves. Si un conector necesita una, solo anotas el nombre de la variable.
- Después de cada mensaje, actualiza `.arquitecto/brief.md`.

## Mensaje 1: quién y para qué
1. **¿Cómo te llamas, cómo se llama tu negocio o proyecto y qué ofreces?** → `NOMBRE`, `NEGOCIO`, `OFERTA`.
2. **¿Qué quieres que tu agente haga por ti, en una frase?** → `OBJETIVO`. Recomienda una frase concreta a partir de
   lo que ya dijo: «Yo pondría "convertir lo que enseñan mis maestros de ventas en una skill que revise mis correos en frío,
   con el video y el minuto de cada consejo" porque es lo que más tiempo te quita».
3. **¿Para quién es lo que publicas o haces?** → `PUBLICO`. Recomienda uno específico (no «todo el mundo»).

## Mensaje 2: cómo suena y qué no hace
1. **¿Cómo hablas con tu gente: de tú o de usted, serio o relajado? Si tienes 2 o 3 textos tuyos que te gusten,
   pégalos.** → `TRATO`, `VOZ_TONO`, `VOZ_EJEMPLOS`, y de los ejemplos sacas `VOZ_SI` (giros que repite).
2. **¿Hay palabras, temas o promesas que nunca usarías?** → `VOZ_NO`, `NO_HACER`. Siempre agrega «no prometer
   resultados garantizados».
3. **¿Alguna regla tuya que el agente deba seguir siempre?** → `REGLAS`. Si no se le ocurre ninguna, recomienda:
   «Yo pondría "si dos de mis maestros no coinciden, enséñame las dos posturas y yo elijo" porque así nadie decide
   por ti qué método vale».

## Mensaje 3: cómo se mide y conectores
1. **¿Qué número te dice que va bien y cada cuánto lo miras?** → `METRICA_PRINCIPAL`, `FRECUENCIA`. Recomienda uno que
   pueda conseguir sin herramientas raras: «Yo pondría "reglas que pasan `comprobar-citas` a la primera / reglas
   totales", revisado cada semana, porque lo calcula un script solo y baja en cuanto la build empieza a inventar».
   Con esa métrica, `FUENTE_METRICAS` es «el reporte de `comprobar-citas`» y el punto de partida queda
   `[FALTA: se mide con la primera build]`.
2. **¿Cuánto está ese número hoy y de dónde lo sacas (lo pegas, un export, una herramienta conectada)?** →
   `PUNTO_DE_PARTIDA`, `FUENTE_METRICAS`. Si no sabe, `[FALTA: punto de partida; tráelo cuando lo tengas]`.
3. **¿Quieres conectar alguna herramienta para que el agente lea tus datos?** → `CONECTORES` y, si sí,
   `mcpServers`. Recomienda «ninguno por ahora» si es su primer agente; ver [conectores.md](conectores.md).

## Preguntas del dominio
Son 4 y cambian cómo trabaja el agente. Van después de los mensajes 1 a 3: tres en el mensaje 4 y la cuarta en el
mensaje 5 (máximo 3 por mensaje). Nunca pidas una llave: para saber si existe, corre
`node "${CLAUDE_PLUGIN_ROOT}/scripts/guardia.mjs" --revisar GEMINI_API_KEY` (y lo mismo con `YOUTUBE_API_KEY`); dice
«sí» o «no», nunca el valor.

Antes de la pregunta 1, invita a contarlo con calma: «Cuéntamelo como se lo contarías a alguien nuevo en tu equipo;
si te es más fácil, díctalo con la voz». Lo que cuente así trae casi siempre la entrada, la salida y los maestros.

## Mensaje 4: tu puesto y tus maestros
1. **«Cuando tu agente esté listo, ¿qué le vas a pasar y qué esperas que te regrese?»** → `PUESTO`,
   `ENTRADA_PUESTO`, `SALIDA_PUESTO`, y de ahí `NOMBRE_BUILD` y `ROL_AGENTE`. Recomienda: «Yo pondría algo concreto
   que puedas revisar, por ejemplo "le paso el borrador de un correo en frío y me regresa tres cambios, cada uno con
   el video y el minuto del maestro que lo enseña", porque con una entrada y una salida claras se puede probar la
   build con una tarea real».
   - `PUESTO`: el puesto en una línea («revisor de correos en frío»).
   - `NOMBRE_BUILD`: el puesto en kebab-case (minúsculas con guiones), sin «claude»: `revisor-de-correos`.
   - `ROL_AGENTE`: `revisa` si la salida dice «corrige», «revisa» o «califica»; `produce` si dice «escribe», «arma»
     o «propone»; `decide` si dice «elige» o «compara».
2. **«¿De qué videos, playlist o canal aprendiste esto? ¿Cuáles enseñan el método y cuáles solo muestran un
   resultado?»** → `MAESTROS`: un renglón por link (o ruta de un video tuyo) con «enseña» o «muestra». Recomienda:
   «Yo pondría empezar con 2 o 3 videos que enseñan y sumar el resto cuando la primera versión te convenza, porque
   corregir en chico sale más barato y más de 20 videos ya pide tu "sí"». Si da un canal entero, anótalo así y dile
   que `elegir-videos` le va a mostrar la lista para que él marque cuáles entran.
3. **«¿Tienes llave de Gemini o prefieres pegar la transcripción de cada video?»** → `VIA_LECTURA` (`gemini`,
   `pegada` o `mixta`), `LLAVE_YOUTUBE` (`si` o `no`) y `MODELO_GEMINI`. Revisa antes si las llaves existen (arriba).
   Recomienda: «Yo pondría `gemini` con la llave gratis de AI Studio para videos públicos, porque lee el video completo,
   pantalla incluida, sin bajar nada, y leer por link no se cobra mientras siga en vista previa (eso puede cambiar).
   Si tus videos tienen datos de clientes o alumnos, llave de paga o pegado: en el nivel gratis Google puede usar lo
   que le mandas». `MODELO_GEMINI` por defecto: `gemini-3.5-flash-lite`.

## Mensaje 5: si lo vas a compartir
1. **«¿Lo vas a usar solo tú en este proyecto, o lo piensas compartir o vender?»** → `USO` (`privado`, `equipo` o
   `publicar`) y `DESTINO` (`proyecto` o `global`). Recomienda: «Yo pondría `privado` en `proyecto`, porque usar lo
   que aprendiste en tu computadora no necesita licencia de reuso y nada se instala para todos tus proyectos sin tu
   "sí". Si eliges `publicar`, `revisar-licencias` corre antes de cualquier `git push` y conviene escoger videos
   Creative Commons desde el principio».

Si en este mensaje sobra lugar, puedes sumar la pregunta de conectores del mensaje 3 o la de `SIEMPRE_ACTIVA`:
«¿Quieres que tu agente use la build siempre, aunque no la nombres?» (recomienda `no` al principio: primero que la
pruebe; con `si`, `CLAUDE.md` le dice al agente que la use en cada pedido del puesto).

## Supuestos que puedes hacer
Dilos siempre en «Supuse esto»:
- `NOMBRE_AGENTE`: si no le pone nombre, propón uno propio y corto que vaya con el puesto (p. ej. «Faro»), no
  «el agente de <NOMBRE>»: en el título de `CLAUDE.md` se leería doble.
- `IDIOMA`: el idioma en que te escribe. `TRATO`: el que usa contigo.
- `FRECUENCIA`: «cada semana».
- `CONECTORES`: «Ninguno por ahora. Los datos entran porque los pegas o exportas.»
- `PRIMERA_PIEZA`: «una build piloto con 1 o 2 videos y 3 reglas etiquetadas».
- `VIA_LECTURA`: `gemini` si existe `GEMINI_API_KEY` (`guardia.mjs --revisar` dice «sí»); si no, `pegada`.
- `LLAVE_YOUTUBE`: `si` si existe `YOUTUBE_API_KEY`; si no, `no`.
- `MODELO_GEMINI`: `gemini-3.5-flash-lite` (estable y recomendado para proyectos nuevos al 2026-12-13; se cambia en
  `.env` sin tocar código).
- `TOPE_VIDEOS`: `20` (más de eso por corrida pide «sí»). Se puede bajar, no subir.
- `FORMA`: `decidir-despues`: la forma se elige al cerrar `cruzar-maestros`, cuando ya se leyeron los videos.
- `USO`: `privado`. `DESTINO`: `proyecto`. `SIEMPRE_ACTIVA`: `no`.
- `ROL_AGENTE`: según `SALIDA_PUESTO` (regla del mensaje 4).
- `NOMBRE_BUILD`: el puesto en kebab-case.
- `MARCA_NO`, `DIFERENCIA`: lo que se desprende de lo que contó, marcado «(supuesto)».

## De respuesta a campo
Todos van en `.arquitecto/respuestas.json`. Texto suelto o lista (una lista se escribe como renglones «- …»).

| Campo | Obligatorio | De dónde sale | Va en |
|---|---|---|---|
| `NOMBRE` | sí | mensaje 1 | CLAUDE.md, varios |
| `NEGOCIO` | sí | mensaje 1 | CLAUDE.md, marca.md |
| `OFERTA` | sí | mensaje 1 | marca.md |
| `OBJETIVO` | sí | mensaje 1 | CLAUDE.md |
| `PUBLICO` | sí | mensaje 1 | CLAUDE.md, marca.md |
| `NOMBRE_AGENTE` | supuesto | mensaje 1 o supuesto | CLAUDE.md, ESTADO.md, subagente |
| `IDIOMA` | supuesto | cómo te escribe | CLAUDE.md |
| `TRATO` | sí | mensaje 2 | CLAUDE.md, voz.md |
| `VOZ_TONO` | sí | mensaje 2 | voz.md |
| `VOZ_SI` | lista | ejemplos pegados | voz.md |
| `VOZ_NO` | lista | mensaje 2 | voz.md |
| `VOZ_EJEMPLOS` | lista | lo que pegó, o `[FALTA: …]` | voz.md |
| `MARCA_FRASE` | sí | de lo que contó | marca.md |
| `DIFERENCIA` | supuesto | de lo que contó | marca.md |
| `MARCA_NO` | supuesto | de lo que contó | marca.md |
| `REGLAS` | lista | mensaje 2 | CLAUDE.md |
| `NO_HACER` | lista | mensaje 2 | CLAUDE.md |
| `METAS` | lista | mensajes 1 y 3 | metas.md |
| `METRICA_PRINCIPAL` | sí | mensaje 3 | CLAUDE.md, metas.md |
| `FRECUENCIA` | supuesto | mensaje 3 | CLAUDE.md, metas.md |
| `FUENTE_METRICAS` | sí | mensaje 3 | metas.md |
| `PUNTO_DE_PARTIDA` | sí o `[FALTA]` | mensaje 3 | metas.md |
| `CONECTORES` | supuesto | mensaje 3 | CLAUDE.md |
| `PRIMERA_PIEZA` | supuesto | supuesto | ESTADO.md |
| `PUESTO` | sí | mensaje 4, pregunta 1 | CLAUDE.md, .claude/agents/aprendiz-sin-contexto.md, .claude/agents/lector-de-videos.md |
| `ENTRADA_PUESTO` | sí | mensaje 4, pregunta 1 | CLAUDE.md, .claude/rules/build.md |
| `SALIDA_PUESTO` | sí | mensaje 4, pregunta 1 | CLAUDE.md, .claude/rules/build.md |
| `NOMBRE_BUILD` | supuesto | del puesto, en kebab-case (≤ 64, sin «claude») | CLAUDE.md, ESTADO.md, .claude/rules/build.md |
| `ROL_AGENTE` | supuesto | de `SALIDA_PUESTO`: `revisa`, `produce` o `decide` | .claude/rules/build.md |
| `MAESTROS` | lista | mensaje 4, pregunta 2: links de youtube.com o youtu.be, o rutas locales, con «enseña» o «muestra» | memoria/maestros.md |
| `VIA_LECTURA` | supuesto | mensaje 4, pregunta 3: `gemini`, `pegada` o `mixta` | CLAUDE.md, .claude/rules/lectura.md, env.example |
| `LLAVE_YOUTUBE` | supuesto | mensaje 4, pregunta 3: `si` o `no` | .claude/rules/lectura.md |
| `MODELO_GEMINI` | supuesto | mensaje 4, pregunta 3: ID sin espacios | .claude/rules/lectura.md, env.example |
| `TOPE_VIDEOS` | supuesto | entero de 1 a 20 | CLAUDE.md, .claude/rules/lectura.md |
| `FORMA` | supuesto | `skill`, `agente`, `ambos` o `decidir-despues` | CLAUDE.md, ESTADO.md |
| `USO` | supuesto | mensaje 5: `privado`, `equipo` o `publicar` | CLAUDE.md, .claude/rules/compartir.md |
| `DESTINO` | supuesto | mensaje 5: `proyecto` o `global` | CLAUDE.md, .claude/rules/compartir.md |
| `SIEMPRE_ACTIVA` | supuesto | mensaje 5 o supuesto: `si` o `no` | CLAUDE.md |
| `FECHA` | — | lo pone el instalador | varios |
| `mcpServers` | solo con conectores | mensaje 3 | .mcp.json |

El instalador revisa por código los campos con formato fijo (`NOMBRE_BUILD`, `ROL_AGENTE`, `VIA_LECTURA`,
`LLAVE_YOUTUBE`, `MODELO_GEMINI`, `TOPE_VIDEOS`, `FORMA`, `USO`, `DESTINO`, `SIEMPRE_ACTIVA`, `MAESTROS`) y se niega
si un texto trae saltos de línea o «---». Si se niega, corrige `respuestas.json` y repite.

## Exprés
Si pide «hazlo ya», un solo mensaje con las 3 preguntas que más cambian el resultado: la de toma del mensaje 4
(«Cuando tu agente esté listo, ¿qué le vas a pasar y qué esperas que te regrese?», de ahí salen `PUESTO`,
`OBJETIVO` y `PUBLICO`), de qué videos o canal aprendió (`MAESTROS`) y cómo habla (`TRATO` + `VOZ_TONO`,
idealmente con un texto suyo). Lo demás, supuesto y dicho en «Supuse esto». Si no da maestros, `MAESTROS` queda
`["[FALTA: links de los videos que enseñan el método]"]`. Si ya trae todo y el «sí» por adelantado («decide tú, ya te doy el sí»), no preguntes: escribe el
brief y las respuestas, muestra el plan corto con lo que supusiste e instala en ese mismo turno.
