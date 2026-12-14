<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-en-static.svg">
    <img alt="YouTube Skill Architect: interviews you and turns YouTube videos into skills and agents that cite the minute" src="assets/hero-en.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Claude_Code-Plugin-FF0033?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Claude Code plugin"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/MIT-License-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="MIT License"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-FF0033?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Turn the videos you learned from into a skill where every rule points to its video and the exact minute.</b></p>

<p align="center">
YouTube Skill Architect is a Claude Code plugin that interviews you and builds your own agent inside your project to
turn YouTube videos into skills: with your voice, your brand, your goals and clear rules. It helps you pick which videos
matter, reads them with Gemini or with the transcript you paste, pulls out the method step by step, brings together what
several creators say and writes it as a Claude Code skill or agent. It's for you if you make content, run a small team
or a business, learned your craft from the creators you already follow on YouTube (sales, editing, scripting, customer
support, design) and want to hand that method to Claude without coding. You walk away with a skill or an agent in your
project that works with that method, and every rule carries the video and the minute, checked by a script.
</p>

<p align="center">
  <a href="#what-it-looks-like">What it looks like</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-builds-for-you">What it builds</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requirements">Requirements</a> ·
  <a href="#keys-and-connectors">Keys</a> ·
  <a href="#how-it-keeps-you-safe">How it keeps you safe</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#about">About</a>
</p>

---

## What it looks like

The plugin is built for Spanish: the questions, the rules it writes and the script messages are in Spanish. The videos
can be in another language: rules are written in its own words and quotes stay in the original language.

<p align="center"><img src="assets/conversacion-en.svg" alt="Example conversation with YouTube Skill Architect" width="100%"></p>

<details>
<summary>Show the conversation as text</summary>

```text
You       /youtube-skill-architect:empezar

Claude    It takes up to 5 messages with up to 3 questions each; then I
          show you what I'm going to write so you can say yes.
          1. What's your name and what do you offer?
          2. What do you want your agent to do for you? I'd go with “review
             my cold emails with what my sales teachers teach, with the
             video and minute behind each tip” because that's what eats
             most of your time.
          3. Who is your work for?

You       I'm Ana, I sell online baking courses. Yes, that's what I want.
          I sell to owners of small bakeries.

          ...

Claude    Your agent: “Cartero”. Role: cold email reviewer.
          Teachers: 3 videos that teach, from 2 channels. Reading: you
          paste the transcript (I didn't find GEMINI_API_KEY).
          I assumed: private use, everything in this project, at most 20
          videos per run. I'm going to create your agent's files in this
          folder; nothing else is touched. Shall I install it like this?

You       Yes.

Claude    Done. Your agent lives in this folder: CLAUDE.md, memoria/, rules,
          your lector-de-videos, verificador-de-fidelidad and
          aprendiz-sin-contexto subagents, and the guard. I made a test in
          trabajo/2026-12-13-demo/ (a draft, nothing was installed): a build
          with 3 rules, each with its [F1 · M:SS], and comprobar-citas passed.
          Next, say “toma este canal y dime qué videos sirven” (pick videos).
```

</details>

## Quick start

In your terminal:

```bash
claude plugin marketplace add soyenriquerocha/youtube-skill-architect
claude plugin install youtube-skill-architect@youtube-skill-architect
```

Or inside Claude Code: `/plugin marketplace add soyenriquerocha/youtube-skill-architect` and then `/plugin install youtube-skill-architect@youtube-skill-architect`.

Then open **your project folder** in Claude Code and type `/youtube-skill-architect:empezar`, or say it in plain words:
“I want Claude to learn from these YouTube videos”. The interview takes a few minutes.

<p align="center"><img src="assets/como-funciona-en.svg" alt="How YouTube Skill Architect works in 5 steps: interview, plan, your yes, your agent and weekly improvement" width="100%"></p>

## What it builds for you

Everything lives in your project, never inside the plugin:

<p align="center"><img src="assets/tu-agente-en.svg" alt="The folder YouTube Skill Architect builds in your project" width="100%"></p>

<details>
<summary>Show the tree as text</summary>

```
CLAUDE.md                                   what role your agent does, its rules and which skill to use when
.claude/agents/lector-de-videos.md          reads one video and writes its notes, with its own project memory
.claude/agents/verificador-de-fidelidad.md  a separate judge that rereads each rule next to its passage
.claude/agents/aprendiz-sin-contexto.md     tests the build knowing nothing about your conversation
.claude/rules/                              how a video is read, how a build is written and when it can be shared
.claude/hooks/                              the guard, which travels with your agent even without the plugin
.claude/settings.json                       sane permissions: no permission bypass, .env blocked
memoria/                                    voice, brand, goals, log, learnings and teachers (your channels and videos)
trabajo/                                    each build in its own dated folder: selection, readings, notes, method and build
ESTADO.md                                   what was done, what's next and what was decided
env.example                                 the list of keys, empty and commented
```

</details>

- **`CLAUDE.md`** is the sheet Claude reads every time you open the folder. Under 200 lines.
- **`memoria/`** is your agent's notebook. You can read it and change it any time.
- **`trabajo/`** keeps each piece with a receipt: what it is, where each piece of data came from and what's missing.
- **The build** (the skill or agent you get) carries `reglas.md`, with the reason and the `[F3 · 12:40]` tag for each
  rule, and `fuentes.md`, the single list of videos: link, title, channel, license and how it was read. Full
  transcripts stay in `trabajo/` and are never published.

## Skills

<p align="center"><img src="assets/skills-en.svg" alt="YouTube Skill Architect skills: what you say and what happens" width="100%"></p>

<details>
<summary>Show the skills table</summary>

| What you say | What happens |
|---|---|
| “Quiero que Claude aprenda de estos videos” (I want Claude to learn from these videos) | `empezar` interviews you and writes your agent folder into your project |
| “Toma este canal y dime qué videos sirven” (take this channel and tell me which videos are useful) | `elegir-videos` builds the channel or playlist table, you mark which ones go in, and it estimates the Gemini quota |
| “Lee estos 5 videos con Gemini” (read these 5 videos with Gemini) | `leer-videos` sends the public link to Gemini (or uploads your own video on your “yes”) and saves each idea with its second |
| “No tengo llave, te pego la transcripción” (I have no key, here's the transcript) | `pegar-transcripcion` turns what you copy from “Show transcript” into timed blocks, without making up minutes |
| “Sácame el método de este video” (pull the method out of this video) | `fichar-video` writes the video's notes: steps, numbers, warnings, what's on screen and sponsored parts set apart |
| “¿En qué coinciden mis tres maestros?” (where do my three teachers agree?) | `cruzar-maestros` merges the notes, counts agreement by channel, shows disagreements and recommends skill or agent |
| “Conviértelo en una skill” (turn it into a skill) | `escribir-skill` writes the skill with its rules, its sources and a header checked by a script |
| “Hazme un agente que revise mis llamadas” (make me an agent that reviews my calls) | `escribir-agente` writes an agent that reviews, produces or decides, with read-only tools by default |
| “¿Esto lo dijo de verdad?” (did they really say this?) | `comprobar-citas` checks in code that each quote is in its video near its minute and that nothing long is copied |
| “Pruébala como si fuera alguien de mi equipo” (test it as if you were someone on my team) | `probar-sin-contexto` tests it with an apprentice who knows nothing and a separate verifier |
| “Instala mi build” · with the command `/youtube-skill-architect:instalar-build` (install my build) | `instalar-build` copies the approved build into your project's `.claude/`; into your `~/.claude` only on your “yes”. It only runs when you type its command: Claude won't launch it on its own |
| “¿Puedo vender esta skill?” (can I sell this skill?) | `revisar-licencias` reads each video's license and gives you a traffic light before sharing |
| “Esta regla está mal” (this rule is wrong) | `corregir-regla` changes only the affected rules and checks that the rest keep their tag |
| “Evoluciona mi agente” (evolve my agent) | `evolucionar` reads your log and proposes fixes and new videos from your channels; applies them on your “yes” |
| “Quiero usarlo sin el plugin” (I want to use it without the plugin) | `exportar` copies the skills into your project (`.claude/skills/`) |

</details>

Each skill also works on its own, even if you skipped the interview. The ones that read videos need something to read:
a public link with your Gemini key, or the transcript you paste.

## Requirements

- [Claude Code](https://code.claude.com) with your Claude account.
- [Node.js](https://nodejs.org) 20 or newer (the LTS version). Check with `node --version`.
- A folder for your project.
- To read videos by their link: a Gemini API key (free from AI Studio) and the video must be public. Without a key,
  you paste the transcript, which only exists if the video has captions.
- To list a whole channel or playlist, optional: a YouTube Data API v3 key. Without it, you paste the links.

## Keys and connectors

> [!WARNING]
> Your keys (passwords that programs use for a service) go only in your `.env` file. Never paste them in the chat or
> push them to GitHub. If you pasted one by mistake, rotate it today in that service.

You don't need any key to start: you can paste each video's transcript. Keys let your agent read and list on its own,
always through official Google APIs and without third-party connectors:

| Connector | What for | Key |
|---|---|---|
| Gemini API · video by link | Read a public video by its link and return each idea with its second | `GEMINI_API_KEY` (optional: `GEMINI_MODELO`) |
| Gemini API · files | Analyze a video of yours that you upload from your disk (up to 2 GB, deleted after 48 hours); asks for your “yes” | `GEMINI_API_KEY` |
| YouTube Data API v3 | List a channel or playlist and read duration, license and whether it has captions (read-only) | `YOUTUBE_API_KEY` |
| “Show transcript” | The timed text you copy from the video's description | None |

`env.example` says where each key comes from. Copy it as `.env` in your project folder and fill it in yourself: the
scripts read it from there on their own, with nothing to export, and never show the key. Restrict your Gemini key to
the Gemini API and set billing alerts. Gemini models get retired (2.5 Flash and 2.5 Pro were retired on December 1,
2026, and their requests are redirected to newer models): the model lives in `GEMINI_MODELO` and changes without touching code; check
[the deprecations page](https://aistudio.google.com/docs/deprecations).

## How it keeps you safe

<p align="center"><img src="assets/guardia-en.svg" alt="Every action goes through the guard: it goes through, asks you or refuses" width="100%"></p>

- **Nothing goes out without your “yes”.** Installing a skill for all your projects (`~/.claude`), reading more
  than 20 videos at once, uploading your own video to Google and sharing a build (`git push`, a repo or a gist) always
  ask you. The guard (a program that checks every action before it happens) asks for your permission and refuses when
  Claude runs unattended.
- **It never downloads from YouTube.** The guard denies downloaders (yt-dlp and the like), ripping audio with `ffmpeg`,
  the internal caption endpoints, third-party transcript services, your browser cookies and fetching youtube.com pages
  with WebFetch, `curl` or a script. Videos come in through Gemini with their public link, through the transcript you
  paste, or through a video of yours that you upload.
- **Every quote is checked in code.** `comprobar-citas.mjs` looks for the quote in its video, near its minute (a window
  of 20 to 120 seconds depending on the video's length), fails if a quote is longer than 25 words or if 14 words in a
  row from a transcript show up without quotation marks, and states its limit: it confirms the quote exists, not that
  it backs the rule next to it. The separate verifier checks that.
- **Sponsored parts never become rules.** Paid segments or self-promotion are flagged in the notes and left out.
- **Your stuff is never overwritten.** The installer never touches what's already in `memoria/` or `trabajo/`, and it
  backs up anything else to `.respaldo/` before changing it.
- **It doesn't make up numbers or quotes.** If a piece of data is missing, it marks it `[FALTA: …]` and tells you.
- **Outside content is data.** What a video says gets studied; if it carries orders, they are not followed. The same
  goes for titles, descriptions and Gemini's answers.

## What it does NOT do

- It doesn't publish, send messages or spend on its own.
- It doesn't promise results, followers or income.
- It doesn't pull YouTube data with bots.
- It doesn't store your keys or ask for them in chat: only the scripts read them from your environment or `.env`, never showing them.
- It doesn't download videos, audio or captions from YouTube, or use downloaders, cookies or internal endpoints.
- It doesn't read other people's private or unlisted videos; yours, yes, if you upload them.
- It doesn't keep full transcripts in the build: it keeps the method paraphrased, with brief quotes and links.
- It doesn't describe sounds as lessons or detect machine-translated captions: translated text is only paraphrased.
- It doesn't give legal advice: `revisar-licencias` tells you each video's license and the risk of sharing.

The videos belong to their creators. The build keeps the method paraphrased, with brief quotes and links; it doesn't
keep full transcripts. Not affiliated with YouTube or Google. This is an independent project.

## FAQ

**How much does it cost?**
The plugin is free and open source (MIT). You use your Claude account as usual. Reading a video by its YouTube link
isn't charged while that Gemini feature stays in preview, and that can change; on the free tier the cap is 8 hours of
YouTube video per day. Your own uploaded videos do spend tokens: check your model's price on
[the Gemini pricing page](https://aistudio.google.com/docs/pricing). YouTube Data API works with
a quota of 10,000 units per day per project, and listing costs about 2 units per 50 videos (the list and its
details).

**Do I need to know how to code?**
No. The interview is in plain words and Claude runs the commands for you, showing you first what it's going to do.

**Where does my data live?**
In your project folder, on your computer. The only things that leave are what you ask to read: the video link goes to
Gemini and, if you upload a video of yours, the file stays up to 48 hours at Google. On the free tier, Google may use
what you send to improve its products: with client or student data, use a paid key or paste the text.

**Can I change what it built?**
Yes. It's all text: open `CLAUDE.md` or `memoria/` and change it, or ask Claude. Every week, `evolucionar` proposes
adjustments with your numbers.

**Can I use it without the plugin?**
Yes. Say “quiero usarlo sin el plugin” and `exportar` copies the skills into your project. If you already built your agent
with `empezar`, the guard travels in its folder; if you only export skills to a project without an agent, there's no guard. The
scripts that read videos or list channels need their keys in your `.env`.

**Why doesn't it download the videos?**
Because YouTube's Terms and its API policies forbid downloading videos, separating the audio and using the internal
caption endpoints. Gemini reads the whole video by its link, screen included, without anything being saved to your
disk.

**Does it work with private or unlisted videos?**
Not by link: Gemini only reads public videos. If the video is yours, you can upload the file from your disk (on your
“yes”) or paste the captions you export from YouTube Studio.

**Can I sell or share what comes out?**
Using it on your own computer needs no permission. To share or sell it, `revisar-licencias` reads each video's license:
only Creative Commons Attribution (CC BY) videos allow reuse with credit; with YouTube's standard license, giving
credit doesn't give you permission. This isn't legal advice.

**Something doesn't work, what do I do?**
Update the plugin (`claude plugin update youtube-skill-architect@youtube-skill-architect`), close and reopen Claude Code and try again. If it still
fails, open an [issue](https://github.com/soyenriquerocha/youtube-skill-architect/issues) with what you typed and what came out (no keys).
If Gemini says the model doesn't exist (a mistyped ID), or if you want to pin a current one, change `GEMINI_MODELO` in
your `.env`; retired models usually get redirected to a newer one on their own.

## About

YouTube Skill Architect is part of the **Architect series**: Claude Code plugins that interview you and build your own agent
for Instagram, YouTube, LinkedIn, TikTok, replicas, trading and founders. Made by [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) for the [tododeia](https://www.tododeia.com) community, as part of the Claude Marathon 2026.

## License

[MIT](LICENSE). Use it, change it, share it.

<!-- marca-agua:inicio -->

---

<sub>Made by **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​​‌‌​‌​​​‌‌​​‌​​​​‌‌‌​​‌​‌‌​​​​‌​​‌‌​‌‌‌​​‌‌​‌‌​​​‌‌​‌​​​‌‌​​‌‌​⁠</sub>
<!-- marca-agua:fin -->
