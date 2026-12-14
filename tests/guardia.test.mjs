// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de la guardia de YouTube Skill Architect. Sin red.
// Parte 1: lo genérico de la serie (llaves, --revisar, «pedir» y «negar», modos sin persona, entradas raras).
// Parte 2: las copias byte a byte (molde → scripts/ → plantilla-agente/.claude/hooks/).
// Parte 3: las reglas de skills desde YouTube (plano §4): qué pasa, qué pide «sí» y qué se niega siempre.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const GUARDIA = path.join(RAIZ, "scripts", "guardia.mjs");
const { decidir, cargarReglas, revisarLlaves, RE_REVISAR } = await import(GUARDIA);

const REGLAS = cargarReglas(path.join(RAIZ, "scripts", "guardia-reglas.json"));
// Un entorno limpio: así las pruebas no dependen de si corren dentro de `claude -p`.
const ENV = {};
const d = (entrada) => decidir(entrada, { reglas: REGLAS, env: ENV });
const bash = (command, extra = {}) => d({ tool_name: "Bash", tool_input: { command }, ...extra });
const mcp = (tool_name, tool_input = {}, extra = {}) => d({ tool_name, tool_input, ...extra });

/** Corre la guardia como hook de verdad (proceso aparte, entrada por stdin). */
function hook(entrada, env = {}) {
  const limpio = { ...process.env, ...env };
  delete limpio.CLAUDE_CODE_ENTRYPOINT;
  if (!("ARQ_NO_INTERACTIVO" in env)) delete limpio.ARQ_NO_INTERACTIVO;
  const r = spawnSync(process.execPath, [GUARDIA], { input: typeof entrada === "string" ? entrada : JSON.stringify(entrada), encoding: "utf8", env: limpio });
  let json = null;
  try { json = r.stdout ? JSON.parse(r.stdout) : null; } catch { /* sin JSON */ }
  return { ...r, json };
}

test("las reglas por defecto cargan sin errores", () => {
  assert.deepEqual(REGLAS.errores, []);
  assert.equal(REGLAS.variable_si, "ARQ_SI");
  assert.ok(REGLAS.pedir_si.length >= 8);
  assert.ok(REGLAS.negar_siempre.length >= 3);
});

test("llaves: leer el .env se bloquea (Read, Bash, Grep, Glob, Write)", () => {
  assert.equal(d({ tool_name: "Read", tool_input: { file_path: "/p/.env" } }).decision, "bloquea");
  assert.equal(d({ tool_name: "Read", tool_input: { file_path: "/p/.env.local" } }).decision, "bloquea");
  assert.equal(d({ tool_name: "Read", tool_input: { file_path: "/p/env.example" } }).decision, "pasa");
  assert.equal(d({ tool_name: "Read", tool_input: { file_path: "/p/.env.example" } }).decision, "pasa");
  assert.equal(d({ tool_name: "Read", tool_input: { file_path: "/home/x/.ssh/id_rsa" } }).decision, "bloquea");
  for (const c of ["cat .env", "head -n 3 ./.env", "cat .e'n'v", "cat .en?", "printenv", "env", "export", "echo $OPENAI_API_KEY",
    "python3 -c 'import os; print(os.environ)'", "node -e \"console.log(process.env)\"", "grep -rn OPENAI .", "grep ZERNIO_API_KEY -r .",
    "find . -type f | xargs cat", "docker inspect web", "railway variables", "fly secrets list"])
    assert.equal(bash(c).decision, "bloquea", c);
  for (const c of ["ls -la", "git status", "cp -n env.example .env", "echo '.env*' >> .gitignore", "node scripts/x.mjs --json", "grep -n hola README.md"])
    assert.equal(bash(c).decision, "pasa", c);
  assert.equal(d({ tool_name: "Glob", tool_input: { pattern: "**/.env*" } }).decision, "bloquea");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "/p/.env", content: "A=1" } }).decision, "bloquea");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "/p/x.mjs", content: "fs.readFileSync('.env')" } }).decision, "bloquea");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "/p/x.mjs", content: "const k = process.env.API_KEY;" } }).decision, "pasa");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "/p/README.md", content: "Copia env.example a .env" } }).decision, "pasa");
});

test("llaves como hook: sale con 2 y lo explica en stderr", () => {
  const r = hook({ tool_name: "Read", tool_input: { file_path: "/p/.env" } });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /No leas el \.env/);
  assert.match(r.stderr, /--revisar/);
});

test("--revisar dice sí o no sin imprimir el valor, y es el único atajo aceptado", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guardia-"));
  try {
    fs.writeFileSync(path.join(dir, ".env"), "MI_LLAVE=valor-secreto-123\nVACIA=\n");
    const correr = (...args) => {
      const env = { ...process.env };
      delete env.MI_LLAVE; delete env.VACIA; delete env.NO_EXISTE;
      return spawnSync(process.execPath, [GUARDIA, "--revisar", ...args], { cwd: dir, encoding: "utf8", env });
    };
    const si = correr("MI_LLAVE");
    assert.equal(si.status, 0);
    assert.match(si.stdout, /^sí: MI_LLAVE/);
    assert.doesNotMatch(si.stdout + si.stderr, /valor-secreto-123/);
    const vacia = correr("VACIA");
    assert.equal(vacia.status, 1);
    assert.match(vacia.stdout, /^no: falta VACIA/);
    assert.equal(correr("NO_EXISTE").status, 1);
    assert.equal(correr("minusculas").status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.ok(RE_REVISAR.test('node "${CLAUDE_PLUGIN_ROOT}/scripts/guardia.mjs" --revisar OPENAI_API_KEY'));
  assert.equal(bash('node "${CLAUDE_PLUGIN_ROOT}/scripts/guardia.mjs" --revisar OPENAI_API_KEY').decision, "pasa");
  // Pegarle algo detrás ya no es el atajo.
  assert.equal(bash('node "${CLAUDE_PLUGIN_ROOT}/scripts/guardia.mjs" --revisar X; cat .env').decision, "bloquea");
});

test("--revisar con la copia del proyecto (.claude/hooks/): el atajo la acepta y el mensaje la nombra", () => {
  for (const ok of [
    'node "$CLAUDE_PROJECT_DIR/.claude/hooks/guardia.mjs" --revisar ZERNIO_API_KEY',
    'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guardia.mjs" --revisar ZERNIO_API_KEY',
    'node "/Users/ana/Mi agente/.claude/hooks/guardia.mjs" --revisar ZERNIO_API_KEY',
  ]) {
    assert.ok(RE_REVISAR.test(ok), ok);
    assert.equal(bash(ok).decision, "pasa", ok);
  }
  for (const mal of [
    'node "$CLAUDE_PROJECT_DIR/.claude/hooks/guardia.mjs" --revisar X; cat .env',
    'node "$HOME/.claude/hooks/guardia.mjs" --revisar X',
    'node "/p/../.claude/hooks/guardia.mjs" --revisar X',
    'node "/p/.claude/otra/guardia.mjs" --revisar X',
  ]) assert.ok(!RE_REVISAR.test(mal), mal);
  // La copia que vive en <proyecto>/.claude/hooks/ recomienda su propia ruta, no ${CLAUDE_PLUGIN_ROOT}.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guardia-proyecto-"));
  try {
    const hooks = path.join(dir, ".claude", "hooks");
    fs.mkdirSync(hooks, { recursive: true });
    fs.copyFileSync(GUARDIA, path.join(hooks, "guardia.mjs"));
    fs.copyFileSync(path.join(RAIZ, "scripts", "guardia-reglas.json"), path.join(hooks, "guardia-reglas.json"));
    const env = { ...process.env };
    delete env.CLAUDE_CODE_ENTRYPOINT;
    delete env.ARQ_NO_INTERACTIVO;
    const r = spawnSync(process.execPath, [path.join(hooks, "guardia.mjs")], { input: JSON.stringify({ tool_name: "Read", tool_input: { file_path: "/p/.env" } }), encoding: "utf8", env });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /\.claude\/hooks\/guardia\.mjs" --revisar NOMBRE/);
    assert.doesNotMatch(r.stderr, /CLAUDE_PLUGIN_ROOT/);
    const sugerido = r.stderr.match(/node "[^"]+" --revisar NOMBRE/)[0].replace("NOMBRE", "ZERNIO_API_KEY");
    assert.ok(RE_REVISAR.test(sugerido), sugerido);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("pedir_si: desplegar y publicar piden aprobación (ask)", () => {
  for (const c of ["vercel", "vercel --prod", "npx vercel deploy", "railway up --detach", "fly deploy", "netlify deploy --prod",
    "gh release create v1.0.0", "npm publish", "pnpm publish --access public", "docker push yo/app:1", "docker buildx build --push -t yo/app .",
    "cd web && vercel --prod", "ARQ_SI=1 vercel --prod"])
    assert.equal(bash(c).decision, "pide", c);
  // «git push» aquí pide «sí» (regla ys-compartir-build, más abajo), así que no va en la lista de lo que pasa.
  for (const c of ["vercel whoami", "vercel dev", "railway status", "fly status", "npm install", "npm run build", "docker build -t app .", "gh pr create"])
    assert.equal(bash(c).decision, "pasa", c);
  // El aviso cambia según Claude marcó o no la variable del sí.
  assert.match(bash("ARQ_SI=1 npm publish").motivo, /marcó ARQ_SI=1/);
  assert.match(bash("npm publish").motivo, /no marcó ARQ_SI=1/);
});

test("pedir_si: herramientas MCP que publican, mandan o piden (ask); las de lectura pasan", () => {
  for (const n of ["mcp__zernio__posts_create", "mcp__zernio__posts_publish_now", "mcp__zernio__messages_send_inbox_message", "mcp__zernio__comments_reply_to_inbox_post",
    "mcp__gmail__send_message", "mcp__meta__ads_create_campaign", "mcp__tienda__create_order", "mcp__forms__submit", "mcp__shop__theme_publish"])
    assert.equal(mcp(n).decision, "pide", n);
  for (const n of ["mcp__zernio__posts_list", "mcp__zernio__messages_list_inbox_conversations", "mcp__tienda__list_orders", "mcp__gmail__get_message",
    "mcp__gmail__create_draft", "mcp__meta__ads_get_ad_entities", "mcp__x__reorder_columns", "mcp__zernio__validate_post"])
    assert.equal(mcp(n, { texto: "send publish order" }).decision, "pasa", n);
});

test("pedir_si: activar o crear anuncios, reenviar y pagar por MCP también piden «sí»", () => {
  for (const n of ["mcp__claude_ai_Meta__ads_activate_entity", "mcp__claude_ai_Meta__ads_create_ad", "mcp__claude_ai_Meta__ads_create_ad_set",
    "mcp__claude_ai_Meta__ads_boost_ig_post", "mcp__gmail__forward", "mcp__banco__pay_invoice"])
    assert.equal(mcp(n).decision, "pide", n);
  for (const n of ["mcp__claude_ai_Meta__ads_get_ad_preview", "mcp__x__payment_status", "mcp__x__get_transfer"])
    assert.equal(mcp(n).decision, "pasa", n);
});

test("llaves: MultiEdit sobre el .env se bloquea y hooks.json lo incluye en el matcher", () => {
  assert.ok(revisarLlaves({ tool_name: "MultiEdit", tool_input: { file_path: "/p/.env", edits: [{ old_string: "a", new_string: "b" }] } }));
  assert.ok(revisarLlaves({ tool_name: "MultiEdit", tool_input: { file_path: "/p/leer.mjs", edits: [{ old_string: "a", new_string: "fs.readFileSync('.env')" }] } }));
  const hooks = JSON.parse(fs.readFileSync(path.join(RAIZ, "hooks", "hooks.json"), "utf8"));
  const matcher = new RegExp(`^(?:${hooks.hooks.PreToolUse[0].matcher})$`);
  for (const t of ["Bash", "Read", "Grep", "Glob", "Write", "Edit", "MultiEdit", "NotebookEdit", "WebFetch", "mcp__zernio__posts_create"]) assert.ok(matcher.test(t), t);
});

test("pedir_si como hook: imprime permissionDecision «ask» con el motivo en español", () => {
  const r = hook({ tool_name: "Bash", tool_input: { command: "vercel --prod" }, permission_mode: "default" });
  assert.equal(r.status, 0);
  assert.equal(r.json?.hookSpecificOutput?.hookEventName, "PreToolUse");
  assert.equal(r.json?.hookSpecificOutput?.permissionDecision, "ask");
  assert.match(r.json?.hookSpecificOutput?.permissionDecisionReason, /Vercel publica tu sitio/);
});

test("modo sin persona: bypassPermissions, dontAsk y claude -p niegan en vez de preguntar", () => {
  for (const modo of ["bypassPermissions", "dontAsk"]) {
    const r = bash("npm publish", { permission_mode: modo });
    assert.equal(r.decision, "niega", modo);
    assert.match(r.motivo, new RegExp(modo));
    assert.equal(mcp("mcp__zernio__posts_create", {}, { permission_mode: modo }).decision, "niega");
  }
  assert.equal(bash("npm publish", { permission_mode: "acceptEdits" }).decision, "pide");
  assert.equal(decidir({ tool_name: "Bash", tool_input: { command: "npm publish" } }, { reglas: REGLAS, env: { CLAUDE_CODE_ENTRYPOINT: "sdk-cli" } }).decision, "niega");
  assert.equal(decidir({ tool_name: "Bash", tool_input: { command: "npm publish" } }, { reglas: REGLAS, env: { ARQ_NO_INTERACTIVO: "1" } }).decision, "niega");
  // Como hook: JSON con «deny».
  const r = hook({ tool_name: "Bash", tool_input: { command: "fly deploy" }, permission_mode: "bypassPermissions" });
  assert.equal(r.status, 0);
  assert.equal(r.json?.hookSpecificOutput?.permissionDecision, "deny");
  assert.match(r.json?.hookSpecificOutput?.permissionDecisionReason, /aprobación de una persona/);
  // Lo que no tiene reglas sigue pasando en bypass.
  assert.equal(bash("ls", { permission_mode: "bypassPermissions" }).decision, "pasa");
});

test("negar_siempre: automatizar un navegador sobre Instagram, YouTube, LinkedIn o Maps se niega (ToS)", () => {
  for (const c of ["npx playwright open https://www.instagram.com/alguien/", "node -e \"require('puppeteer')\" https://youtube.com/@canal",
    "chrome --headless --dump-dom https://www.linkedin.com/in/x", "curl -b cookies.txt https://www.instagram.com/api/v1/users/",
    "curl --cookie 'sessionid=1' https://www.linkedin.com/feed/", "python3 scrap.py --selenium https://maps.google.com/?q=cafe"]) {
    const r = bash(c);
    assert.equal(r.decision, "niega", c);
    // Sobre YouTube, la regla propia ys-paginas-youtube-bash gana antes con su motivo (también niega).
    assert.match(r.motivo, /Términos de Servicio|es scraping/);
  }
  // Aunque la persona esté delante y diga que sí: se niega igual.
  assert.equal(bash("ARQ_SI=1 npx playwright open https://instagram.com", { permission_mode: "default" }).decision, "niega");
  // Una URL sola, o playwright sobre otro sitio, no es scraping.
  // «curl -I https://www.youtube.com» aquí se niega (ys-paginas-youtube-bash), así que no va en esta lista.
  for (const c of ["npx playwright test", "npx playwright open http://localhost:3000", "echo https://linkedin.com/in/yo"])
    assert.equal(bash(c).decision, "pasa", c);
  assert.equal(mcp("mcp__playwright__browser_navigate", { url: "https://www.instagram.com/x" }).decision, "niega");
  assert.equal(mcp("mcp__playwright__browser_navigate", { url: "http://localhost:3000" }).decision, "pasa");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "/p/scrap.mjs", content: "import { chromium } from 'playwright';\nawait page.goto('https://www.instagram.com/x');" } }).decision, "niega");
  assert.equal(d({ tool_name: "Write", tool_input: { file_path: "/p/README.md", content: "No usamos playwright sobre instagram.com." } }).decision, "pasa");
  const r = hook({ tool_name: "Bash", tool_input: { command: "npx playwright open https://instagram.com" } });
  assert.equal(r.json?.hookSpecificOutput?.permissionDecision, "deny");
});

test("entradas desconocidas o raras dejan pasar (exit 0, sin salida)", () => {
  for (const entrada of ["esto no es json", "", "null", "42", JSON.stringify({}), JSON.stringify({ tool_name: "Herramienta_Rara", tool_input: { x: 1 } }),
    JSON.stringify({ tool_name: "Bash" }), JSON.stringify({ tool_name: "Read", tool_input: null }), JSON.stringify({ tool_name: "WebSearch", tool_input: { query: ".env" } })]) {
    const r = hook(entrada);
    assert.equal(r.status, 0, entrada);
    assert.equal(r.stdout, "", entrada);
  }
  assert.equal(revisarLlaves(undefined), null);
  assert.equal(d({ tool_name: "TodoWrite", tool_input: {} }).decision, "pasa");
});

test("reglas propias del repo: se leen en cada llamada y una regla rota no tumba las demás", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guardia-reglas-"));
  try {
    const ruta = path.join(dir, "reglas.json");
    fs.writeFileSync(ruta, JSON.stringify({
      nombre: "trader-de-prueba", variable_si: "TRADER_SI", bloquear_sin_variable: true,
      pedir_si: [{ id: "orden", tipo: "bash", patron: "broker\\.mjs\\s+orden\\b", motivo: "Mandar una orden al broker mueve dinero real." }, { id: "rota", tipo: "bash", patron: "(", motivo: "x" }],
      negar_siempre: [{ id: "sin-tipo", patron: "x", motivo: "x" }],
    }));
    const reglas = cargarReglas(ruta);
    assert.equal(reglas.errores.length, 2);
    assert.equal(reglas.pedir_si.length, 1);
    const sin = decidir({ tool_name: "Bash", tool_input: { command: "node broker.mjs orden AAPL 1" } }, { reglas, env: {} });
    assert.equal(sin.decision, "niega");
    assert.match(sin.motivo, /TRADER_SI=1/);
    assert.equal(decidir({ tool_name: "Bash", tool_input: { command: "TRADER_SI=1 node broker.mjs orden AAPL 1" } }, { reglas, env: {} }).decision, "pide");
    const r = hook({ tool_name: "Bash", tool_input: { command: "TRADER_SI=1 node broker.mjs orden AAPL 1" } }, { ARQ_GUARDIA_REGLAS: ruta });
    assert.equal(r.json?.hookSpecificOutput?.permissionDecision, "ask");
    assert.match(r.json?.hookSpecificOutput?.permissionDecisionReason, /^trader-de-prueba \[orden\]/);
    // Sin archivo de reglas: solo protege las llaves.
    const nada = cargarReglas(path.join(dir, "no-existe.json"));
    assert.deepEqual([nada.pedir_si.length, nada.negar_siempre.length, nada.errores.length], [0, 0, 0]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("reglas de tipo web: miran solo la URL de WebFetch", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guardia-web-"));
  try {
    const ruta = path.join(dir, "reglas.json");
    fs.writeFileSync(ruta, JSON.stringify({
      nombre: "web-de-prueba",
      negar_siempre: [{ id: "red-x", tipo: "web", patron: "^https?:\\/\\/(?:www\\.)?red-x\\.example(?:[\\/?#]|$)", motivo: "Bajar páginas de esa red es scraping." }],
    }));
    const reglas = cargarReglas(ruta);
    assert.deepEqual(reglas.errores, []);
    const web = (url) => decidir({ tool_name: "WebFetch", tool_input: { url, prompt: "resume" } }, { reglas, env: {} }).decision;
    assert.equal(web("https://www.red-x.example/perfil"), "niega");
    assert.equal(web("https://ayuda.red-x.example.org/"), "pasa");
    // La misma URL en un comando no la mira una regla web (para eso está el tipo bash).
    assert.equal(decidir({ tool_name: "Bash", tool_input: { command: "echo https://red-x.example/" } }, { reglas, env: {} }).decision, "pasa");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("--reglas valida el JSON y --help explica el uso", () => {
  const r = spawnSync(process.execPath, [GUARDIA, "--reglas", "--json"], { encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout).errores, []);
  const h = spawnSync(process.execPath, [GUARDIA, "--help"], { encoding: "utf8" });
  assert.equal(h.status, 0);
  assert.match(h.stdout, /--revisar NOMBRE/);
  assert.equal(spawnSync(process.execPath, [GUARDIA, "--inventada"], { encoding: "utf8" }).status, 2);
});

test("el hook responde rápido", () => {
  const t0 = Date.now();
  hook({ tool_name: "Bash", tool_input: { command: "vercel --prod" } });
  assert.ok(Date.now() - t0 < 3000);
});

// ---------------------------------------------------------------------------------------------------------------------
// Parte 2. Copias byte a byte (CONVENCIONES §8): la guardia del agente generado es la misma que la del plugin, y la del
// plugin es la del molde de la serie, sin bifurcar.
// ---------------------------------------------------------------------------------------------------------------------

const huella = (ruta) => crypto.createHash("sha256").update(fs.readFileSync(ruta)).digest("hex");

for (const nombre of ["guardia.mjs", "guardia-reglas.json"]) {
  test(`copia: plantilla-agente/.claude/hooks/${nombre} es idéntica a scripts/${nombre}`, () => {
    const copia = path.join(RAIZ, "plantilla-agente", ".claude", "hooks", nombre);
    assert.ok(fs.existsSync(copia), `falta ${copia}`);
    assert.equal(huella(copia), huella(path.join(RAIZ, "scripts", nombre)), `${nombre} difiere: vuelve a copiarlo desde scripts/`);
  });
}

test("copia: plantilla-agente/.claude/settings.json registra la guardia con $CLAUDE_PROJECT_DIR y mira WebFetch", () => {
  const s = JSON.parse(fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "settings.json"), "utf8"));
  const grupos = s.hooks.PreToolUse;
  assert.ok(grupos.flatMap((h) => h.hooks.map((x) => x.command)).some((c) => c.includes("$CLAUDE_PROJECT_DIR/.claude/hooks/guardia.mjs")));
  // Sin WebFetch en el matcher, la regla ys-paginas-youtube-web no correría en la carpeta del agente.
  const ve = (t) => grupos.some((h) => new RegExp(`^(?:${h.matcher})$`).test(t));
  for (const t of ["Bash", "Write", "WebFetch", "mcp__composio__COMPOSIO_REMOTE_WORKBENCH"]) assert.ok(ve(t), `el matcher de la plantilla no ve ${t}`);
});

test("copia: scripts/guardia.mjs es la del molde y las reglas genéricas del molde van completas al final", (t) => {
  const molde = path.join(RAIZ, "..", "_molde", "scripts");
  if (!fs.existsSync(path.join(molde, "guardia.mjs"))) { t.skip("no hay _molde junto al repo"); return; }
  assert.equal(huella(path.join(RAIZ, "scripts", "guardia.mjs")), huella(path.join(molde, "guardia.mjs")), "scripts/guardia.mjs se bifurcó: sube el cambio al molde y vuelve a copiarla");
  const base = JSON.parse(fs.readFileSync(path.join(molde, "guardia-reglas.json"), "utf8"));
  const aqui = JSON.parse(fs.readFileSync(path.join(RAIZ, "scripts", "guardia-reglas.json"), "utf8"));
  for (const grupo of ["pedir_si", "negar_siempre"]) {
    const cola = aqui[grupo].slice(-base[grupo].length);
    assert.deepEqual(cola, base[grupo], `${grupo}: las reglas del molde deben ir al final y sin cambios`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// Parte 3. Reglas de skills desde YouTube (plano §4). Nunca se descarga de YouTube: Gemini por su link, la transcripción
// que pega la persona o un video propio que ella sube con «sí».
// ---------------------------------------------------------------------------------------------------------------------

const web = (url, extra = {}) => d({ tool_name: "WebFetch", tool_input: { url, prompt: "resume" }, ...extra });
const escribe = (file_path, content, extra = {}) => d({ tool_name: "Write", tool_input: { file_path, content }, ...extra });
// Una llave de Google con la forma real (AIza + 35), armada en dos partes para que este archivo no la contenga entera.
const LLAVE = "AIza" + "Zz0".repeat(11) + "Zz";

test("YouTube: las reglas propias van antes que las de la serie y la guardia no bloquea por variable", () => {
  assert.equal(REGLAS.bloquear_sin_variable, false);
  const pedir = REGLAS.pedir_si.map((r) => r.id);
  const negar = REGLAS.negar_siempre.map((r) => r.id);
  assert.deepEqual(pedir.slice(0, 8), ["ys-instalar-global", "ys-instalar-global-bash", "ys-lote-grande", "ys-subir-video", "ys-compartir-build", "ys-youtube-api-escribe", "ys-composio-youtube-escribe", "ys-pasarela-codigo"]);
  assert.equal(negar[0], "ys-descargadores");
  assert.ok(negar.indexOf("ys-llave-en-archivo") < negar.indexOf("scraping-bash"));
  for (const id of ["ys-paginas-youtube-web", "ys-paginas-youtube-bash", "ys-paginas-youtube-codigo", "ys-pagina-youtube-por-mcp", "ys-cookies-navegador", "ys-transcripciones-terceros"])
    assert.ok(negar.includes(id), id);
});

test("YouTube pasa: transcripción pegada, YouTube Data API, scripts propios, escribir en el proyecto y leer la ayuda", () => {
  for (const c of [
    'node "${CLAUDE_SKILL_DIR}/scripts/parsear-transcripcion.mjs" --archivo trabajo/t.txt --json',
    "node scripts/leer-video.mjs --lote trabajo/videos.json --max 12",
    "node scripts/leer-video.mjs --offline --max 40",
    'node "/Users/ana/Mi agente/.claude/skills/elegir-videos/scripts/listar-canal.mjs" --canal https://www.youtube.com/@fulano --json',
    'node "${CLAUDE_SKILL_DIR}/scripts/leer-video.mjs" --url https://youtu.be/abc --max 3',
    "node scripts/comprobar-citas.mjs --build trabajo/b --json",
    'node scripts/buscar-frase.mjs --frase "cierra con pregunta" --corpus trabajo/x',
    "node scripts/subir-video.mjs --help",
    'curl -s "https://www.googleapis.com/youtube/v3/videos?part=status&id=abc"',
    'grep -n "yt-dlp" README.md',
    'echo "https://youtu.be/abc" >> trabajo/links.txt',
    "curl -s https://www.youtube.com/static?template=terms",
    "node --test tests/",
  ]) assert.equal(bash(c).decision, "pasa", c);
  assert.equal(escribe("/p/.claude/skills/cierre/SKILL.md", "# cierre\nregla [F1 · 03:15]").decision, "pasa");
  assert.equal(escribe("/p/README.md", "Nunca usamos yt-dlp ni import yt_dlp").decision, "pasa");
  assert.equal(escribe("/p/trabajo/b/fuentes.md", "F1 https://www.youtube.com/watch?v=abc").decision, "pasa");
  assert.equal(escribe("/p/listar.mjs", "const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?id=${id}`);\nconst { items } = await r.json();").decision, "pasa");
  for (const u of ["https://support.google.com/youtube/answer/15930243", "https://www.youtube.com/static?template=terms", "https://www.youtube.com/t/terms",
    "https://www.youtube.com/howyoutubeworks/policies/", "https://developers.google.com/youtube/v3/docs/videos", "https://aistudio.google.com/docs/video-understanding"])
    assert.equal(web(u).decision, "pasa", u);
  assert.equal(mcp("mcp__composio__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "YOUTUBE_LIST_PLAYLIST_ITEMS" }] }).decision, "pasa");
  assert.equal(mcp("mcp__composio__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "YOUTUBE_GET_VIDEO_DETAILS", arguments: { url: "https://www.youtube.com/watch?v=x" } }] }).decision, "pasa");
  assert.equal(mcp("mcp__fetch__fetch", { url: "https://developers.google.com/youtube/v3/docs" }).decision, "pasa");
});

test("YouTube pide «sí»: instalar global, lote de más de 20, subir un video propio, compartir y escribir en YouTube", () => {
  const pide = [
    "cp -r .claude/skills/cierre ~/.claude/skills/",
    "rsync -a trabajo/b/build/.claude/agents/ $HOME/.claude/agents/",
    "node scripts/colocar-build.mjs --build trabajo/b --global",
    "node scripts/leer-video.mjs --lote x.json --max 21",
    "node scripts/leer-video.mjs --lote x.json --limite=150",
    "node scripts/subir-video.mjs --archivo clase.mp4",
    "git push origin main",
    "git -C build push origin main",
    'git -C "mi build" push',
    "git --git-dir .git --work-tree build push",
    "git -c user.name=x push origin main",
    "ARQ_SI=1 node scripts/leer-video.mjs --videos seleccion.json --salida trabajo/lecturas",
    'node "${CLAUDE_PLUGIN_ROOT}/skills/instalar-build/scripts/colocar-build.mjs" --build trabajo/b --proyecto ~ --si',
    "node colocar-build.mjs --build trabajo/b --proyecto $HOME --si",
    'node colocar-build.mjs --build trabajo/b --proyecto "/Users/fulano" --si',
    "node colocar-build.mjs --build trabajo/b --proyecto=/home/fulano/ --si",
    "gh repo create fulano/cierre --public",
    "gh gist create trabajo/b/build/.claude/skills/cierre/SKILL.md",
    'curl -X POST "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet" -d @x.json',
  ];
  for (const c of pide) assert.equal(bash(c).decision, "pide", c);
  // Colocar en un proyecto de verdad (una subcarpeta de tu carpeta personal) o simular no pregunta.
  for (const c of ["node colocar-build.mjs --build trabajo/b --proyecto /Users/fulano/mi-agente --si", "node colocar-build.mjs --build trabajo/b --proyecto . --si",
    "ARQ_SI=1 node scripts/leer-video.mjs --videos seleccion.json --simular", "git -C build status", "git log --oneline"])
    assert.notEqual(bash(c).decision, "pide", c);
  assert.equal(escribe("/Users/fulano/.claude/skills/cierre/SKILL.md", "x").decision, "pide");
  assert.equal(escribe("~/.claude/agents/revisor-ventas.md", "x").decision, "pide");
  assert.equal(mcp("mcp__composio__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "YOUTUBE_UPDATE_PLAYLIST" }] }).decision, "pide");
  assert.equal(mcp("mcp__composio__COMPOSIO_REMOTE_WORKBENCH", { code: "print(1)" }).decision, "pide");
  // Con la variable del sí todavía se pregunta (bloquear_sin_variable es false) y el aviso lo dice.
  const conSi = bash("ARQ_SI=1 node scripts/leer-video.mjs --lote x.json --max 30");
  assert.equal(conSi.decision, "pide");
  assert.match(conSi.motivo, /^guardia \[ys-lote-grande\]/);
  assert.match(conSi.motivo, /marcó ARQ_SI=1/);
});

test("instalar global por bash: copiar a ~/.claude entero, al home pelado o entrar a ~/.claude y copiar pide «sí» (y se niega sin persona)", () => {
  const casos = [
    "rsync -a trabajo/b/build/.claude/ ~/.claude/",
    "cp -R trabajo/b/build/.claude ~/",
    "cd ~/.claude/skills && cp -r /tmp/b x",
    "tar -xzf build.tgz -C $HOME/.claude",
    'mv trabajo/b/build/.claude "/Users/fulano"',
  ];
  for (const c of casos) {
    assert.equal(bash(c).decision, "pide", c);
    assert.equal(bash(c, { permission_mode: "bypassPermissions" }).decision, "niega", c);
  }
  for (const c of casos.slice(0, 3)) {
    assert.equal(hook({ tool_name: "Bash", tool_input: { command: c }, permission_mode: "default" }).json?.hookSpecificOutput?.permissionDecision, "ask", c);
    assert.equal(hook({ tool_name: "Bash", tool_input: { command: c }, permission_mode: "bypassPermissions" }).json?.hookSpecificOutput?.permissionDecision, "deny", c);
  }
  // Escribir en una subcarpeta de tu carpeta personal, leer de ~/.claude o empaquetar no pregunta.
  for (const c of ["cp x ~/proyecto/", "mkdir -p ~/proyectos/nuevo", "cp ~/.claude/settings.json .", "tar -czf b.tgz ~/proyecto", "cd ~ && mkdir x", "ls ~/.claude"])
    assert.equal(bash(c).decision, "pasa", c);
});

test("YouTube pide «sí» se vuelve «niega» sin persona (bypassPermissions, dontAsk, ARQ_NO_INTERACTIVO, claude -p); en «auto» se pregunta", () => {
  for (const modo of ["bypassPermissions", "dontAsk"]) {
    assert.equal(bash("node scripts/subir-video.mjs --archivo clase.mp4", { permission_mode: modo }).decision, "niega", modo);
    assert.equal(escribe("/Users/fulano/.claude/skills/a/SKILL.md", "x", { permission_mode: modo }).decision, "niega", modo);
  }
  // «auto» sí tiene a alguien que contesta: se pregunta.
  assert.equal(bash("git push", { permission_mode: "auto" }).decision, "pide");
  assert.equal(decidir({ tool_name: "Bash", tool_input: { command: "git push" } }, { reglas: REGLAS, env: { ARQ_NO_INTERACTIVO: "1" } }).decision, "niega");
  assert.equal(decidir({ tool_name: "Bash", tool_input: { command: "git push" } }, { reglas: REGLAS, env: { CLAUDE_CODE_ENTRYPOINT: "sdk-cli" } }).decision, "niega");
  const r = hook({ tool_name: "Bash", tool_input: { command: "node scripts/leer-video.mjs --max 25" }, permission_mode: "default" });
  assert.equal(r.json?.hookSpecificOutput?.permissionDecision, "ask");
  const r2 = hook({ tool_name: "Bash", tool_input: { command: "node scripts/leer-video.mjs --max 25" }, permission_mode: "bypassPermissions" });
  assert.equal(r2.json?.hookSpecificOutput?.permissionDecision, "deny");
});

test("YouTube niega siempre: descargadores, audio, endpoints internos, transcripciones de terceros y cookies", () => {
  for (const c of [
    "yt-dlp --write-auto-subs https://youtu.be/abc", "yt-dlp --list-formats https://www.youtube.com/watch?v=abc", "brew install yt-dlp",
    "pip install yt-dlp", "pip install --user pytube", "python3 -m yt_dlp -x URL", "cd /tmp && ./yt-dlp URL", "npx ytdl-core URL",
    "ffmpeg -i https://www.youtube.com/watch?v=abc out.mp3", 'curl "https://www.youtube.com/api/timedtext?v=abc&lang=es"',
    "pip install youtube-transcript-api", 'curl "https://api.supadata.ai/v1/youtube/transcript?url=x"',
    "env PYTHONWARNINGS=ignore yt-dlp https://youtu.be/abc", "nohup yt-dlp -a lista.txt &", "cat lista.txt | xargs yt-dlp",
    "node x.mjs --cookies-from-browser chrome", 'sqlite3 "$HOME/Library/Application Support/Google/Chrome/Default/Cookies" .dump',
  ]) assert.equal(bash(c).decision, "niega", c);
  // Ni con la persona delante y su «sí».
  assert.equal(bash("ARQ_SI=1 yt-dlp https://youtu.be/abc", { permission_mode: "default" }).decision, "niega");
  assert.equal(escribe("/p/bajar.py", "import yt_dlp\n").decision, "niega");
  assert.equal(escribe("/p/b.mjs", "spawn('yt-dlp', [u])").decision, "niega");
  assert.equal(escribe("/p/t.py", "from youtube_transcript_api import YouTubeTranscriptApi").decision, "niega");
  assert.equal(escribe("/p/notas.md", "SAPISID=abcdefgh12345678").decision, "niega");
  assert.equal(mcp("mcp__apify__call-actor", { actor: "streamers/youtube-scraper", input: {} }).decision, "niega");
  assert.equal(mcp("mcp__supadata__get_transcript", { url: "https://youtu.be/x" }).decision, "niega");
  assert.equal(mcp("mcp__x__get_transcript", { url: "https://youtu.be/x" }).decision, "niega");
  assert.equal(mcp("mcp__composio__COMPOSIO_MULTI_EXECUTE_TOOL", { tools: [{ tool_slug: "YOUTUBE_GET_VIDEO_TRANSCRIPT", arguments: { video_id: "x" } }] }).decision, "niega");
  assert.equal(mcp("mcp__composio__COMPOSIO_REMOTE_BASH_TOOL", { command: "pip install yt-dlp && yt-dlp URL" }).decision, "niega");
  assert.equal(mcp("mcp__composio__COMPOSIO_REMOTE_WORKBENCH", { code: "import subprocess; subprocess.run(['yt-dlp','u'])" }).decision, "niega");
});

test("YouTube niega descargadores por rodeos (pipx run, uv tool run, conda, docker, variable, comillas) y descargadores generales con un link de YouTube", () => {
  for (const c of [
    "pipx run yt-dlp https://youtu.be/abc", "uv tool run yt-dlp URL", "conda install -c conda-forge yt-dlp",
    "docker run --rm jauderho/yt-dlp https://youtu.be/abc", 'pip3 install -U "yt-dlp[default]"', "Y=yt-dlp; $Y https://youtu.be/abc",
    "hypervideo https://youtu.be/abc", "gallery-dl https://www.youtube.com/watch?v=abc", "streamlink https://youtu.be/abc best -o v.ts",
  ]) {
    assert.equal(bash(c).decision, "niega", c);
    assert.equal(bash(c, { permission_mode: "default" }).decision, "niega", c);
    assert.equal(hook({ tool_name: "Bash", tool_input: { command: c }, permission_mode: "default" }).json?.hookSpecificOutput?.permissionDecision, "deny", c);
  }
  // Nombrarlos para buscar, leer una nota o en un commit no es correrlos; un descargador general sin YouTube tampoco se toca.
  for (const c of ["git commit -m \"quita yt-dlp\"", "cat notas/yt-dlp.md", "which yt-dlp", "gallery-dl https://example.com/galeria"])
    assert.equal(bash(c).decision, "pasa", c);
});

test("YouTube niega bajar páginas, también por los rodeos: URL en variable, «..» en la dirección, proxy y scripts propios con el link", () => {
  for (const c of [
    "curl -sL https://www.youtube.com/playlist?list=PL1",
    'U="https://www.youtube.com/watch?v=abc"; curl -sL "$U" -o v.html',
    'curl -sL "https://www.youtube.com/t/../watch?v=abc"',
    'curl -sL "https://www.youtube.com/about/%2e%2e/watch?v=abc"',
    "node bajar.mjs https://www.youtube.com/watch?v=abc",
    'python3 sacar.py "https://youtu.be/abc"',
    "./bajar.sh https://youtu.be/abc",
    "node -e \"fetch('https://www.youtube.com/watch?v=abc').then(r=>r.text())\"",
    "curl https://studio.youtube.com/channel/x",
    // Nombrar a Gemini en el comando no exceptúa nada.
    "curl -s https://generativelanguage.googleapis.com/v1beta/x; curl -s https://www.youtube.com/watch?v=abc",
    "curl -s https://www.youtube.com/watch?v=abc # https://generativelanguage.googleapis.com/",
    // curl acepta varias URL: nombrar a Gemini no abre la puerta a la página del video.
    "curl https://generativelanguage.googleapis.com/ https://www.youtube.com/watch?v=abc -o page.html",
    "curl -s https://generativelanguage.googleapis.com/ --next https://www.youtube.com/watch?v=abc -o page.html",
    "curl -s https://generativelanguage.googleapis.com/v1beta/models/m:generateContent -d @trabajo/pedido.json --url-query video=https://youtu.be/abc",
  ]) {
    const r = bash(c);
    assert.equal(r.decision, "niega", c);
    assert.equal(r.regla, "ys-paginas-youtube-bash", c);
  }
  for (const u of ["https://www.youtube.com/watch?v=abc", "https://youtu.be/abc", "https://www.youtube.com/@fulano/videos", "https://m.youtube.com/watch?v=abc",
    "https://www.youtube.com/t/../watch?v=abc", "https://r.jina.ai/https://www.youtube.com/watch?v=abc", "https://www-youtube-com.translate.goog/watch?v=abc",
    "https://studio.youtube.com/video/abc", "https://i.ytimg.com/vi/abc/hqdefault.jpg"])
    assert.equal(web(u).decision, "niega", u);
  assert.equal(escribe("/p/b.mjs", "const r = await fetch('https://www.youtube.com/watch?v=' + id);").decision, "niega");
  assert.equal(escribe("/p/b.py", "import requests\nrequests.get('https://youtu.be/abc')").decision, "niega");
  // Usar la Data API en el mismo archivo no vuelve legal un plan B que raspa los subtítulos de la página.
  assert.equal(escribe("/p/listar.mjs", "const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?id=${id}`);\nconst html = await (await fetch(\"https://www.youtube.com/watch?v=\" + id)).text();\nconst pistas = html.match(/captionTracks/);").decision, "niega");
  assert.equal(mcp("mcp__fetch__fetch", { url: "https://www.youtube.com/watch?v=abc" }).decision, "niega");
  assert.equal(mcp("mcp__composio__COMPOSIO_REMOTE_WORKBENCH", { code: "import requests; requests.get('https://www.youtube.com/watch?v=x')" }).decision, "niega");
  // Abrir un video en tu navegador no es scraping.
  assert.equal(bash("open https://www.youtube.com/watch?v=abc").decision, "pasa");
});

test("YouTube niega una llave de Google escrita a la vista, en un comando o en un archivo", () => {
  assert.equal(bash(`curl "https://generativelanguage.googleapis.com/v1beta/models/x:generateContent?key=${LLAVE}"`).decision, "niega");
  assert.equal(escribe("/p/config.json", `{"k":"${LLAVE}"}`).decision, "niega");
  assert.equal(escribe("/p/.claude/skills/a/fuentes.md", `llave ${LLAVE}`).decision, "niega");
  assert.equal(escribe("/p/x.mjs", "const k = process.env.GEMINI_API_KEY;").decision, "pasa");
});

test("YouTube como hook: niega con JSON «deny» y el motivo en español", () => {
  const r = hook({ tool_name: "Bash", tool_input: { command: "yt-dlp https://youtu.be/abc" }, permission_mode: "default" });
  assert.equal(r.status, 0);
  assert.equal(r.json?.hookSpecificOutput?.permissionDecision, "deny");
  assert.match(r.json?.hookSpecificOutput?.permissionDecisionReason, /^guardia \[ys-descargadores\]: Este arquitecto no usa descargadores/);
  const w = hook({ tool_name: "WebFetch", tool_input: { url: "https://www.youtube.com/watch?v=abc", prompt: "resume" } });
  assert.equal(w.json?.hookSpecificOutput?.permissionDecision, "deny");
  assert.match(w.json?.hookSpecificOutput?.permissionDecisionReason, /ys-paginas-youtube-web/);
});

test("YouTube: SECURITY.md nombra cada regla propia de la guardia", () => {
  const sec = fs.readFileSync(path.join(RAIZ, "SECURITY.md"), "utf8");
  for (const r of [...REGLAS.pedir_si, ...REGLAS.negar_siempre].filter((x) => x.id.startsWith("ys-")))
    assert.ok(sec.includes(`\`${r.id}\``), `SECURITY.md no menciona ${r.id}`);
});
