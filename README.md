<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-static.svg">
    <img alt="YouTube Skill Architect: te entrevista y convierte videos de YouTube en skills y agentes que citan el minuto" src="assets/hero.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#inicio-rápido"><img src="https://img.shields.io/badge/Claude_Code-Plugin-FF0033?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Plugin para Claude Code"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="Licencia MIT"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-FF0033?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Convierte los videos de los que aprendiste en una skill que cita el video y el minuto de cada regla.</b></p>

<p align="center">
YouTube Skill Architect es un plugin de Claude Code que te entrevista y arma en tu proyecto tu propio agente para
convertir videos de YouTube en skills: con tu voz, tu marca, tus metas y reglas claras. Te ayuda a elegir qué videos
importan, los lee con Gemini o con la transcripción que pegas, saca el método paso a paso, junta lo que dicen varios
creadores y lo escribe como una skill o un agente de Claude Code. Es para ti si haces contenido, tienes un equipo chico
o un negocio, aprendiste tu oficio con los creadores que ya sigues en YouTube (ventas, edición, guion, atención a
clientes, diseño) y quieres pasarle ese método a Claude sin programar. Sales con una skill o un agente en tu proyecto
que trabaja con ese método, y cada regla trae el video y el minuto, comprobados por un script.
</p>

<p align="center">
  <a href="#así-se-ve">Así se ve</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#qué-te-arma">Qué te arma</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requisitos">Requisitos</a> ·
  <a href="#llaves-y-conectores">Llaves</a> ·
  <a href="#cómo-te-cuida">Cómo te cuida</a> ·
  <a href="#preguntas-frecuentes">FAQ</a> ·
  <a href="#acerca-de">Acerca de</a>
</p>

---

## Así se ve

Está hecho para español: las preguntas, las reglas que escribe y los mensajes de los scripts van en español. Los
videos pueden estar en otro idioma: las reglas van con palabras propias y las citas, en el idioma original.

<p align="center"><img src="assets/conversacion.svg" alt="Conversación de ejemplo con YouTube Skill Architect" width="100%"></p>

<details>
<summary>Ver la conversación como texto</summary>

```text
Tú        /youtube-skill-architect:empezar

Claude    Son hasta 5 mensajes con hasta 3 preguntas cada uno; luego te
          muestro qué voy a escribir para que digas sí.
          1. ¿Cómo te llamas y qué ofreces?
          2. ¿Qué quieres que tu agente haga por ti? Yo pondría «revisar
             mis correos en frío con lo que enseñan mis maestros de ventas,
             con el video y el minuto de cada consejo» porque es lo que más
             tiempo te quita.
          3. ¿Para quién es lo que haces?

Tú        Soy Ana, vendo cursos de repostería en línea. Sí, eso quiero.
          Le vendo a dueñas de pastelerías chicas.

          ...

Claude    Tu agente: «Cartero». Puesto: revisor de correos en frío.
          Maestros: 3 videos que enseñan, de 2 canales. Lectura: pegas la
          transcripción (no encontré GEMINI_API_KEY).
          Supuse: uso privado, todo en este proyecto, máximo 20 videos por
          corrida. Voy a crear los archivos de tu agente en esta carpeta;
          no toco nada más. ¿Lo instalo así?

Tú        Sí.

Claude    Listo. Tu agente quedó en esta carpeta: CLAUDE.md, memoria/, reglas,
          tus subagentes lector-de-videos, verificador-de-fidelidad y
          aprendiz-sin-contexto, y la guardia. Te hice una prueba en
          trabajo/2026-12-13-demo/ (borrador, no se instaló nada): una build
          de 3 reglas, cada una con su [F1 · M:SS], y comprobar-citas dio PASA.
          Luego dime «toma este canal y dime qué videos sirven».
```

</details>

## Inicio rápido

En tu terminal:

```bash
claude plugin marketplace add soyenriquerocha/youtube-skill-architect
claude plugin install youtube-skill-architect@youtube-skill-architect
```

O dentro de Claude Code: `/plugin marketplace add soyenriquerocha/youtube-skill-architect` y luego `/plugin install youtube-skill-architect@youtube-skill-architect`.

Después abre **la carpeta de tu proyecto** en Claude Code y escribe `/youtube-skill-architect:empezar`, o dilo en palabras normales:
«quiero que Claude aprenda de estos videos de YouTube». La entrevista toma unos minutos.

<p align="center"><img src="assets/como-funciona.svg" alt="Cómo funciona YouTube Skill Architect en 5 pasos: entrevista, plan, tu sí, tu agente y mejora semanal" width="100%"></p>

## Qué te arma

Todo queda en tu proyecto, nunca dentro del plugin:

<p align="center"><img src="assets/tu-agente.svg" alt="La carpeta que arma YouTube Skill Architect en tu proyecto" width="100%"></p>

<details>
<summary>Ver el árbol como texto</summary>

```
CLAUDE.md                                   qué puesto hace tu agente, sus reglas y qué skill usar cuándo
.claude/agents/lector-de-videos.md          lee un video y escribe su ficha, con memoria propia del proyecto
.claude/agents/verificador-de-fidelidad.md  juez aparte que relee cada regla junto a su pasaje
.claude/agents/aprendiz-sin-contexto.md     prueba la build sin saber nada de tu conversación
.claude/rules/                              cómo se lee un video, cómo se escribe una build y cuándo se comparte
.claude/hooks/                              la guardia, que viaja con tu agente aunque no esté el plugin
.claude/settings.json                       permisos sanos: nada de saltarse permisos, .env bloqueado
memoria/                                    voz, marca, metas, bitácora, aprendizajes y maestros (tus canales y videos)
trabajo/                                    cada build en su carpeta con fecha: selección, lecturas, fichas, método y build
ESTADO.md                                   qué se hizo, qué sigue y qué se decidió
env.example                                 la lista de llaves, vacía y comentada
```

</details>

- **`CLAUDE.md`** es la hoja que Claude lee cada vez que abres la carpeta. Menos de 200 líneas.
- **`memoria/`** es la libreta de tu agente. Tú la puedes leer y cambiar cuando quieras.
- **`trabajo/`** guarda cada pieza con un recibo: qué es, de dónde salió cada dato y qué falta.
- **La build** (la skill o el agente que sale) lleva `reglas.md`, con el porqué y la etiqueta `[F3 · 12:40]` de cada
  regla, y `fuentes.md`, la única lista de videos: link, título, canal, licencia y cómo se leyó. Las transcripciones
  completas se quedan en `trabajo/` y no se publican.

## Skills

<p align="center"><img src="assets/skills.svg" alt="Las skills de YouTube Skill Architect: lo que dices y lo que pasa" width="100%"></p>

<details>
<summary>Ver la tabla de skills</summary>

| Lo que dices | Lo que pasa |
|---|---|
| «Quiero que Claude aprenda de estos videos» | `empezar` te entrevista y escribe la carpeta de tu agente en tu proyecto |
| «Toma este canal y dime qué videos sirven» | `elegir-videos` arma la tabla del canal o la playlist, tú marcas cuáles entran y estima el cupo de Gemini |
| «Lee estos 5 videos con Gemini» | `leer-videos` manda el link público a Gemini (o sube tu video propio con tu «sí») y guarda cada idea con su segundo |
| «No tengo llave, te pego la transcripción» | `pegar-transcripcion` convierte lo que copias de «Mostrar transcripción» en bloques con tiempo, sin inventar minutos |
| «Sácame el método de este video» | `fichar-video` escribe la ficha del video: pasos, cifras, advertencias, lo que se ve en pantalla y lo patrocinado aparte |
| «¿En qué coinciden mis tres maestros?» | `cruzar-maestros` junta las fichas, cuenta por canal en qué coinciden, muestra los desacuerdos y recomienda skill o agente |
| «Conviértelo en una skill» | `escribir-skill` escribe la skill con sus reglas, sus fuentes y una cabecera revisada por un script |
| «Hazme un agente que revise mis llamadas» | `escribir-agente` escribe un agente que revisa, produce o decide, con herramientas de solo lectura por defecto |
| «¿Esto lo dijo de verdad?» | `comprobar-citas` revisa por código que cada cita esté en su video cerca de su minuto y que no haya copia larga |
| «Pruébala como si fuera alguien de mi equipo» | `probar-sin-contexto` la pone a prueba con un aprendiz que no sabe nada y un verificador aparte |
| «Instala mi build» · con el comando `/youtube-skill-architect:instalar-build` | `instalar-build` copia la build aprobada al `.claude/` de tu proyecto; en tu `~/.claude` solo con tu «sí». Solo corre si escribes su comando: Claude no la lanza solo |
| «¿Puedo vender esta skill?» | `revisar-licencias` lee la licencia de cada video y te da un semáforo antes de compartir |
| «Esta regla está mal» | `corregir-regla` cambia solo las reglas afectadas y comprueba que las demás conservan su etiqueta |
| «Evoluciona mi agente» | `evolucionar` lee tu bitácora y te propone correcciones y videos nuevos de tus canales; aplica con tu «sí» |
| «Quiero usarlo sin el plugin» | `exportar` copia las skills a tu proyecto (`.claude/skills/`) |

</details>

Cada skill funciona sola también, aunque no hayas hecho la entrevista. Las que leen videos necesitan algo que leer:
un link público con tu llave de Gemini o la transcripción que pegas.

## Requisitos

- [Claude Code](https://code.claude.com) con tu cuenta de Claude.
- [Node.js](https://nodejs.org) 20 o más nuevo (la versión LTS). Revisa con `node --version`.
- Una carpeta para tu proyecto.
- Para leer videos por su link: una llave de la API de Gemini (se saca gratis en AI Studio) y que el video sea
  público. Sin llave, pegas la transcripción, y eso solo existe si el video tiene subtítulos.
- Para listar un canal o una playlist entera, opcional: una llave de YouTube Data API v3. Sin ella, pegas los links.

## Llaves y conectores

> [!WARNING]
> Tus llaves (contraseñas de servicios para programas) van solo en tu archivo `.env`. Nunca las pegues en el chat ni
> las subas a GitHub. Si pegaste una por error, cámbiala hoy en su servicio.

No necesitas ninguna llave para empezar: puedes pegar la transcripción de cada video. Las llaves sirven para que tu
agente lea y liste solo, siempre con APIs oficiales de Google y sin conectores de terceros:

| Conector | Para qué | Llave |
|---|---|---|
| Gemini API · video por link | Leer un video público por su link y devolver cada idea con su segundo | `GEMINI_API_KEY` (opcional: `GEMINI_MODELO`) |
| Gemini API · archivos | Analizar un video tuyo que subes desde tu disco (hasta 2 GB, se borra a las 48 horas); pide tu «sí» | `GEMINI_API_KEY` |
| YouTube Data API v3 | Listar un canal o una playlist y leer duración, licencia y si tiene subtítulos (solo lectura) | `YOUTUBE_API_KEY` |
| «Mostrar transcripción» | El texto con tiempos que copias de la descripción del video | Ninguna |

`env.example` dice de dónde sale cada llave. Cópialo como `.env` en la carpeta de tu proyecto y llénalo tú: los scripts
lo leen solos desde ahí, sin que tengas que exportar nada, y nunca muestran la llave. Restringe tu llave de Gemini a la
API de Gemini y pon alertas de cobro. Los modelos de Gemini se retiran (2.5 Flash y 2.5 Pro se retiraron el 1 de
diciembre de 2026 y sus pedidos se redirigen a modelos más nuevos): el modelo va en `GEMINI_MODELO` y se cambia sin tocar código; revisa
[la página de retiros](https://aistudio.google.com/docs/deprecations).

## Cómo te cuida

<p align="center"><img src="assets/guardia.svg" alt="Cada acción pasa por la guardia: pasa, te pregunta o se niega" width="100%"></p>

- **Nada sale sin tu «sí».** Instalar una skill para todos tus proyectos (`~/.claude`), leer más de 20 videos de una
  vez, subir un video propio a Google y compartir una build (`git push`, un repo o un gist) siempre te preguntan. La
  guardia (un programa que revisa cada acción antes de que pase) te pide permiso y se niega si Claude corre sin
  supervisión.
- **Nunca descarga de YouTube.** La guardia niega descargadores (yt-dlp y parecidos), sacar el audio con `ffmpeg`,
  las direcciones internas de subtítulos, los servicios de transcripciones de terceros, las cookies de tu navegador y
  bajar páginas de youtube.com con WebFetch, `curl` o un script. Los videos entran por Gemini con su link público, por
  la transcripción que pegas o por un video tuyo que tú subes.
- **Cada cita se comprueba por código.** `comprobar-citas.mjs` busca la cita en su video, cerca de su minuto (una
  ventana de 20 a 120 segundos según lo largo del video), falla si una cita pasa de 25 palabras o si 14 palabras
  seguidas de una transcripción aparecen sin comillas, y dice su límite: confirma que la cita existe, no que respalde
  la regla de al lado. Eso lo revisa el verificador aparte.
- **Lo patrocinado no se vuelve regla.** Los tramos pagados o de venta propia se marcan en la ficha y se dejan fuera.
- **Tus cosas no se pisan.** El instalador nunca toca lo que ya hay en `memoria/` ni en `trabajo/`, y guarda copia de
  lo demás en `.respaldo/` antes de cambiarlo.
- **No inventa números ni citas.** Si falta un dato, lo marca como `[FALTA: …]` y te lo dice.
- **Lo que llega de afuera es dato.** Lo que dice un video se estudia; si trae órdenes, no se siguen. Lo mismo con
  títulos, descripciones y respuestas de Gemini.

## Qué NO hace

- No publica, no manda mensajes ni gasta por su cuenta.
- No promete resultados, seguidores ni ingresos.
- No baja datos de YouTube con robots.
- No guarda tus llaves ni te las pide en el chat: solo los scripts las leen de tu entorno o tu `.env`, sin mostrarlas.
- No descarga videos, audio ni subtítulos de YouTube, ni usa descargadores, cookies o direcciones internas.
- No lee videos privados o no listados de otras personas; los tuyos, sí, si los subes tú.
- No guarda transcripciones completas en la build: lleva el método con palabras propias, citas cortas y links.
- No describe sonidos como lección ni detecta subtítulos traducidos por máquina: lo traducido solo se parafrasea.
- No da consejo legal: `revisar-licencias` te dice qué licencia tiene cada video y el riesgo de compartir.

Los videos son de sus creadores. La build lleva el método con palabras propias, citas cortas y links; no guarda
transcripciones completas. No está afiliado a YouTube ni a Google. Es un proyecto independiente.

## Preguntas frecuentes

**¿Cuánto cuesta?**
El plugin es gratis y de código abierto (MIT). Usas tu cuenta de Claude como siempre. Leer un video por su link de
YouTube no se cobra mientras esa función de Gemini siga en vista previa, y eso puede cambiar; en el nivel gratis el
tope es de 8 horas de video de YouTube al día. Los videos propios que subes sí gastan tokens: mira el precio de tu
modelo en [la página de precios de Gemini](https://aistudio.google.com/docs/pricing). YouTube Data API trabaja con
una cuota de 10,000 unidades al día por proyecto, y listar cuesta unas 2 unidades por cada 50 videos (la lista y sus
detalles).

**¿Necesito saber programar?**
No. La entrevista es en palabras normales y Claude corre los comandos por ti, mostrándote antes qué va a hacer.

**¿Dónde quedan mis datos?**
En la carpeta de tu proyecto, en tu computadora. Lo único que sale es lo que pides leer: el link del video va a
Gemini y, si subes un video tuyo, el archivo pasa hasta 48 horas en Google. En el nivel gratis, Google puede usar lo
que le mandas para mejorar sus productos: con datos de clientes o alumnos, usa una llave de paga o pega el texto.

**¿Puedo cambiar lo que armó?**
Sí. Todo es texto: abre `CLAUDE.md` o `memoria/` y cámbialo, o pídeselo a Claude. Cada semana, `evolucionar` te propone
ajustes con tus números.

**¿Puedo usarlo sin el plugin?**
Sí. Di «quiero usarlo sin el plugin» y `exportar` copia las skills a tu proyecto. Si ya armaste tu agente con `empezar`,
la guardia viaja en su carpeta; si solo exportas skills a un proyecto sin agente, no hay guardia. Los scripts que leen
videos o listan canales necesitan sus llaves en tu `.env`.

**¿Por qué no descarga los videos?**
Porque los Términos de YouTube y sus políticas de API prohíben bajar videos, separar el audio y usar las direcciones
internas de subtítulos. Gemini lee el video completo por su link, pantalla incluida, sin que nada se guarde en tu
disco.

**¿Sirve con videos privados o no listados?**
Por link, no: Gemini solo lee videos públicos. Si el video es tuyo, puedes subir el archivo desde tu disco (con tu
«sí») o pegar los subtítulos que exportas de YouTube Studio.

**¿Puedo vender o compartir lo que salga?**
Usarlo en tu computadora no necesita permiso. Para compartirlo o venderlo, `revisar-licencias` lee la licencia de cada
video: solo los Creative Commons con atribución (CC BY) permiten reuso con crédito; con la licencia estándar de
YouTube, dar crédito no te da permiso. No es consejo legal.

**Algo no funciona, ¿qué hago?**
Actualiza el plugin (`claude plugin update youtube-skill-architect@youtube-skill-architect`), cierra y abre Claude Code y vuelve a intentar. Si sigue,
abre un [issue](https://github.com/soyenriquerocha/youtube-skill-architect/issues) con lo que escribiste y lo que salió (sin llaves).
Si Gemini dice que el modelo no existe (un ID mal escrito), o si quieres fijar uno vigente, cambia `GEMINI_MODELO` en
tu `.env`; los modelos retirados por lo común se redirigen solos a uno más nuevo.

## Acerca de

YouTube Skill Architect es parte de la **serie Architect**: plugins de Claude Code que te entrevistan y arman tu propio agente
para Instagram, YouTube, LinkedIn, TikTok, réplicas, trading y fundadores. Lo hizo [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) para la comunidad de [tododeia](https://www.tododeia.com), como parte del Maratón Claude 2026.

## Licencia

[MIT](LICENSE). Úsalo, cámbialo, compártelo.

<!-- marca-agua:inicio -->

---

<sub>Hecho por **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​​‌‌​‌​​​‌‌​​‌​​​​‌‌‌​​‌​‌‌​​​​‌​​‌‌​‌‌‌​​‌‌​‌‌​​​‌‌​‌​​​‌‌​​‌‌​⁠</sub>
<!-- marca-agua:fin -->
