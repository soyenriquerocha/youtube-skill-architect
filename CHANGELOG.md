# Cambios

Todo cambio que notes va aquí, en español y en palabras simples. Formato:
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/), versiones [semver](https://semver.org/lang/es/).

## [Sin publicar]

## [1.0.0] · 2026-12-13

### Agregado
- `empezar`: te entrevista (máximo 3 preguntas por mensaje) y arma en tu proyecto tu agente para convertir videos de
  YouTube en skills: `CLAUDE.md`, memoria con tu voz, marca, metas y tus maestros, reglas de lectura, de build y de
  compartir, los subagentes lector-de-videos, verificador-de-fidelidad y aprendiz-sin-contexto, y permisos sanos.
  Primero te muestra el plan y escribe solo con tu «sí». La demo arma una build de 3 reglas con una transcripción
  pegada, sin red ni gasto.
- `evolucionar`: lee tu bitácora, te propone correcciones con `corregir-regla` y, cada semana, revisa si tus canales
  subieron videos nuevos. Aplica con tu «sí».
- `exportar`: copia las skills a tu proyecto para usarlas sin el plugin.
- `elegir-videos`: arma la tabla de un canal, una playlist o tus links (duración, licencia, subtítulos, directos) con
  YouTube Data API v3, tú marcas qué entra, y estima horas, tokens y días de cupo de Gemini antes de leer.
- `leer-videos`: manda el link público de cada video a Gemini (sin bajar nada) y guarda cada idea con su segundo,
  recorriendo el video completo por tramos; sube tus videos propios por la API de archivos solo con tu «sí».
- `pegar-transcripcion`: la vía sin llave; convierte lo que copias de «Mostrar transcripción» (o un `.vtt`/`.srt`
  tuyo) en bloques con tiempo y avisa si faltan marcas, sin inventar minutos.
- `fichar-video`: escribe la ficha de cada video con pasos, cifras, advertencias, lo que se ve en pantalla y lo
  patrocinado aparte, cada línea con su etiqueta y su nivel de evidencia; reparte entre subagentes desde 6 videos.
- `cruzar-maestros`: junta las fichas en un método, cuenta por canal en qué coinciden, muestra los desacuerdos con las
  dos posturas, recomienda skill, agente o ambos, y encuentra en qué minuto se dijo una frase.
- `escribir-skill`: escribe la skill con `SKILL.md`, `reglas.md` y `fuentes.md`, y revisa su cabecera por código.
- `escribir-agente`: escribe un agente que revisa, produce o decide, con herramientas de solo lectura por defecto.
- `comprobar-citas`: veredicto por código PASA / NO PASA: cada cita en su video y cerca de su minuto, sin citas largas
  ni copia sin comillas, sin etiquetas huérfanas ni llaves.
- `probar-sin-contexto`: prueba la build con un aprendiz que solo ve su carpeta y un verificador aparte que revisa una
  muestra de etiquetas.
- `instalar-build`: copia la build aprobada al `.claude/` de tu proyecto, solo si pasa `comprobar-citas`; en tu
  `~/.claude` y para desinstalar, con tu «sí».
- `revisar-licencias`: lee la licencia de cada video y te da un semáforo antes de compartir o vender la build.
- `corregir-regla`: cambia solo las reglas afectadas por una corrección o un video nuevo y comprueba que las demás
  conservan su etiqueta.
- La guardia: pide tu aprobación antes de instalar en `~/.claude`, leer más de 20 videos de una vez, subir un video
  propio o compartir una build; niega siempre descargadores, audio de YouTube, direcciones internas, transcripciones de
  terceros, cookies del navegador, bajar páginas de YouTube y llaves de Google escritas a la vista; y se niega a lo que
  pide «sí» si Claude corre sin supervisión.
