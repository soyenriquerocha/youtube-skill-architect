---
name: instalar-build
description: >-
  ES: Instala la skill o el agente aprobado en .claude/ de tu proyecto (en ~/.claude solo con tu «sí», porque aplica
  en todos tus proyectos): antes corre comprobar-citas y no instala si no pasa, limpia cada cabecera dejando solo
  campos permitidos, rechaza nombres raros, enlaces que salen de la carpeta y líneas que corren comandos, respalda
  lo que ya existía y cierra con un reporte honesto. También desinstala. Úsala cuando la persona escriba
  /youtube-skill-architect:instalar-build (p. ej. tras decir «instala mi skill en este proyecto»); Claude no la
  dispara solo. No es para escribir la
  build (skills escribir-skill y escribir-agente) ni para revisar licencias antes de compartir (skill
  revisar-licencias). EN: Installs the approved build into the project's .claude/ (global only with your yes) after
  the quote check passes. Triggered only by the person typing /youtube-skill-architect:instalar-build.
license: MIT
metadata:
  version: "1.0.0"
  autor: "Enrique Rocha · tododeia"
  repo: "soyenriquerocha/youtube-skill-architect"
disable-model-invocation: true
allowed-tools: Read Write Edit Glob Grep Bash(node "${CLAUDE_SKILL_DIR}/scripts/colocar-build.mjs" *)
---
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com · id er-4d9a764f -->
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->

# instalar-build

La única skill que escribe fuera de `trabajo/`: copia la build aprobada a donde Claude Code la encuentra. Va con
candado doble: el script se niega a instalar algo que no pasa `comprobar-citas`, y la guardia del plugin pregunta
antes de tocar `~/.claude`. Solo funciona en Claude Code; fuera de ahí el candado `disable-model-invocation` no
existe.

## Reglas

1. **Memoria primero.** Lee `CLAUDE.md`, `.claude/rules/compartir.md`, `memoria/bitacora.md` y `ESTADO.md` si
   existen: de ahí salen `DESTINO`, `SIEMPRE_ACTIVA` y `USO`. Sin ellos, el destino es el proyecto y lo dices.
2. **Proyecto por defecto.** Se instala en `.claude/skills/` y `.claude/agents/` de este proyecto. En `~/.claude` solo
   con «sí» explícito en este turno, después de decirle a la persona que aplica en todos sus proyectos y que le gana a
   una skill del proyecto con el mismo nombre. El script además exige `ARQ_SI=1`.
3. **Sin citas que pasen, no se instala.** El script corre `comprobar-citas` primero. Si la build vino sin corpus,
   `--sin-corpus` instala y el reporte dice con todas sus letras que las citas no se comprobaron.
4. **La cabecera se reconstruye.** Skills: solo `name`, `description`, `license`, `compatibility`, `metadata`. Agentes:
   `name`, `description`, `tools`, `model` (y `mcpServers` solo si la persona eligió un conector, con
   `--conectores`). Se quitan `allowed-tools`, `permissionMode`, `hooks` y todo lo demás, y se dice cuáles.
5. **Nada se pisa.** Si ya había una con el mismo nombre, la anterior va a `.respaldo/<fecha-hora>/`.
6. **Si publica la build, primero licencias.** Con `USO = publicar` o `equipo`, ofrece `revisar-licencias` antes de
   cualquier `git push`. Instalar en tu computadora no necesita permiso de nadie.
7. **Cierre:** reporte listo para copiar + recibo + «¿lo apruebas?». Con «sí», una línea en `memoria/bitacora.md` y
   `ESTADO.md` al día.

## Pasos

1. **Plan sin escribir:**
   `node "${CLAUDE_SKILL_DIR}/scripts/colocar-build.mjs" --build trabajo/<AAAA-MM-DD>-<puesto>/build --corpus trabajo/<AAAA-MM-DD>-<puesto>`.
   Enseña qué se instala, a dónde, qué campos se quitan, qué se respalda y el resumen de citas. Si sale 1, explica
   cada problema y a qué skill va (citas → `comprobar-citas`; cabecera → `escribir-skill` o `escribir-agente`).
   **Listo cuando** el plan sale con 0 y la persona lo vio.
2. **Pregunta y espera.** «¿Lo instalo así en este proyecto?» Si pidió global, explica el alcance y pregunta aparte.
   **Listo cuando** hay un «sí» claro en este turno. Si no, no sigues.
3. **Instala:** el mismo comando con `--si` (global: `ARQ_SI=1 node … --global --si`; la guardia te va a preguntar,
   es normal). **Listo cuando** el script dice «Instalado» y los archivos existen.
4. **Línea opcional en CLAUDE.md.** Si `SIEMPRE_ACTIVA` = `si`, propone la línea que obliga a usarla (una skill que
   depende de su descripción a veces no se dispara): «Cuando <situación del puesto>, usa siempre la skill
   `<nombre>`.» Solo se escribe con «sí». **Listo cuando** la persona aceptó o la descartó.
5. **Reporte honesto** con [references/cierre.md](references/cierre.md): videos y horas, de
   cuántos canales, cobertura de lectura, % de citas encontradas, qué no cubre, qué es propuesta de Claude, lo pagado
   que se dejó fuera, qué vende cada fuente, cómo invocarla y dónde no funciona. **Listo cuando** el reporte está en
   `trabajo/<AAAA-MM-DD>-<puesto>/recibo.md` y la persona respondió «¿lo apruebas?».

**Desinstalar:** `node "${CLAUDE_SKILL_DIR}/scripts/colocar-build.mjs" --quitar <nombre>` enseña el plan; con `--si`
la quita y la deja en `.respaldo/`. En global, con `--global` y `ARQ_SI=1`, después del «sí».

## Cuándo leer más

- [references/cierre.md](references/cierre.md): el reporte de cierre, campo por campo, de dónde
  sale cada dato y dónde no funciona una skill instalada.
- `node "${CLAUDE_SKILL_DIR}/scripts/colocar-build.mjs" --help`: todas las opciones.

## Qué NO hace

- No baja nada de YouTube ni vuelve a leer videos.
- No instala en `~/.claude` sin tu «sí», ni algo que no pasó `comprobar-citas` sin decirlo.
- No deja `allowed-tools`, hooks ni permisos amplios en lo que instala.
- No sube la build a GitHub ni la publica: eso pasa por `revisar-licencias` y por la guardia.
- No escribe en `CLAUDE.md` sin tu «sí».
