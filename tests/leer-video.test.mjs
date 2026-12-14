// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// leer-videos/leer-video.mjs: tramos de 20 min desde 30 min; cobertura mínima; reintentos con espera creciente;
// 429 diario detiene y guarda la hora de reinicio; 400 por esquema pasa a JSON en texto; se reanuda donde quedó;
// más de 20 videos exige ARQ_SI=1; la llave va en header y nunca se imprime; el modelo configurado llega en el pedido.
// Ningún test llama a la red: servidor falso local. Datos ficticios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  planTramos, unirTramos, cobertura, esperaReintento, clasificarError, proximaMedianochePacifico, extraerObjeto,
  validarTramo, cuerpoPedido, leerLista, leerLlave, TRAMO_S, PARTIR_DESDE_S, ESPERA_BASE_MS, ESPERA_TECHO_MS, REINTENTOS_MAX, TOPE_LOTE,
} from '../skills/leer-videos/scripts/leer-video.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'leer-videos', 'scripts', 'leer-video.mjs');
const LLAVE = 'llave-gemini-de-prueba-secreta';
const ENV = { ...process.env, GEMINI_API_KEY: '', GOOGLE_API_KEY: '', GEMINI_MODELO: '', GEMINI_BASE_URL: '', ARQ_SI: '', ARQ_ESPERA_FACTOR: '0' };
const correr = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...ENV, ...env } });
const correrAsync = (args, env = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, [SCRIPT, ...args], { env: { ...ENV, ...env } });
  let stdout = ''; let stderr = '';
  p.stdout.on('data', (d) => { stdout += d; });
  p.stderr.on('data', (d) => { stderr += d; });
  p.on('close', (status) => resolve({ status, stdout, stderr }));
});
const nuevaCarpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'leer-'));

function respuesta(a, b) {
  const obj = {
    idioma: 'es',
    bloques: [{ segundo: a, texto: `inicio del tramo ${a}` }, { segundo: Math.min(b, a + 30), texto: 'sigue la explicación' }],
    ideas: [{ segundo: a + 5, cita: 'una sola petición, no tres', tipo: 'paso', idea: 'Pide una sola cosa', pantalla: '' }],
  };
  return { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] };
}

/** Servidor falso de Gemini. guion(pedido, n) devuelve {estado, cuerpo} o null para responder bien. */
async function servidor(guion = () => null) {
  const pedidos = [];
  const srv = http.createServer((req, res) => {
    let datos = '';
    req.on('data', (d) => { datos += d; });
    req.on('end', () => {
      const cuerpo = datos ? JSON.parse(datos) : null;
      const p = { url: req.url, llave: req.headers['x-goog-api-key'], cuerpo };
      pedidos.push(p);
      const g = guion(p, pedidos.length);
      res.setHeader('Content-Type', 'application/json');
      if (g) { res.statusCode = g.estado; res.end(JSON.stringify(g.cuerpo ?? {})); return; }
      const vm = cuerpo.contents[0].parts[0].videoMetadata;
      res.end(JSON.stringify(respuesta(parseInt(vm.startOffset, 10), parseInt(vm.endOffset, 10))));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${srv.address().port}`, pedidos, cerrar: () => srv.close() };
}

function lista(dir, videos) {
  const r = path.join(dir, 'seleccion.json');
  fs.writeFileSync(r, JSON.stringify({ videos: videos.map((v, i) => ({ fuente: `F${i + 1}`, video_id: v.id, url: `https://www.youtube.com/watch?v=${v.id}`, duracion_s: v.dur, entra: 'entra' in v ? v.entra : true, canal: 'Canal Demo', privacidad: v.priv ?? 'public' })) }));
  return r;
}

test('tramos y cobertura', () => {
  assert.deepEqual(planTramos(PARTIR_DESDE_S), [[0, 1800]]);
  assert.deepEqual(planTramos(3000), [[0, TRAMO_S], [1200, 2400], [2400, 3000]]);
  assert.deepEqual(unirTramos([[1200, 2400], [0, 1200], [2600, 3000]]), [[0, 2400], [2600, 3000]]);
  assert.equal(cobertura([[0, 970]], 1000), 0.97);
  assert.equal(cobertura([], 1000), 0);
});

test('espera de reintento: se duplica, varía ±25% y respeta el techo', () => {
  assert.equal(esperaReintento(0, () => 0.5), ESPERA_BASE_MS);
  assert.equal(esperaReintento(1, () => 0.5), ESPERA_BASE_MS * 2);
  assert.equal(esperaReintento(0, () => 0), ESPERA_BASE_MS * 0.75);
  assert.equal(esperaReintento(0, () => 1), ESPERA_BASE_MS * 1.25);
  assert.ok(esperaReintento(20, () => 0.5) <= ESPERA_TECHO_MS);
  assert.equal(REINTENTOS_MAX, 4);
});

test('clasifica errores: qué se reintenta y qué detiene', () => {
  assert.equal(clasificarError(429, '{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProject"}]}}').tipo, 'diario');
  const minuto = clasificarError(429, '{"error":{"details":[{"retryDelay":"17s"}]}}');
  assert.equal(minuto.tipo, 'reintentar');
  assert.equal(minuto.espera_ms, 17000);
  for (const e of [408, 500, 503]) assert.equal(clasificarError(e, '').tipo, 'reintentar');
  for (const e of [400, 402, 403, 404, 504]) assert.equal(clasificarError(e, '').tipo, 'parar');
  assert.equal(clasificarError(400, 'Invalid responseJsonSchema with video').tipo, 'esquema');
});

test('reinicio del cupo: próxima medianoche del Pacífico, dentro de 24 h', () => {
  const ahora = new Date('2026-12-13T20:00:00Z');
  const r = proximaMedianochePacifico(ahora);
  assert.equal(r.toISOString(), '2026-12-14T08:00:00.000Z');
});

test('saca el JSON con o sin cercas y valida lo que devuelve Gemini', () => {
  const conCerca = { candidates: [{ content: { parts: [{ text: '```json\n{"idioma":"es","bloques":[],"ideas":[]}\n```' }] } }] };
  assert.deepEqual(extraerObjeto(conCerca), { idioma: 'es', bloques: [], ideas: [] });
  assert.equal(extraerObjeto({}), null);
  const relativo = validarTramo({ ideas: [{ segundo: 10, cita: 'x', tipo: 'paso', idea: 'y' }], bloques: [{ segundo: 0, texto: 'a' }] }, [1200, 2400], 3000);
  assert.equal(relativo.ideas[0].segundo, 1210);
  assert.match(relativo.avisos.join(' '), /corregí sumando 1200/);
  const fuera = validarTramo({ ideas: [{ segundo: '12:40', cita: 'x', tipo: 'raro', idea: 'y' }, { segundo: 9999, cita: 'z', tipo: 'paso', idea: 'w' }], bloques: [] }, [0, 1200], 1200);
  assert.equal(fuera.ideas.length, 1);
  assert.equal(fuera.ideas[0].segundo, 760);
  assert.equal(fuera.ideas[0].tipo, 'otro');
  assert.match(fuera.avisos.join(' '), /descarté 1 idea/);
  const larga = validarTramo({ ideas: [{ segundo: 5, cita: Array(30).fill('pal').join(' '), tipo: 'paso', idea: 'y' }], bloques: [] }, [0, 60], 60);
  assert.equal(larga.ideas[0].cita_larga, true);
  assert.equal(validarTramo(null, [0, 10], 10).ok, false);
});

test('el pedido lleva el link, el tramo, resolución baja y el esquema', () => {
  const c = cuerpoPedido('https://www.youtube.com/watch?v=zzDemo00001', [1200, 2400]);
  assert.equal(c.contents[0].parts[0].fileData.fileUri, 'https://www.youtube.com/watch?v=zzDemo00001');
  assert.deepEqual(c.contents[0].parts[0].videoMetadata, { startOffset: '1200s', endOffset: '2400s' });
  assert.equal(c.generationConfig.mediaResolution, 'MEDIA_RESOLUTION_LOW');
  assert.equal(c.generationConfig.responseJsonSchema.properties.ideas.items.properties.segundo.type, 'integer');
  assert.equal(c.generationConfig.responseJsonSchema.properties.ideas.items.properties.segundo.minimum, 0);
  assert.equal(cuerpoPedido('u', [0, 10], { modoTexto: true }).generationConfig.responseJsonSchema, undefined);
});

test('la lista solo toma los marcados «entra» (la persona elige)', () => {
  const dir = nuevaCarpeta();
  const r = leerLista(lista(dir, [{ id: 'zzDemo00001', dur: 600 }, { id: 'zzDemo00002', dur: 600, entra: false }]));
  assert.equal(r.length, 1);
  assert.throws(() => leerLista(lista(dir, [{ id: 'zzDemo00001', dur: 600, entra: null }])), /ningún video está marcado/);
  const txt = path.join(dir, 'links.txt');
  fs.writeFileSync(txt, 'https://youtu.be/zzDemo00003 12:30\n');
  assert.equal(leerLista(txt)[0].duracion_s, 750);
});

test('CLI: errores de uso, falta de llave y lote grande sin «sí»', () => {
  const dir = nuevaCarpeta();
  const sel = lista(dir, [{ id: 'zzDemo00001', dur: 600 }]);
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr(['--videos', sel]).status, 2, 'falta --salida');
  assert.equal(correr(['--videos', sel, '--salida', dir, '--modelo', 'mal modelo']).status, 2);
  const sinLlave = correr(['--videos', sel, '--salida', path.join(dir, 'lecturas')]);
  assert.equal(sinLlave.status, 2);
  assert.match(sinLlave.stderr, /falta GEMINI_API_KEY/);
  const muchos = lista(dir, Array.from({ length: TOPE_LOTE + 1 }, (_, i) => ({ id: `zzDemo${String(i).padStart(5, '0')}`, dur: 600 })));
  const grande = correr(['--videos', muchos, '--salida', path.join(dir, 'lecturas')], { GEMINI_API_KEY: LLAVE });
  assert.equal(grande.status, 1);
  assert.match(grande.stdout, /más de 20/);
  const sim = correr(['--videos', muchos, '--simular', '--json']);
  assert.equal(sim.status, 0);
  assert.equal(JSON.parse(sim.stdout).pide_si, true);
  const privados = lista(dir, [{ id: 'zzDemo00009', dur: 600, priv: 'unlisted' }]);
  assert.equal(correr(['--videos', privados, '--salida', path.join(dir, 'l2')], { GEMINI_API_KEY: LLAVE }).status, 1);
});

test('leerLlave: usa el entorno y, si no viene, solo la línea pedida del .env de la carpeta', () => {
  const dir = nuevaCarpeta();
  fs.writeFileSync(path.join(dir, '.env'), '# llaves\nOTRA=no-esta\nexport GEMINI_API_KEY="valor-del-archivo" # comentario\nVACIA=\n');
  assert.equal(leerLlave('GEMINI_API_KEY', dir, {}), 'valor-del-archivo');
  assert.equal(leerLlave('GEMINI_API_KEY', dir, { GEMINI_API_KEY: 'del-entorno' }), 'del-entorno');
  assert.equal(leerLlave('GEMINI_API_KEY', dir, { GEMINI_API_KEY: '  ' }), 'valor-del-archivo');
  assert.equal(leerLlave('VACIA', dir, {}), null);
  assert.equal(leerLlave('NO_EXISTE', dir, {}), null);
  assert.equal(leerLlave('GEMINI_API_KEY', path.join(dir, 'sin-env'), {}), null);
});

test('servidor falso: con la llave solo en el .env de la carpeta, el script la usa y no la imprime', async () => {
  const s = await servidor();
  const dir = nuevaCarpeta();
  fs.writeFileSync(path.join(dir, '.env'), `GEMINI_API_KEY=${LLAVE}\nGEMINI_MODELO=gemini-zz-desde-env\n`);
  const sel = lista(dir, [{ id: 'zzDemo00001', dur: 600 }]);
  try {
    const r = await new Promise((resolve) => {
      const h = spawn(process.execPath, [SCRIPT, '--videos', sel, '--salida', path.join(dir, 'lecturas')], { cwd: dir, env: { ...ENV, GEMINI_BASE_URL: s.base } });
      let stdout = ''; let stderr = '';
      h.stdout.on('data', (d) => { stdout += d; });
      h.stderr.on('data', (d) => { stderr += d; });
      h.on('close', (status) => resolve({ status, stdout, stderr }));
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.ok(s.pedidos.length >= 1 && s.pedidos.every((p) => p.llave === LLAVE));
    assert.ok(s.pedidos.every((p) => p.url === '/v1beta/models/gemini-zz-desde-env:generateContent'));
    assert.ok(!r.stdout.includes(LLAVE) && !r.stderr.includes(LLAVE));
  } finally { s.cerrar(); }
});

test('servidor falso: lee dos videos, llave en header, modelo configurado y formato de corpus', async () => {
  const s = await servidor();
  const dir = nuevaCarpeta();
  const sel = lista(dir, [{ id: 'zzDemo00001', dur: 750 }, { id: 'zzDemo00002', dur: 3000 }]);
  try {
    const r = await correrAsync(['--videos', sel, '--salida', path.join(dir, 'lecturas'), '--json'], { GEMINI_API_KEY: LLAVE, GOOGLE_API_KEY: 'otra-llave-secreta', GEMINI_MODELO: 'gemini-zz-prueba', GEMINI_BASE_URL: s.base });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.equal(s.pedidos.length, 4, '1 tramo + 3 tramos');
    assert.ok(s.pedidos.every((p) => p.url === '/v1beta/models/gemini-zz-prueba:generateContent'));
    assert.ok(s.pedidos.every((p) => p.llave === LLAVE && !p.url.includes(LLAVE)));
    for (const x of [LLAVE, 'otra-llave-secreta']) assert.ok(!r.stdout.includes(x) && !r.stderr.includes(x));
    const j = JSON.parse(r.stdout);
    assert.match(j.avisos.join(' '), /GOOGLE_API_KEY/);
    const f2 = JSON.parse(fs.readFileSync(path.join(dir, 'lecturas', 'F2.json'), 'utf8'));
    assert.equal(f2.via, 'gemini');
    assert.equal(f2.modelo, 'gemini-zz-prueba');
    assert.equal(f2.cobertura, 1);
    assert.deepEqual(f2.tramos_leidos, [[0, 3000]]);
    assert.deepEqual(f2.ideas.map((i) => i.segundo), [5, 1205, 2405]);
    assert.ok(f2.bloques.every((b) => Number.isInteger(b.inicio) && Number.isInteger(b.fin) && typeof b.texto === 'string'));
    const avance = JSON.parse(fs.readFileSync(path.join(dir, 'avance.json'), 'utf8'));
    assert.equal(avance.videos.F2.estado, 'completo');
  } finally { s.cerrar(); }
});

test('servidor falso: 429 por minuto se reintenta; 429 diario detiene y guarda la hora de reinicio', async () => {
  const s = await servidor((p, n) => (n === 1 ? { estado: 429, cuerpo: { error: { status: 'RESOURCE_EXHAUSTED', details: [{ retryDelay: '1s' }] } } } : null));
  const dir = nuevaCarpeta();
  try {
    const r = await correrAsync(['--videos', lista(dir, [{ id: 'zzDemo00001', dur: 600 }]), '--salida', path.join(dir, 'lecturas')], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: s.base });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.equal(s.pedidos.length, 2);
  } finally { s.cerrar(); }

  const d = await servidor(() => ({ estado: 429, cuerpo: { error: { status: 'RESOURCE_EXHAUSTED', details: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel' }] } } }));
  const dir2 = nuevaCarpeta();
  const sel = lista(dir2, [{ id: 'zzDemo00001', dur: 600 }, { id: 'zzDemo00002', dur: 600 }]);
  try {
    const r = await correrAsync(['--videos', sel, '--salida', path.join(dir2, 'lecturas')], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: d.base });
    assert.equal(r.status, 1);
    assert.equal(d.pedidos.length, 1, 'el cupo diario no se reintenta');
    assert.match(r.stdout, /SE DETUVO/);
    const avance = JSON.parse(fs.readFileSync(path.join(dir2, 'avance.json'), 'utf8'));
    assert.ok(Date.parse(avance.reinicio) > Date.now());
    const otra = await correrAsync(['--videos', sel, '--salida', path.join(dir2, 'lecturas')], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: d.base });
    assert.equal(otra.status, 1);
    assert.match(otra.stdout, /se reinicia/);
    assert.equal(d.pedidos.length, 1, 'antes del reinicio no llama');
  } finally { d.cerrar(); }
});

test('servidor falso: si el esquema falla con video, pide JSON en texto y lo valida igual', async () => {
  const s = await servidor((p) => (p.cuerpo.generationConfig.responseJsonSchema ? { estado: 400, cuerpo: { error: { message: 'responseJsonSchema is not supported with video input' } } } : null));
  const dir = nuevaCarpeta();
  try {
    const r = await correrAsync(['--videos', lista(dir, [{ id: 'zzDemo00001', dur: 600 }]), '--salida', path.join(dir, 'lecturas')], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: s.base });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.equal(s.pedidos.length, 2);
    assert.equal(s.pedidos[1].cuerpo.generationConfig.responseJsonSchema, undefined);
    assert.match(s.pedidos[1].cuerpo.contents[0].parts[1].text, /solo con un objeto JSON/);
  } finally { s.cerrar(); }
});

test('servidor falso: se detiene a medio video y la siguiente corrida solo pide lo que falta', async () => {
  const s = await servidor((p, n) => (n === 2 ? { estado: 403, cuerpo: { error: { status: 'PERMISSION_DENIED' } } } : null));
  const dir = nuevaCarpeta();
  const sel = lista(dir, [{ id: 'zzDemo00001', dur: 3000 }]);
  try {
    const r = await correrAsync(['--videos', sel, '--salida', path.join(dir, 'lecturas')], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: s.base });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /permiso/);
    const parcial = JSON.parse(fs.readFileSync(path.join(dir, 'lecturas', 'F1.json'), 'utf8'));
    assert.deepEqual(parcial.tramos_leidos, [[0, 1200]]);
    const antes = s.pedidos.length;
    const r2 = await correrAsync(['--videos', sel, '--salida', path.join(dir, 'lecturas')], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: s.base });
    assert.equal(r2.status, 0, r2.stdout);
    const pedidosNuevos = s.pedidos.slice(antes).map((p) => p.cuerpo.contents[0].parts[0].videoMetadata.startOffset);
    assert.deepEqual(pedidosNuevos, ['1200s', '2400s']);
  } finally { s.cerrar(); }
});

test('--offline: usa una respuesta guardada sin llave ni red', () => {
  const dir = nuevaCarpeta();
  const guardada = path.join(dir, 'respuesta.json');
  fs.writeFileSync(guardada, JSON.stringify(respuesta(0, 600)));
  const r = correr(['--url', 'https://www.youtube.com/watch?v=zzDemo00001', '--duracion', '10:00', '--salida', path.join(dir, 'lecturas'), '--offline', guardada]);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(dir, 'lecturas', 'F1.json')));
});
