<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# El cierre de la instalación

Va en `trabajo/<AAAA-MM-DD>-<puesto>/recibo.md` al instalar. Es honesto: dice lo que la build sabe y lo que no.
Ningún dato se inventa; lo que falte queda `[FALTA: …]`.

## Campos y de dónde sale cada uno

| Campo | De dónde sale |
|---|---|
| Qué se instaló y dónde | Salida de `colocar-build.mjs` (`piezas`, `hechos`) |
| Videos y horas | `reporte.fuentes` y `reporte.horas` (de las duraciones de `fuentes.md`) |
| De cuántos canales | `reporte.canales`. Si todo sale de un solo canal, dilo: la build tiene un solo punto de vista |
| Vía de lectura | Columna «Vía» de `fuentes.md` (Gemini por link, transcripción pegada, archivo propio) |
| Cobertura de lectura | `avance.json` de `leer-videos` (porcentaje de segundos leídos por video) |
| % de citas encontradas | `reporte.citas_encontradas_pct`. Si se instaló con `--sin-corpus`, «no comprobadas» |
| Qué no cubre | Sección de lo que ninguna fuente cubre en `metodo.md` |
| Qué es propuesta de Claude | Líneas marcadas «sugerencia mía» en la build |
| Lo pagado que se dejó fuera | Tramos con nivel `pagado` en las fichas |
| Qué vende cada fuente | Campo «qué vende» de cada ficha (curso, herramienta, servicio, nada) |
| Cómo invocarla | La frase o el comando: `/<nombre>` para una skill; «usa el agente <nombre>» para un agente |
| Dónde no funciona | Lista de abajo |
| Licencias | Si `USO` es `equipo` o `publicar`: resultado de `revisar-licencias`, o «pendiente» |

## Plantilla

```markdown
# Recibo · instalar-build · AAAA-MM-DD

Estado: borrador (pasa a «aprobado» con tu «sí»)

Instalado en: .claude/ de este proyecto
- skill «correo-en-frio» → .claude/skills/correo-en-frio/
- agente «revisor-de-correos» → .claude/agents/revisor-de-correos.md
Campos quitados de la cabecera: allowed-tools (skill)

De dónde aprendió: 4 videos, 1.6 h, de 2 canales · vía: Gemini por link (3) y transcripción pegada (1)
Cobertura de lectura: 99 % de los segundos
Citas: 18, encontradas cerca de su momento: 18 (100 %) · tramo copiado más largo: 7 palabras
Lo que no cubre: correos a gobierno; seguimiento por teléfono
Propuestas de Claude (no salen de los videos): 2, marcadas «sugerencia mía»
Pagado que quedó fuera: 1 tramo patrocinado (F2 · 4:10 a 5:30)
Qué vende cada fuente: F1 un curso de prospección; F2 nada; F3 una herramienta de correo; F4 nada

Cómo usarla: «revisa este correo en frío» o /correo-en-frio. Para el agente: «pásale este correo al revisor».
Dónde no funciona: ver abajo.

¿Lo apruebas?
```

Los números de la plantilla son de ejemplo: en el recibo real van los que da el script.

## Dónde no funciona una build instalada

- **Fuera de Claude Code.** Una skill en `.claude/skills/` la lee Claude Code; la app móvil no tiene esa opción y
  claude.ai o la API piden subirla aparte, solo con los campos portables (por eso la cabecera se limpia).
- **En otro proyecto**, si se instaló en el proyecto. Para tenerla en todos, global con «sí».
- **Con el mismo nombre en global y en el proyecto**: gana la global. Si tienes las dos, quita una.
- **Si no se dispara.** Una skill depende de su descripción; si la persona necesita que se use siempre, la línea de
  `CLAUDE.md` o el agente lo resuelven.
- **Con temas que los videos no tratan.** La build dice «esto no lo cubren mis fuentes»; no es un experto general.
- **Si los maestros se equivocan**, la build hereda el error, con su etiqueta para que se vea de dónde salió.

## De dónde sale

- Proyecto vs. global, precedencia del global y cabecera portable: https://code.claude.com/docs/en/skills
- Explicar la instalación paso a paso y decir dónde no funciona evita que la persona se salte pasos.
- Lo patrocinado no es regla neutral: se deja fuera y se dice.
  https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking
