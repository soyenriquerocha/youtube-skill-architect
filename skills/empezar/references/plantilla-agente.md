<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Lo que se escribe en el proyecto

## Contenido
- [El árbol](#el-árbol)
- [Cada archivo](#cada-archivo)
- [Respuestas](#respuestas)
- [Qué hace el instalador con lo que ya existe](#qué-hace-el-instalador-con-lo-que-ya-existe)
- [Errores que tumban el agente](#errores-que-tumban-el-agente)

## El árbol
La plantilla está en `plantilla-agente/` del plugin. El instalador la copia al proyecto y rellena los campos
`«CAMPO»` con `.arquitecto/respuestas.json`.
```
CLAUDE.md                          quién es, qué hace, el puesto, reglas, @memoria/…, qué skills usar y cuándo (< 200 líneas)
.claude/agents/lector-de-videos.md          lee un video y escribe su ficha (haiku, memory: project)
.claude/agents/verificador-de-fidelidad.md  revisa al final que cada regla diga lo que dice su pasaje (opus, no edita la build)
.claude/agents/aprendiz-sin-contexto.md     prueba la build sin saber nada de la conversación (sin memoria ni CLAUDE.md)
.claude/rules/trabajo.md           reglas que se cargan solo al tocar trabajo/** (paths:): carpetas y recibo
.claude/rules/lectura.md           cómo se leen los videos: vía, modelo, tope, lo pagado (paths: trabajo/**)
.claude/rules/build.md             cómo se escribe la build: etiqueta, escala, encabezado portable (paths: build y .claude/)
.claude/rules/compartir.md         licencias y crédito antes de compartir o vender (paths: build y .claude/)
.claude/settings.json              valores sanos y la guardia: niega leer .env, pide permiso para push y curl, sin bypass
.claude/hooks/guardia.mjs          copia de la guardia del plugin (con guardia-reglas.json), por si quitas el plugin
.mcp.json                          solo si eligió conectores; llaves como ${VAR}; type explícito
memoria/voz.md marca.md metas.md bitacora.md aprendizajes.md maestros.md
trabajo/                           cada entrega en trabajo/<AAAA-MM-DD>-<pieza>/ con su recibo.md
ESTADO.md                          Estado · Qué se hizo · Qué sigue · Decisiones
env.example                        vacío y comentado: GEMINI_API_KEY, GEMINI_MODELO, YOUTUBE_API_KEY
.gitignore                         .env fuera de git, y las lecturas, bloques y fichas de los videos también
```
## Cada archivo
- **`CLAUDE.md`**: lo lee Claude cada vez que se abre la carpeta. Importa con `@memoria/voz.md`, `@memoria/marca.md`,
  `@memoria/metas.md` y `@memoria/aprendizajes.md` (un `@ruta` mete ese archivo entero en el contexto). La bitácora
  **no** se importa: crece cada semana y llenaría el contexto; se lee cuando hace falta.
- **`.claude/agents/`**: tres subagentes, cada uno con solo las herramientas que necesita y `model`/`effort` escritos,
  para que no dependa del valor por defecto. `effort`, `memory` y `omitClaudeMd` son campos opcionales de la
  [documentación de subagentes](https://code.claude.com/docs/en/sub-agents): si una versión de Claude Code no los reconoce, los ignora sin error, así que
  mejoran el agente pero no son garantía. `lector-de-videos` y `verificador-de-fidelidad` llevan `memory: project`:
  guardan lo aprendido en `.claude/agent-memory/<nombre>/`, siempre que la memoria automática esté encendida.
  `aprendiz-sin-contexto` no lleva memoria y tiene `omitClaudeMd: true` a propósito (pide Claude Code v2.1.271 o
  posterior): su trabajo es probar la build como alguien que no estuvo en la conversación.
- **`.claude/rules/trabajo.md`**: con `paths: ["trabajo/**"]` en el encabezado, la regla solo entra al contexto
  cuando Claude lee, escribe o edita un archivo de `trabajo/` ([memoria de Claude Code](https://code.claude.com/docs/en/memory)).
  Ahí viven el formato del recibo y las carpetas de una build (`seleccion.md`, `lecturas/`,
  `bloques/`, `fichas/`, `metodo.md`, `build/`, `avance.json`).
- **`.claude/rules/lectura.md`, `build.md` y `compartir.md`**: cómo se leen los videos, cómo se escribe la build y
  qué revisar antes de compartirla. Cada una lleva su `paths` y se carga cuando Claude toca esos archivos.
- **`.claude/settings.json`**: valores sanos (modo normal, el modo «saltarse permisos» apagado, `.env` negado y
  permiso explícito para `git push` y `curl`) y el hook (un programa que revisa cada acción antes de que pase) que
  llama a la copia de la guardia en `.claude/hooks/`. Así la carpeta sigue protegida aunque se use sin el plugin.
  Nunca `allow` amplios (`Bash(*)`, `Write(*)`) ni `bypassPermissions`. Correr dos veces la guardia (la del plugin y
  la del proyecto) no hace daño.
- **`.mcp.json`**: solo si eligió conectores. Ver [conectores.md](conectores.md).
- **`memoria/`**: la memoria del agente. `voz` (cómo suena), `marca` (qué es el negocio), `metas` (qué empuja y cómo
  se mide), `bitacora` (qué se hizo y cómo le fue), `aprendizajes` (lo que ya sabemos, con evidencia) y `maestros`
  (los videos y canales de donde aprende; lo revisa `evolucionar` cada semana).
- **`trabajo/`**: las entregas. Empieza vacío (`.gitkeep` es un archivo vacío para que git guarde la carpeta).
- **`ESTADO.md`**: dónde va el proyecto. El instalador le agrega una línea cada vez que corre.
- **`env.example`**: la lista de llaves sin valores. La persona copia el archivo como `.env` y llena las suyas.

## Respuestas
`.arquitecto/respuestas.json` es un objeto JSON. Cada clave en MAYÚSCULAS rellena su `«CAMPO»`. Texto, número o
sí/no se pegan tal cual; una lista se escribe como renglones «- …». `FECHA` la pone el instalador (hoy). La clave
`mcpServers` (en minúsculas) es opcional y escribe `.mcp.json`.

```json
{
  "NOMBRE": "Ana",
  "NEGOCIO": "Estudio Ana",
  "NOMBRE_AGENTE": "Faro",
  "IDIOMA": "español",
  "TRATO": "tú",
  "OBJETIVO": "Convertir lo que enseñan sus maestros de ventas en una skill que revise sus correos en frío, con el video y el minuto de cada consejo.",
  "PUBLICO": "Dueñas de agencias chicas que venden servicios por correo.",
  "OFERTA": "Consultoría de prospección para agencias chicas.",
  "MARCA_FRASE": "Ayudo a agencias chicas a conseguir clientes por correo sin sonar a robot.",
  "DIFERENCIA": "Trabaja con métodos probados por creadores que ella sigue, citados al minuto (supuesto).",
  "MARCA_NO": "No es una agencia de envíos masivos (supuesto).",
  "VOZ_TONO": "Cercana, directa, con humor ligero.",
  "VOZ_SI": ["«vamos por partes»", "ejemplos con números chicos"],
  "VOZ_NO": ["«hackea tus ventas»", "promesas de dinero rápido"],
  "VOZ_EJEMPLOS": ["[FALTA: 2 o 3 textos de Ana que le gusten]"],
  "REGLAS": ["Si dos maestros no coinciden, enséñame las dos posturas y yo elijo."],
  "NO_HACER": ["Prometer resultados garantizados.", "Bajar videos de YouTube."],
  "METAS": ["Tener la primera build piloto con 3 reglas citadas esta semana."],
  "METRICA_PRINCIPAL": "reglas que pasan comprobar-citas a la primera / reglas totales",
  "FRECUENCIA": "cada semana",
  "FUENTE_METRICAS": "el reporte de comprobar-citas",
  "PUNTO_DE_PARTIDA": "[FALTA: se mide con la primera build]",
  "CONECTORES": "Ninguno por ahora. Los videos se leen con Gemini por su link o con la transcripción que Ana pega.",
  "PRIMERA_PIEZA": "una build piloto con 1 o 2 videos y 3 reglas etiquetadas",
  "PUESTO": "revisor de correos en frío",
  "ENTRADA_PUESTO": "el borrador de un correo en frío",
  "SALIDA_PUESTO": "tres cambios, cada uno con el video y el minuto del maestro que lo enseña",
  "NOMBRE_BUILD": "revisor-de-correos",
  "ROL_AGENTE": "revisa",
  "MAESTROS": [
    "https://www.youtube.com/watch?v=zzEjemplo01 · enseña",
    "https://www.youtube.com/watch?v=zzEjemplo02 · enseña",
    "https://www.youtube.com/watch?v=zzEjemplo03 · muestra"
  ],
  "VIA_LECTURA": "gemini",
  "LLAVE_YOUTUBE": "no",
  "MODELO_GEMINI": "gemini-3.5-flash-lite",
  "TOPE_VIDEOS": 20,
  "FORMA": "decidir-despues",
  "USO": "privado",
  "DESTINO": "proyecto",
  "SIEMPRE_ACTIVA": "no"
}
```
Los links de `MAESTROS` de este ejemplo son ficticios (`zzEjemplo…`). Cada renglón empieza con el link de YouTube o
la ruta de un video propio; lo que sigue («enseña» o «muestra») es libre. Los campos con formato fijo los revisa el
instalador por código: ver [entrevista.md](entrevista.md#de-respuesta-a-campo).

Si en el plan sale como faltante un campo que no está en la tabla de
[entrevista.md](entrevista.md#de-respuesta-a-campo), la plantilla del plugin quedó a medias: no lo inventes, avísalo
como error del plugin.

## Qué hace el instalador con lo que ya existe
| Caso | Qué hace |
|---|---|
| El archivo no existe | Lo crea |
| Existe y es igual | Nada |
| Existe en `memoria/` o `trabajo/` | **Nada, nunca.** Es de la persona |
| `.gitignore` o `env.example` en la raíz | Agrega solo los renglones que faltan |
| `ESTADO.md` | Lo crea, o le agrega una línea en «Qué se hizo» |
| `.mcp.json` existente | Junta los servidores; los del mismo nombre se reemplazan (con copia) |
| Cualquier otro distinto | Lo pisa, con copia antes en `.respaldo/<fecha-hora>/` |

Se niega si el destino es el plugin, `~`, `~/.claude`, la raíz del disco, hay enlaces simbólicos en el camino, las
respuestas traen algo que parece una llave, o (con `--si`) falta un campo.

## Errores que tumban el agente
Lo mismo que revisa el `revisor`:
1. `CLAUDE.md` de 200 líneas o más, o con un `«CAMPO»` sin rellenar.
2. Un `@memoria/…` que apunta a un archivo que no existe.
3. `settings.json` con `bypassPermissions`, `allow` amplios o sin negar `.env`.
4. `.mcp.json` con una llave escrita en vez de `${VAR}`, o un servidor sin `type`.
5. Falta alguno de los seis archivos de `memoria/` (los cinco de siempre y `maestros.md`).
6. Reglas que contradicen la entrevista (por ejemplo, de usted cuando pidió de tú).
7. Un subagente con `Bash` sin límite, o el `verificador-de-fidelidad` o el `aprendiz-sin-contexto` con `Write`,
   `Edit` o `Bash`.
