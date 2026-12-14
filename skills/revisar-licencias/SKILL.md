---
name: revisar-licencias
description: >-
  ES: Antes de publicar, vender o compartir una skill o un agente hecho con videos, lee la licencia de cada fuente con
  YouTube Data API (solo lectura) y da un semáforo: Creative Commons sin reclamo se puede reusar dando crédito;
  licencia estándar o contenido reclamado deja la acción pendiente de tu «sí» y explica el riesgo. Arma el bloque de
  crédito para copiar. Úsala cuando digan «la quiero subir a GitHub», «¿puedo vender esta skill?», «quiero
  compartirla con mi equipo», «¿tengo permiso de usar estos videos?», aunque no digan «licencia». Usarla en tu
  computadora no necesita permiso. No es consejo legal. No es para instalar (skill instalar-build) ni para revisar
  citas (skill comprobar-citas). EN: License traffic light for every source before sharing or selling a video-built
  skill; builds the credit block. Use when «can I sell this skill?», «push it to GitHub».
license: MIT
metadata:
  version: "1.0.0"
  autor: "Enrique Rocha · tododeia"
  repo: "soyenriquerocha/youtube-skill-architect"
allowed-tools: Read Write Edit Glob Grep Bash(node "${CLAUDE_SKILL_DIR}/scripts/licencias.mjs" *)
---
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com · id er-4d9a764f -->
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->

# revisar-licencias

Aprender de un video que puedes ver es una cosa; publicar o vender algo hecho con él es otra. Esta skill mira, por
código, qué licencia tiene cada fuente y te dice qué puedes compartir y qué queda pendiente de tu decisión.

## Reglas

1. **Memoria primero.** Lee `.claude/rules/compartir.md`, `CLAUDE.md` (`USO`) y `memoria/bitacora.md` si existen. Sin
   ellos, preguntas qué quiere hacer la persona con la build (usarla, compartirla con su equipo, publicarla o
   venderla) y ofreces `empezar` en una línea.
2. **La licencia sale de la API, no de ti.** `status.license` dice `creativeCommon` o `youtube`;
   `contentDetails.licensedContent` dice si un socio reclamó el video. Sin dato vigente, la fuente queda «sin dato»,
   igual que pendiente.
3. **Dar crédito no da permiso.** Solo Creative Commons Atribución (CC BY) permite reusar, y aun así se da crédito
   con título, canal, link y licencia. Con licencia estándar, el crédito solo atribuye.
4. **Pendiente no es prohibido.** Con fuentes que no son CC BY, la acción de compartir queda pendiente de «sí» y se
   explica el riesgo; la persona decide. La guardia pregunta en cualquier `git push` o `gh repo create`.
5. **La build ya ayuda.** Guarda el método con palabras propias, citas cortas y links, nunca transcripciones
   completas. Dilo, sin prometer que eso basta.
6. **Si lo publicado lleva contenido realista hecho con IA** (una persona real diciendo algo que no dijo), YouTube
   pide marcarlo. El agente nunca se presenta como el creador.
7. **La llave no se ve.** `YOUTUBE_API_KEY` se lee del entorno y viaja en un header; nunca se escribe, se imprime ni se
   pide en el chat.
8. **No es consejo legal**, y se dice en la entrega.
9. **Cierre:** semáforo y bloque de crédito listos para copiar + recibo + «¿lo apruebas?». Con «sí», una línea en
   `memoria/bitacora.md`.

## Pasos

1. **Junta las fuentes:** `fuentes.md` de la build (`trabajo/<AAAA-MM-DD>-<puesto>/build/…/fuentes.md`). Si falta,
   pide los links. **Listo cuando** tienes la lista de videos con su `F<n>`.
2. **Lee las licencias:**
   `node "${CLAUDE_SKILL_DIR}/scripts/licencias.mjs" --fuentes <fuentes.md> --json > trabajo/<AAAA-MM-DD>-<puesto>/licencias.json`.
   Con `YOUTUBE_API_KEY` (en el entorno o en el `.env` del proyecto) gasta 1 unidad por cada 50 videos. Sin llave, pásale lo que guardó
   `listar-canal.mjs` con `--cache <archivo>`: pasados 28 días (su fecha «vence»), venció y lo dice. **Listo cuando** cada fuente
   tiene estado: `reuso-con-credito`, `pide-si`, `sin-dato` o `propio`.
3. **Explica el semáforo** en llano, fuente por fuente, con [references/licencias-y-credito.md](references/licencias-y-credito.md):
   qué se puede hacer con cada una según el uso que quiere la persona y qué riesgo corre. Para las pendientes,
   opciones: quitarlas de la build, cambiarlas por videos CC BY, pedir permiso al creador o usar la build solo en su
   computadora. **Listo cuando** la persona sabe qué fuentes la frenan y por qué.
4. **Bloque de crédito.** Copia el que arma el script para las CC BY y agrégalo al `README` o a `fuentes.md` de lo que
   se vaya a publicar. Lo que falte (título, canal) queda `[FALTA: …]`. **Listo cuando** el bloque está listo para
   copiar.
5. **Entrega** semáforo, crédito y la frase «esto no es consejo legal». Pregunta: «¿Lo dejo anotado así?». Si la
   persona decide compartir con fuentes pendientes, que lo diga con su «sí»; queda en `memoria/bitacora.md`.
   **Listo cuando** la persona contestó.

**Salidas**: `trabajo/<AAAA-MM-DD>-<puesto>/{licencias.json, recibo.md}`.

## Cuándo leer más

- [references/licencias-y-credito.md](references/licencias-y-credito.md): qué permite cada licencia, cómo se da
  crédito, qué hacer con las fuentes pendientes y de dónde sale cada regla.
- `node "${CLAUDE_SKILL_DIR}/scripts/licencias.mjs" --help`: opciones, `--offline` y `--cache`.

## Qué NO hace

- No baja nada de YouTube: solo pregunta la licencia por la API oficial con tu llave, o usa lo que ya guardaste.
- No publica, no hace `git push` y no sube nada: eso lo decides tú y la guardia pregunta.
- No da consejo legal ni promete que una build sea legal en tu país.
- No pide permiso a los creadores por ti.
