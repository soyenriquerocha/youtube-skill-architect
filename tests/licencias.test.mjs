// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/revisar-licencias/scripts/licencias.mjs. Ninguna llama a la red: la vía con llave usa un
// servidor falso local (YOUTUBE_BASE_URL) y una llave de prueba que no es de nadie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estadoDe, videosDe, semaforo, credito, diasEntre, correr, hoyLocal, CACHE_DIAS } from '../skills/revisar-licencias/scripts/licencias.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(AQUI, '..', 'skills', 'revisar-licencias', 'scripts', 'licencias.mjs');
const LLAVE_PRUEBA = 'llave-de-prueba-zz';

const FUENTES = `| F | Video | Título | Canal |
|---|---|---|---|
| F1 | https://youtu.be/zzAAAAAAAA1 | Clase abierta | Canal Fulano |
| F2 | https://www.youtube.com/watch?v=zzBBBBBBBB2 | Seguimiento | Canal Mengana |
| F3 | archivo propio: clase-03.mp4 | Mi clase | Mío |
`;
const RESPUESTA = {
  items: [
    { id: 'zzAAAAAAAA1', status: { license: 'creativeCommon' }, contentDetails: { licensedContent: false } },
    { id: 'zzBBBBBBBB2', status: { license: 'youtube' }, contentDetails: { licensedContent: false } },
  ],
};

function dir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-lic-'));
  fs.writeFileSync(path.join(d, 'fuentes.md'), FUENTES);
  return d;
}

test('estadoDe: CC sin reclamo, estándar, reclamado y sin dato', () => {
  assert.equal(estadoDe({ id: 'x', licencia: 'creativeCommon', reclamado: false }).estado, 'reuso-con-credito');
  assert.equal(estadoDe({ id: 'x', licencia: 'creativeCommon', reclamado: true }).estado, 'pide-si');
  assert.equal(estadoDe({ id: 'x', licencia: 'creativeCommon', reclamado: null }).estado, 'sin-dato');
  assert.equal(estadoDe({ id: 'x', licencia: 'youtube', reclamado: false }).estado, 'pide-si');
  assert.equal(estadoDe(null).estado, 'sin-dato');
  assert.equal(estadoDe({ id: 'x', licencia: 'rara', reclamado: false }).estado, 'sin-dato');
});

test('videosDe acepta respuesta de la API, arreglo de respuestas y listado plano', () => {
  assert.equal(videosDe(RESPUESTA).length, 2);
  assert.equal(videosDe([RESPUESTA, RESPUESTA]).length, 4);
  const plano = videosDe({ videos: [{ id: 'zzAAAAAAAA1', licencia: 'creativeCommon', reclamado: 'false' }] });
  assert.deepEqual(plano[0], { id: 'zzAAAAAAAA1', licencia: 'creativeCommon', reclamado: false });
  assert.deepEqual(videosDe(null), []);
  assert.deepEqual(videosDe('x'), []);
});

test('semáforo marca propio el archivo sin link y arma el crédito solo con CC', () => {
  const filas = semaforo([
    { fuente: 'F1', video: 'zzAAAAAAAA1', titulo: 'Clase abierta', canal: 'Canal Fulano' },
    { fuente: 'F2', video: 'zzBBBBBBBB2', titulo: 'Seguimiento', canal: 'Canal Mengana' },
    { fuente: 'F3', video: null, titulo: 'Mi clase', canal: 'Mío' },
  ], videosDe(RESPUESTA));
  assert.deepEqual(filas.map((f) => f.estado), ['reuso-con-credito', 'pide-si', 'propio']);
  const c = credito(filas);
  assert.match(c, /«Clase abierta», de Canal Fulano\. https:\/\/www\.youtube\.com\/watch\?v=zzAAAAAAAA1/);
  assert.doesNotMatch(c, /Seguimiento/);
});

test('días entre fechas y fecha local', () => {
  assert.equal(diasEntre('2026-11-15', '2026-12-13'), 28);
  assert.match(hoyLocal(new Date(2026, 11, 13, 23, 30)), /^2026-12-13$/);
});

test('--offline lee la respuesta guardada y pide «sí» por la de licencia estándar', async () => {
  const d = dir();
  fs.writeFileSync(path.join(d, 'r.json'), JSON.stringify(RESPUESTA));
  const r = await correr({ fuentes: path.join(d, 'fuentes.md'), offline: path.join(d, 'r.json') }, {});
  assert.equal(r.veredicto, 'PIDE SÍ');
  assert.equal(r.via, 'respuesta guardada');
  assert.equal(r.fuentes.find((f) => f.fuente === 'F2').estado, 'pide-si');
});

test('cache vigente se usa; vencida o sin fecha no', async () => {
  const d = dir();
  const cache = (fecha) => ({ fecha, videos: [{ id: 'zzAAAAAAAA1', licencia: 'creativeCommon', reclamado: false }, { id: 'zzBBBBBBBB2', licencia: 'creativeCommon', reclamado: false }] });
  fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify(cache('2026-12-01')));
  let r = await correr({ fuentes: path.join(d, 'fuentes.md'), cache: path.join(d, 'c.json'), hoy: '2026-12-13' }, {});
  assert.equal(r.veredicto, 'REUSO CON CRÉDITO');
  fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify(cache('2026-11-15')));
  r = await correr({ fuentes: path.join(d, 'fuentes.md'), cache: path.join(d, 'c.json'), hoy: '2026-12-13' }, {});
  assert.equal(r.veredicto, 'REUSO CON CRÉDITO', 'el día 28 todavía vale');
  fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify(cache('2026-11-14')));
  r = await correr({ fuentes: path.join(d, 'fuentes.md'), cache: path.join(d, 'c.json'), hoy: '2026-12-13' }, {});
  assert.equal(r.veredicto, 'PIDE SÍ');
  assert.match(r.avisos[0], new RegExp(`venció \\(vale ${CACHE_DIAS} días\\)`));
  // Forma de listar-canal.mjs: generado + vence, y video_id en cada fila.
  fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify({ generado: '2026-12-01', vence: '2026-12-29', videos: [{ video_id: 'zzAAAAAAAA1', licencia: 'creativeCommon', reclamado: false }, { video_id: 'zzBBBBBBBB2', licencia: 'youtube', reclamado: false }] }));
  r = await correr({ fuentes: path.join(d, 'fuentes.md'), cache: path.join(d, 'c.json'), hoy: '2026-12-13' }, {});
  assert.deepEqual(r.fuentes.map((f) => f.estado), ['reuso-con-credito', 'pide-si', 'propio']);
  r = await correr({ fuentes: path.join(d, 'fuentes.md'), cache: path.join(d, 'c.json'), hoy: '2026-12-30' }, {});
  assert.match(r.avisos[0], /venció/);
  fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify({ videos: [] }));
  r = await correr({ fuentes: path.join(d, 'fuentes.md'), cache: path.join(d, 'c.json'), hoy: '2026-12-13' }, {});
  assert.match(r.avisos[0], /no dice cuándo se guardó/);
});

test('sin llave ni cache: todo sin dato y lo dice', async () => {
  const d = dir();
  const r = await correr({ fuentes: path.join(d, 'fuentes.md') }, {});
  assert.equal(r.veredicto, 'PIDE SÍ');
  assert.match(r.avisos[0], /No hay YOUTUBE_API_KEY/);
});

test('errores de uso: sin fuentes, id inválido, fecha inválida', async () => {
  await assert.rejects(correr({}, {}), /Falta --fuentes/);
  await assert.rejects(correr({ ids: 'corto' }, {}), /no parece un ID/);
  await assert.rejects(correr({ ids: 'zzAAAAAAAA1', hoy: '2026-02-30' }, {}), /--hoy no es una fecha/);
});

test('con llave: manda la llave en header, agrupa de 50 en 50 y no la imprime', async () => {
  const vistas = [];
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    vistas.push({ ruta: u.pathname, ids: u.searchParams.get('id').split(','), header: req.headers['x-goog-api-key'], key: u.searchParams.get('key'), part: u.searchParams.get('part') });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ items: u.searchParams.get('id').split(',').map((id) => ({ id, status: { license: 'creativeCommon' }, contentDetails: { licensedContent: false } })) }));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const ids = Array.from({ length: 51 }, (_, i) => `zz${String(i).padStart(9, '0')}`).join(',');
  const hijo = spawn(process.execPath, [SCRIPT, '--ids', ids, '--json'], { env: { ...process.env, YOUTUBE_API_KEY: LLAVE_PRUEBA, YOUTUBE_BASE_URL: base } });
  let out = '';
  let err = '';
  hijo.stdout.on('data', (b) => (out += b));
  hijo.stderr.on('data', (b) => (err += b));
  const codigo = await new Promise((ok) => hijo.on('close', ok));
  srv.close();
  assert.equal(codigo, 0, err);
  assert.equal(vistas.length, 2);
  assert.equal(vistas[0].ids.length, 50);
  assert.equal(vistas[0].ruta, '/youtube/v3/videos');
  assert.equal(vistas[0].part, 'status,contentDetails');
  assert.equal(vistas[0].header, LLAVE_PRUEBA);
  assert.equal(vistas[0].key, null);
  assert.ok(!out.includes(LLAVE_PRUEBA) && !err.includes(LLAVE_PRUEBA));
  assert.equal(JSON.parse(out).unidades, 2);
});

test('con llave: un 403 sale con 2 y explica sin mostrar la llave', async () => {
  const srv = http.createServer((req, res) => { res.statusCode = 403; res.end('{}'); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const hijo = spawn(process.execPath, [SCRIPT, '--ids', 'zzAAAAAAAA1'], { env: { ...process.env, YOUTUBE_API_KEY: LLAVE_PRUEBA, YOUTUBE_BASE_URL: base } });
  let err = '';
  hijo.stderr.on('data', (b) => (err += b));
  const codigo = await new Promise((ok) => hijo.on('close', ok));
  srv.close();
  assert.equal(codigo, 2);
  assert.match(err, /403/);
  assert.ok(!err.includes(LLAVE_PRUEBA));
});

test('CLI: 0 si todo es CC, 1 si algo pide «sí», 2 por uso, --help', () => {
  const d = dir();
  fs.writeFileSync(path.join(d, 'r.json'), JSON.stringify(RESPUESTA));
  const sinLlave = { ...process.env };
  delete sinLlave.YOUTUBE_API_KEY;
  let r = spawnSync(process.execPath, [SCRIPT, '--fuentes', path.join(d, 'fuentes.md'), '--offline', path.join(d, 'r.json')], { encoding: 'utf8', env: sinLlave });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /PIDE SÍ/);
  assert.match(r.stdout, /Crédito para copiar/);
  r = spawnSync(process.execPath, [SCRIPT, '--ids', 'zzAAAAAAAA1', '--offline', path.join(d, 'r.json')], { encoding: 'utf8', env: sinLlave });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  fs.writeFileSync(path.join(d, 'roto.json'), '{');
  r = spawnSync(process.execPath, [SCRIPT, '--ids', 'zzAAAAAAAA1', '--offline', path.join(d, 'roto.json')], { encoding: 'utf8', env: sinLlave });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--nada'], { encoding: 'utf8', env: sinLlave });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8', env: sinLlave });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /no es consejo legal/);
});
