---
name: escribir-skill
description: >-
  ES: Escribe la skill de Claude Code que sale del método aprobado: SKILL.md corto con una descripción que nombra
  situaciones concretas del puesto, reglas en positivo y pasos con «Listo cuando…»; reglas.md con cada regla, su
  porqué y su etiqueta de video y minuto; fuentes.md como única lista de fuentes; ejemplos.md para la prueba. Revisa
  la cabecera por código (campos portables, largos, nada que se ejecute al cargar). Úsala cuando digan «conviértelo
  en una skill», «quiero que Claude lo haga así cada vez que reviso un correo», «arma la skill con lo que leímos»,
  aunque no digan «SKILL.md». No es para el agente revisor (skill escribir-agente) ni para comprobar citas (skill
  comprobar-citas). EN: Writes the Claude Code skill from the approved method, every rule tagged with video and
  minute, and checks its header by code. Use when «turn this into a skill».
license: MIT
metadata:
  version: "1.0.0"
  autor: "Enrique Rocha · tododeia"
  repo: "soyenriquerocha/youtube-skill-architect"
allowed-tools: Read Write Edit Glob Grep Bash(node "${CLAUDE_SKILL_DIR}/scripts/revisar-cabecera.mjs" *)
---
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com · id er-4d9a764f -->
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->

# escribir-skill

Conviertes `metodo.md` en una skill que Claude usa sola cuando aparece la situación del puesto. Se escribe en la
carpeta de trabajo, no en el proyecto: la instala después `instalar-build`, con las citas ya comprobadas. Una skill
corta, con reglas concretas y bien disparada vale más que una larga y vaga.

## Reglas

1. **Lee la memoria si existe.** `memoria/voz.md` (cómo habla la persona: la skill le escribe a ella),
   `memoria/aprendizajes.md` y la oración del puesto con su entrada y salida. Sin `memoria/`, funcionas igual y
   ofreces `empezar`.
2. **Solo desde un método aprobado.** Necesitas `trabajo/<…>/metodo.md` con «¿lo apruebas?» respondido y la forma
   elegida (`skill` o `ambos`). Si no, vuelve a `cruzar-maestros`.
3. **Cada regla, con porqué y etiqueta.** La regla dice qué hacer de forma revisable; el porqué va con tus palabras;
   la etiqueta `[F<n> · M:SS]` apunta a `fuentes.md`. Las reglas de la persona dicen «regla tuya»; lo que propone
   Claude, «sugerencia mía». Nada `pagado` se vuelve regla.
4. **Palabras propias, citas cortas.** Las citas textuales van entre comillas angulares, de 25 palabras o menos, con su etiqueta. El
   resto se redacta de nuevo: dar crédito no da permiso para copiar.
5. **La build es prosa, no permisos.** Cabecera solo con `name`, `description`, `license`, `compatibility` y
   `metadata`. Sin `allowed-tools`, sin líneas que corran comandos al cargar, sin rutas personales, sin llaves.
6. **La skill nunca habla como el creador.** No dice ser él ni imita su voz; cita sus videos.
7. **Lo que la plantilla pide y las fuentes no dan, se omite** o se marca «sugerencia mía». No se rellena.
8. **Cierre:** árbol de la build listo para copiar + recibo + «¿lo apruebas?». Con «sí», una línea en
   `memoria/bitacora.md`.

## Pasos

1. **Nombra la skill.** Kebab-case, corto, sin «claude», que diga la tarea («correo-en-frio», «revisar-guion»).
   Carpeta: `trabajo/<…>/build/.claude/skills/<nombre>/`. **Listo cuando** la persona aceptó el nombre.
2. **Escribe la descripción** como en [references/plantilla-skill.md](references/plantilla-skill.md): primero qué hace
   y el caso principal, luego «Úsala cuando…» con 2 o 3 situaciones concretas del puesto dichas como las diría la
   persona, y para qué no es. Menos de 500 caracteres si se puede, nunca más de 1024 (tope
   de la serie, por debajo del corte de 1,536 de Claude Code). **Listo cuando** cada situación
   nombra algo que la persona de verdad hace en su trabajo.
3. **Escribe `reglas.md`** agrupado por tema (no por video ni por orden de llegada), desde las secciones de
   `metodo.md`. Desacuerdos «abiertos»: la regla dice que hay dos posturas y muestra ambas. **Listo cuando** cada regla
   es concreta (se puede revisar si se cumplió), tiene porqué y tiene etiqueta o «regla tuya».
4. **Escribe `fuentes.md`**: una fila por video usado, con los campos de la plantilla (link, título, canal, fecha,
   duración, idioma, licencia, vía, cuánto confiar, qué vende) y lo que quedó fuera. Es la única lista de fuentes.
   **Listo cuando** cada `F<n>` de `reglas.md` tiene su fila.
5. **Escribe `SKILL.md`** corto: qué hace en dos líneas, las 3 a 7 reglas que más pesan con su etiqueta, pasos solo
   donde el orden importa (cada uno cierra con «Listo cuando…») y «Qué NO hace». Enlaza `reglas.md`, `fuentes.md` y
   `ejemplos.md`. Crea `ejemplos.md` casi vacío: lo llena `probar-sin-contexto`. **Listo cuando** están los cuatro
   archivos y nada más.
6. **Revisa la cabecera.** `node "${CLAUDE_SKILL_DIR}/scripts/revisar-cabecera.mjs" trabajo/<…>/build/.claude/skills/<nombre>`.
   Corrige cada falla; lee los avisos (descripción larga, cuerpo largo, falta «Listo cuando»). **Listo cuando** dice
   PASA.
7. **Entrega.** Árbol de la build, la descripción y las reglas principales listas para leer, `recibo.md` y «¿lo
   apruebas?». Lo siguiente: `comprobar-citas` sobre la build terminada (una sola vez, al final) y después
   `probar-sin-contexto`. Si eligió «ambos», antes el agente revisor con `escribir-agente`. **Listo cuando** la
   persona aprobó o pidió cambios puntuales.

**Salidas:** `trabajo/<AAAA-MM-DD>-<puesto>/build/.claude/skills/<nombre>/{SKILL.md, reglas.md, fuentes.md, ejemplos.md}`
y `recibo.md`.

## Cuándo leer más

- [references/plantilla-skill.md](references/plantilla-skill.md): los cuatro archivos con un ejemplo completo
  (ficticio) que pasa el revisor, cómo se reparte el contenido y lo que la build nunca lleva.
- `scripts/revisar-cabecera.mjs --help`: qué falla y qué avisa, con el porqué de cada tope. Con `--agente` revisa el
  agente que escribe `escribir-agente`; con `--build` revisa la carpeta completa.

## Qué NO hace

- No instala nada en el proyecto ni en `~/.claude` (eso es `instalar-build`, y lo global pide «sí»).
- No comprueba que las citas existan en el video (eso es `comprobar-citas`).
- No copia transcripciones ni pasajes largos a la build.
- No agrega reglas que los videos no dicen sin marcarlas como «sugerencia mía».
