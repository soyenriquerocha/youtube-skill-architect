# Seguridad

## Cómo reportar un problema
Si encuentras una falla de seguridad (por ejemplo, una forma de que el agente baje un video de YouTube, instale algo
en tu carpeta personal o comparta una build sin tu «sí», o de que lea tu `.env`), **no abras un issue público**. Usa
el reporte privado de GitHub: pestaña **Security → Report a vulnerability** en
[github.com/soyenriquerocha/youtube-skill-architect](https://github.com/soyenriquerocha/youtube-skill-architect/security/advisories/new).

Incluye qué escribiste, qué pasó y qué esperabas. Nunca mandes llaves reales: si una se filtró, cámbiala primero en su
servicio. Te respondo en cuanto pueda y te aviso cuando salga el arreglo.

## Qué protege la guardia
La guardia (`scripts/guardia.mjs`) es un hook (un programa que corre antes de cada acción de Claude) que viene con el
plugin. Primero revisa las llaves, después las reglas que se niegan siempre y al final las que piden tu «sí». Hace
esto:

- **Pide aprobación** antes de cualquier acción con efecto afuera: publicar, mandar mensajes, gastar dinero o
  créditos y desplegar (reglas de la serie: `vercel`, `railway-up`, `fly-deploy`, `netlify-deploy`, `gh-release`,
  `npm-publish`, `docker-push`, `tunel`, `mcp-efecto`). Y en skills desde YouTube:
  - `ys-instalar-global` y `ys-instalar-global-bash`: escribir o copiar una skill, un agente o un comando en
    `~/.claude/` (Mac, Linux o Windows), o correr `colocar-build.mjs --global` o con tu carpeta personal como
    `--proyecto` (`~`, `$HOME`, `/Users/tu-usuario`). Lo que vive ahí aplica en todos tus proyectos y le gana a uno del
    proyecto con el mismo nombre. Por defecto todo va al `.claude/` de tu proyecto, y `colocar-build.mjs` se niega
    por su cuenta a usar tu carpeta personal, una que la contenga o `~/.claude` como proyecto sin `--global`.
  - `ys-lote-grande`: `leer-video.mjs` con `--max` o `--limite` mayor a 20 videos, o con `ARQ_SI=1` delante (la forma
    de saltarse el tope del script); en `--offline` y `--simular` no pregunta. Un lote así se come buena parte del tope
    gratis de Gemini (8 horas de YouTube al día) o empieza a costar. El script cuenta el lote por dentro y se detiene
    sin tu «sí» aunque la bandera no lo diga.
  - `ys-subir-video`: `subir-video.mjs` o la dirección de subida de Gemini. Tu archivo sale de tu computadora, queda
    hasta 48 horas en Google y en el nivel gratis Google puede usarlo para mejorar sus productos.
  - `ys-compartir-build`: `git push` (también `git -C <carpeta> push`, `--git-dir`, `--work-tree` o `-c`),
    `gh repo create`, `gh gist create` o volver público un repo. Ojo: pregunta en **cualquier** `git push` del proyecto, no solo en el de la build, porque una regla no puede saber qué lleva el
    commit. Antes de compartir, corre `revisar-licencias`.
  - `ys-youtube-api-escribe`: llamadas a la API de YouTube que cambian algo (`POST`, `PUT`, `PATCH`, `DELETE`, `-d`,
    `-F`, `-T` o un `Method-Override`). Aquí solo se leen listas y datos de videos.
  - `ys-composio-youtube-escribe`: acciones `YOUTUBE_*` de Composio que no son de lectura (`LIST`, `GET`, `SEARCH`,
    `FETCH`, `RETRIEVE`, `LOAD`).
  - `ys-pasarela-codigo`: `COMPOSIO_REMOTE_WORKBENCH` y `COMPOSIO_REMOTE_BASH_TOOL`, que corren código en otra máquina
    donde la guardia no ve qué pasa.

  Claude Code te muestra la pregunta y tú decides. Con `ARQ_SI=1` delante del comando, Claude dice que ya le diste tu
  «sí», pero la pregunta sale igual: esta guardia no bloquea por la variable.
- **Se niega** a esas mismas acciones cuando Claude corre sin supervisión: en modo `bypassPermissions` o `dontAsk`,
  con `claude -p` o con `ARQ_NO_INTERACTIVO=1`. Ahí no hay nadie para decir «sí», así que la respuesta es no.
- **Niega siempre**, aunque digas que sí, lo que va contra los Términos de YouTube y sus políticas de API:
  - `ys-descargadores` y `ys-descargadores-codigo`: correr, instalar o escribir código con yt-dlp, youtube-dl,
    ytdl-core, pytube, pytubefix, you-get o sus plugins de tokens (también con variables o `env`, `nohup` y `xargs`
    delante). En archivos `.md` o `.txt` se puede nombrarlos.
  - `ys-descargadores-nombre`: los mismos descargadores por otra vía (`pipx run`, `uv tool run`, `conda`, una imagen
    de `docker`, entre comillas o guardados en una variable). Buscarlos con `grep`, leer una nota `.md` o nombrarlos en
    un `git commit` pasa.
  - `ys-descargadores-generales`: gallery-dl, streamlink, lux, annie, svtplay-dl, N_m3u8DL o cobalt con un link de
    YouTube.
  - `ys-audio-de-youtube`: `ffmpeg` sobre un link de YouTube (separar el audio o el video está prohibido).
  - `ys-endpoints-internos` y `ys-endpoints-internos-codigo`: `timedtext`, `youtubei/v1`, `videoplayback`,
    youtube-transcript-api, youtubei.js e innertube.
  - `ys-paginas-youtube-web`: WebFetch a videos, canales, playlists, youtu.be, googlevideo o ytimg, también detrás de
    un proxy o un traductor. Los Términos y la ayuda de YouTube sí pasan, salvo que la dirección traiga `..` o
    `%2e%2e` para salirse de ellas.
  - `ys-paginas-youtube-bash`: `curl`, `wget`, `httpie`, `aria2c` o un programa que no es de este plugin (`node -e`,
    `python3 x.py`, `./x.sh`, `fetch`, `requests`) con un link de YouTube, aunque el link vaya en una variable. Los
    scripts del plugin que reciben links a propósito (`listar-canal.mjs`, `leer-video.mjs` y los demás) pasan.
    Nombrar a Gemini (`generativelanguage.googleapis.com`) en el mismo comando no exceptúa nada: curl acepta varias
    URL y `--next`. Para leer un video está `leer-video.mjs`.
  - `ys-paginas-youtube-codigo`: escribir código que pida páginas de YouTube (fetch, requests, urllib, axios, curl)
    o que traiga un link de youtube.com o youtu.be junto a un cliente HTTP. Usar la API oficial de Google
    (`googleapis.com`) en el mismo archivo no lo exceptúa: así no se cuela un plan B que raspe `captionTracks`. Las
    llamadas a `googleapis.com` no se tocan, y los links a los Términos y la ayuda (`/t/terms`, `/static?`,
    `/howyoutubeworks`) pasan. Si necesitas el link de cada video, `listar-canal.mjs` ya lo da en su campo `url`.
  - `ys-transcripciones-terceros` y `ys-transcripciones-terceros-mcp`: Supadata, youtubetranscript.com, downsub,
    savesubs, conectores de transcripciones y acciones `YOUTUBE_…TRANSCRIPT…` por cualquier conector.
  - `ys-cookies-navegador` y `ys-cookies-codigo`: `--cookies` o `--cookies-from-browser`, browser_cookie3, las bases
    de cookies de Chrome, Brave, Edge, Arc o Firefox, y cookies de sesión de Google (`SAPISID`, `__Secure-*PSID`,
    `LOGIN_INFO`) escritas con su valor en cualquier archivo.
  - `ys-descargador-por-mcp` y `ys-pagina-youtube-por-mcp`: scrapers, navegadores automáticos, conectores de descarga
    o de «fetch» y terminales remotas que corren descargadores o piden páginas de YouTube.
  - `ys-llave-literal` y `ys-llave-en-archivo`: una llave de Google (`AIza…`) escrita en un comando o en un archivo.
  - De la serie: `scraping-bash`, `scraping-mcp` y `scraping-codigo` (navegador automático sobre Instagram, YouTube,
    LinkedIn o Google Maps).
- **Protege tus llaves**: frena lecturas de `.env`, búsquedas amplias que lo incluirían y comandos que vuelcan el
  entorno (`env`, `printenv`, `echo $GEMINI_API_KEY`). Para saber si una llave existe, `empezar` usa
  `guardia.mjs --revisar GEMINI_API_KEY`, que contesta «sí» o «no» y nunca muestra el valor. Los scripts que usan llaves (`leer-video.mjs`, `subir-video.mjs`, `listar-canal.mjs` y
  `licencias.mjs`) toman la suya del entorno o, si no está ahí, del `.env` de la carpeta desde donde corren: leen solo
  esa línea, la mandan como header y nunca la imprimen.

Las reglas exactas de este plugin están en `scripts/guardia-reglas.json`. La prueba `tests/guardia.test.mjs` las
corre con casos que pasan, que piden «sí» y que se niegan.

## Qué no protege
- Lo que apruebas tú: si dices «sí», la acción pasa.
- Lo que una regla no puede ver: cuántos videos trae un archivo de lote (por eso `leer-video.mjs` cuenta por dentro),
  qué lleva un commit o si una regla de tu build exagera lo que dijo un creador (eso lo revisan `comprobar-citas` y el
  `verificador-de-fidelidad`).
- Las skills copiadas con `exportar` a un proyecto sin agente: ahí no corre la guardia. Si armaste tu agente con
  `empezar`, la guardia viaja en su carpeta (`.claude/hooks/`) y sigue cuidando sin el plugin.
- Sus propios archivos: la guardia no frena que Claude edite o borre `.claude/hooks/guardia.mjs` o sus reglas, ni que
  escriba en `.claude/settings.json` (por ejemplo para poner `bypassPermissions`). Lo que cuida eso es Claude Code, que
  te pregunta antes de tocar la carpeta `.claude/`, y el `settings.json` que arma `empezar`, que trae
  `disableBypassPermissionsMode`. Si ves una pregunta para cambiar esos archivos y no la pediste, di que no.
- Tu cuenta de Google, tu computadora o los servicios que conectes: restringe tu llave de Gemini a la API de Gemini,
  pon alertas de cobro y usa permisos mínimos en cada servicio.

## Versiones con soporte
Solo la última versión publicada recibe arreglos de seguridad. Actualiza con
`claude plugin update youtube-skill-architect@youtube-skill-architect`.
