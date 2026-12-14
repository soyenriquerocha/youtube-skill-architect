---
paths:
  - "trabajo/**/build/**"
  - ".claude/skills/**"
  - ".claude/agents/**"
---

# Reglas para escribir la build

Se cargan cuando tocas la build o lo que ya se instaló en `.claude/`.

## El puesto
- La build `«NOMBRE_BUILD»` recibe «ENTRADA_PUESTO» y regresa «SALIDA_PUESTO». Toda regla se juzga con esa pregunta:
  ¿ayuda a regresar eso mejor? Si no, va fuera.
- Si es agente, su modo es `«ROL_AGENTE»`: `revisa` da un semáforo por regla citada y lo primero que hay que cambiar;
  `produce` entrega la pieza y qué reglas aplicó; `decide` elige entre opciones y, si los maestros no coinciden,
  muestra las dos posturas.

## Forma
- Etiqueta en cada regla que sale de un video: `[F<n> · M:SS]` (fuente de `fuentes.md` y un solo momento, sin rangos).
  `fuentes.md` es la única lista de fuentes.
- Nivel de evidencia en cada regla, con la misma escala de cuatro que las fichas: `pantalla` (se ve en el video),
  `ejemplo` (el creador lo aplica a un caso), `dicho` (solo lo afirma) y `pagado` (patrocinio o venta propia). Lo
  `pagado` nunca entra como regla.
- Cada regla es concreta y revisable, con su porqué en una línea. Pasos numerados solo donde el orden importa; cada
  paso cierra con «Listo cuando…».
- Citas cortas (una idea, no un pasaje), en el idioma del video y en un solo renglón (partida en dos, el
  comprobador no la encuentra). Lo demás, con palabras propias.
- Correcciones agrupadas por tema, nunca reglas sueltas pegadas al final.
- Encabezado portable: en una skill solo `name`, `description`, `license`, `compatibility` y `metadata`. Sin
  `allowed-tools` y sin líneas que ejecuten comandos al cargar.
- Un agente declara `tools` de solo lectura (`Read, Grep, Glob`) salvo que «NOMBRE» pida otra cosa. Sin
  `permissionMode`, sin `hooks`. Si necesita un conector, lo declara en `mcpServers`.

## Antes de instalar
- `comprobar-citas` en PASA y `probar-sin-contexto` hecho. Si no, no se instala.
- Sin llaves, sin rutas de tu computadora (`/Users/…`, `/home/…`) y sin transcripciones completas dentro de la build.
