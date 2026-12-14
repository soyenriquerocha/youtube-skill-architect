<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Conectores y llaves

Un conector (servidor MCP: un programa que le da a Claude herramientas para leer o hacer cosas en otro servicio) es
opcional. El agente funciona sin ninguno: los datos entran porque la persona los pega o exporta.

## Cómo entran los datos (en este orden de preferencia)
1. **Gemini por su API oficial, con la llave de la persona.** Le mandas el link público del video y te regresa cada
   idea con su segundo. No baja nada. Recomiéndalo si tiene (o quiere sacar) la llave gratis de AI Studio.
2. **Lo pega o exporta la persona.** La transcripción que copia de «Mostrar transcripción», o el archivo de
   subtítulos de sus propios videos desde YouTube Studio. Gratis y sin llaves; solo sirve si el video tiene
   subtítulos y el texto trae marcas de tiempo.
3. **YouTube Data API v3 con su llave**, solo para listar los videos de un canal o una playlist y leer su licencia.

No existe un conector (MCP) oficial de YouTube ni de la API de Gemini. Por eso aquí no hay `.mcp.json` por defecto:
todo va por scripts propios de las skills que leen la llave de la variable de entorno o, si no está, del `.env` de la
carpeta del proyecto (por eso los scripts leen el `.env` ellos mismos), y nunca la imprimen. Crear más
llaves en el mismo proyecto de Google no da más cupo: el límite es por proyecto.

Nunca: scraping (un robot que abre la página y copia datos), descargadores de videos, cookies de tu navegador ni
páginas que sacan transcripciones por fuera de la API oficial. Ni de YouTube ni de ningún otro sitio.

## Los conectores de skills desde YouTube
| Nombre | Qué lee o hace | ¿Escribe? | Tipo | URL oficial | Variable | De dónde sale la llave |
|---|---|---|---|---|---|---|
| **Gemini API · video por link** (recomendado) | Lee un video **público** por su link y devuelve ideas con su segundo; puede leer por tramos con inicio y fin | No; gasta el cupo de la persona (leer por link no se cobra mientras siga en vista previa y puede cambiar; tope gratis de 8 horas de YouTube al día) | script propio (`leer-video.mjs` de `leer-videos`) | https://aistudio.google.com/docs/video-understanding | `GEMINI_API_KEY` (opcional `GEMINI_MODELO`) | https://aistudio.google.com/apikey · restríngela a la API de Gemini, pon alertas de cobro y no la subas a git |
| **Gemini Files API** (videos propios) | Sube tu archivo (hasta 2 GB) para analizarlo; se borra a las 48 horas o al terminar | Sube a Google, no publica; espera tu «sí» (la guardia lo pregunta) | script propio (`subir-video.mjs` de `leer-videos`) | https://aistudio.google.com/docs/files | `GEMINI_API_KEY` | la misma |
| **Gemini Transcribe 1** (opcional, audio propio) | Transcripción con marca de tiempo por palabra; acepta español de LATAM (`es-419`) | No; sube tu audio con tu «sí» | script propio (`subir-video.mjs --audio`) | https://aistudio.google.com/docs/transcribe | `GEMINI_API_KEY` | la misma |
| **YouTube Data API v3** (recomendado para listar y licencias) | Videos de una playlist o de las subidas de un canal: duración, licencia, subtítulos, si fue directo, privacidad | No (llave simple, solo lectura; listar cuesta unas 2 unidades de 10,000 al día por cada 50 videos: la lista y sus detalles) | script propio (`listar-canal.mjs`, `licencias.mjs`) | https://developers.google.com/youtube/v3/getting-started | `YOUTUBE_API_KEY` | https://console.cloud.google.com/apis/credentials (crea un proyecto, habilita «YouTube Data API v3» y crea una llave de API) |
| **«Mostrar transcripción»** (sin llave) | El texto con marcas de tiempo que la persona copia y pega | No | texto pegado (`pegar-transcripcion`) | https://support.google.com/youtube/answer/15930243 | ninguna | No hay llave: en la descripción del video, «Mostrar transcripción», y copiar. Solo si el video tiene subtítulos |
| **Subtítulos de YouTube Studio** (videos propios) | El archivo de subtítulos de tus propios videos (el formato depende de lo que ofrezca Studio; el script entiende `.vtt` y `.srt`) | No | archivo (`pegar-transcripcion`) | https://support.google.com/youtube/answer/2734705 | ninguna | No hay llave: Studio → Subtítulos → Editar → Opciones → Descargar subtítulos |

Descartados, con su motivo:
- **Subtítulos por la API de YouTube** (`captions.download`): exige permiso de edición del video, OAuth y cuesta
  200 unidades. No sirve para videos de otros.
- **Composio · YouTube**: no es oficial de Google, comparte cupo y puede escribir en tu canal (editar playlists,
  subir o borrar subtítulos). Si la persona ya lo tiene conectado, la guardia frena sus escrituras.
- **Servicios de transcripciones de terceros** y páginas que «bajan subtítulos»: sacan el texto por fuera de la API
  oficial; es scraping indirecto y la guardia los niega.
- **Apify, descargadores y extensiones del navegador**: bajar videos va contra los Términos de YouTube; la guardia
  los niega.
- **Zernio**: sirve para publicar, no para leer maestros.

Si la persona insiste en conectar un MCP que no está en esta tabla, primero revisa que sea oficial del servicio o
que ella lo conecte con su cuenta, que no baje nada de YouTube, y escríbelo con las reglas de abajo.

## Cómo se escribe en `respuestas.json`
La clave `mcpServers` va igual que en `.mcp.json`. Reglas que el instalador comprueba por código:
- Cada servidor con `"type"` explícito: `"http"`, `"sse"` o `"stdio"`.
- `http`/`sse` con `"url"` que empieza con `https://`. `stdio` con `"command"`.
- Todo valor en `env` y `headers` lleva `${VARIABLE}`, nunca la llave escrita.
- Si algo en las respuestas parece una llave real, el instalador se niega.

```json
{
  "mcpServers": {
    "ejemplo-http": {
      "type": "http",
      "url": "https://mcp.ejemplo.com/mcp",
      "headers": { "Authorization": "Bearer ${EJEMPLO_API_KEY}" }
    },
    "ejemplo-local": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "paquete-oficial-del-servicio"],
      "env": { "EJEMPLO_TOKEN": "${EJEMPLO_TOKEN}" }
    }
  }
}
```
El instalador agrega a `env.example` cada variable que encuentra (vacía y comentada). La persona copia `env.example`
como `.env` y pone sus llaves ella misma, fuera del chat. Los scripts de las skills lo leen solos desde la carpeta del
proyecto.

## Lo que dices al ofrecer un conector
- Qué va a poder leer o hacer el agente, en una línea.
- Si puede escribir (publicar, mandar), que eso siempre espera su «sí» y la guardia lo frena si no.
- Cuánto cuesta, solo si lo sabes con fuente y fecha; si no, `s/d` (sin dato) y dónde consultarlo. Para Gemini,
  manda a https://aistudio.google.com/docs/pricing: los precios cambian por modelo.
- Dónde saca la llave (página oficial) y que la pone en `.env`, nunca en el chat.

## Si la persona pega una llave en el chat
No la repitas. Dile que la cambie en su servicio hoy mismo, que la nueva va solo en `.env`, y sigue sin usarla.
