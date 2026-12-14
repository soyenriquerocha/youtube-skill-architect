// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// elegir-videos/listar-canal.mjs: duración ISO 8601 en sus cuatro formas; P0D «no apto»; directos en curso o próximos
// fuera; «directo grabado», «posible corto» y «Gemini no lo lee por link»; canal → subidas → páginas de 50 → detalles;
// nunca search.list; la llave va en header y nunca sale en pantalla; sin llave solo links con [FALTA]; caché de 28 días.
// Ningún test llama a la red: servidor falso local y respuestas guardadas. Datos ficticios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { duracionIso, fila, leerCanal, leerPlaylist, idDeVideo, leerCache, sumarDias, MARCA_CORTO_S, CACHE_DIAS } from '../skills/elegir-videos/scripts/listar-canal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'elegir-videos', 'scripts', 'listar-canal.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'listar-'));
const LLAVE = 'llave-de-prueba-que-no-debe-salir';
const sinLlaves = { ...process.env, YOUTUBE_API_KEY: '', YOUTUBE_BASE_URL: '' };
const correr = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...sinLlaves, ...env } });
const correrAsync = (args, env) => new Promise((resolve) => {
  const p = spawn(process.execPath, [SCRIPT, ...args], { env: { ...sinLlaves, ...env } });
  let stdout = ''; let stderr = '';
  p.stdout.on('data', (d) => { stdout += d; });
  p.stderr.on('data', (d) => { stderr += d; });
  p.on('close', (status) => resolve({ status, stdout, stderr }));
});

const video = (id, extra = {}) => ({
  id,
  snippet: { title: `Video ${id}`, channelTitle: 'Canal Demo', channelId: 'UCzzzzzzzzzzzzzzzzzzzzzz', publishedAt: '2026-10-01T10:00:00Z', liveBroadcastContent: 'none', defaultAudioLanguage: 'es', ...(extra.snippet ?? {}) },
  contentDetails: { duration: 'PT12M30S', caption: 'true', licensedContent: false, ...(extra.contentDetails ?? {}) },
  status: { license: 'youtube', privacyStatus: 'public', ...(extra.status ?? {}) },
  ...(extra.liveStreamingDetails ? { liveStreamingDetails: extra.liveStreamingDetails } : {}),
});

test('duración ISO 8601 en sus cuatro formas', () => {
  assert.equal(duracionIso('PT12M30S'), 750);
  assert.equal(duracionIso('PT1H2M3S'), 3723);
  assert.equal(duracionIso('P1DT2H'), 93600);
  assert.equal(duracionIso('P2D'), 172800);
  assert.equal(duracionIso('P0D'), 0);
  assert.equal(duracionIso(undefined), null);
  assert.equal(duracionIso('PT'), null);
  assert.equal(duracionIso('basura'), null);
});

test('marcas y aptitud de cada fila', () => {
  assert.equal(fila(video('zzDemo00001')).apto, true);
  assert.equal(fila(video('zzDemo00002', { contentDetails: { duration: 'P0D' } })).apto, false);
  assert.equal(fila(video('zzDemo00003', { snippet: { liveBroadcastContent: 'live' } })).motivo, 'directo en curso');
  assert.equal(fila(video('zzDemo00004', { snippet: { liveBroadcastContent: 'upcoming' }, contentDetails: { duration: undefined } })).apto, false);
  assert.deepEqual(fila(video('zzDemo00005', { liveStreamingDetails: { actualStartTime: 'x' } })).marcas, ['directo grabado']);
  const corto = fila(video('zzDemo00006', { contentDetails: { duration: `PT${MARCA_CORTO_S - 1}S` } }));
  assert.ok(corto.marcas.includes('posible corto'));
  assert.equal(corto.apto, true, 'marca, no excluye');
  const noListado = fila(video('zzDemo00007', { status: { privacyStatus: 'unlisted' } }));
  assert.ok(noListado.marcas.includes('Gemini no lo lee por link'));
  const cc = fila(video('zzDemo00008', { status: { license: 'creativeCommon' }, contentDetails: { licensedContent: true, caption: 'false' } }));
  assert.equal(cc.licencia, 'creativeCommon');
  assert.equal(cc.reclamado, true);
  assert.equal(cc.subtitulos, false);
  assert.equal(cc.entra, null, 'la persona marca qué entra');
});

test('links, canales y playlists se reconocen', () => {
  assert.equal(idDeVideo('https://www.youtube.com/watch?v=zzDemo00001&t=30s'), 'zzDemo00001');
  assert.equal(idDeVideo('https://youtu.be/zzDemo00002'), 'zzDemo00002');
  assert.equal(idDeVideo('https://www.youtube.com/shorts/zzDemo00003'), 'zzDemo00003');
  assert.equal(idDeVideo('nada'), null);
  assert.deepEqual(leerCanal('https://www.youtube.com/@canal.demo'), { forHandle: '@canal.demo' });
  assert.deepEqual(leerCanal('UCzzzzzzzzzzzzzzzzzzzzzz'), { id: 'UCzzzzzzzzzzzzzzzzzzzzzz' });
  assert.ok(leerCanal('https://www.youtube.com/c/viejo').error);
  assert.equal(leerPlaylist('https://www.youtube.com/playlist?list=PLzzDemoLista01'), 'PLzzDemoLista01');
});

test(`caché de ${CACHE_DIAS} días`, () => {
  assert.equal(sumarDias('2026-12-13', CACHE_DIAS), '2027-01-10');
  const r = path.join(tmp, 'cache.json');
  fs.writeFileSync(r, JSON.stringify({ vence: '2027-01-10', videos: [] }));
  assert.ok(leerCache(r, '2027-01-10'));
  assert.equal(leerCache(r, '2027-01-11'), null);
  assert.equal(leerCache(path.join(tmp, 'no.json'), '2026-12-13'), null);
});

test('CLI con respuestas guardadas: canal → subidas → dos páginas → detalles', () => {
  const ids = Array.from({ length: 52 }, (_, i) => `zzDemo${String(i).padStart(5, '0')}`);
  const offline = {
    channels: [{ items: [{ snippet: { title: 'Canal Demo' }, contentDetails: { relatedPlaylists: { uploads: 'UUzzDemoSubidas' } } }] }],
    playlistItems: [
      { items: ids.slice(0, 50).map((v) => ({ contentDetails: { videoId: v } })), nextPageToken: 'p2' },
      { items: ids.slice(50).map((v) => ({ contentDetails: { videoId: v } })) },
    ],
    videos: [
      { items: ids.slice(0, 50).map((v, i) => video(v, i === 0 ? { contentDetails: { duration: 'P0D' } } : {})) },
      { items: ids.slice(50).map((v) => video(v)) },
    ],
  };
  const archivo = path.join(tmp, 'offline.json');
  fs.writeFileSync(archivo, JSON.stringify(offline));
  const salida = path.join(tmp, 'trabajo', 'seleccion.json');
  const r = correr(['--canal', '@canal.demo', '--offline', archivo, '--salida', salida, '--hoy', '2026-12-13', '--json']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const j = JSON.parse(r.stdout);
  assert.equal(j.videos.length, 52);
  assert.equal(j.aptos, 51);
  assert.equal(j.unidades, 5, '1 canal + 2 páginas + 2 grupos de detalles');
  assert.equal(j.vence, '2027-01-10');
  assert.equal(j.videos[0].fuente, 'F1');
  assert.ok(fs.existsSync(salida));
  const texto = correr(['--canal', '@canal.demo', '--offline', archivo, '--hoy', '2026-12-13']);
  assert.match(texto.stdout, /\| F1 \|/);
  assert.match(texto.stdout, /El script no elige por ti/);
});

test('CLI: lista vacía sale 1 y pide links', () => {
  const archivo = path.join(tmp, 'vacia.json');
  fs.writeFileSync(archivo, JSON.stringify({ playlistItems: [{ items: [] }] }));
  const r = correr(['--playlist', 'PLzzDemoLista01', '--offline', archivo]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /--links/);
});

test('CLI: links que no son de YouTube salen 1, no una tabla vacía', () => {
  const basura = path.join(tmp, 'basura.txt');
  fs.writeFileSync(basura, 'null\nesto no es un link\n');
  const r = correr(['--links', basura]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /NO PASA/);
});

test('CLI sin llave: canal es error de uso; links salen con [FALTA]', () => {
  const sin = correr(['--canal', '@canal.demo']);
  assert.equal(sin.status, 2);
  assert.match(sin.stderr, /YOUTUBE_API_KEY/);
  const links = path.join(tmp, 'links.txt');
  fs.writeFileSync(links, '# mis maestros\nhttps://youtu.be/zzDemo00001\nesto no es un link\n');
  const r = correr(['--links', links, '--video', 'https://www.youtube.com/watch?v=zzDemo00002', '--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.videos.length, 2);
  assert.equal(j.videos[0].duracion, '[FALTA]');
  assert.match(j.avisos.join(' '), /no reconozco/i);
});

test('CLI: errores de uso', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--canal', 'x', '--playlist', 'y']).status, 2);
  assert.equal(correr(['--video', 'https://youtu.be/zzDemo00001', '--hoy', '13/12/2026']).status, 2);
  assert.equal(correr(['--video', 'https://youtu.be/zzDemo00001', '--usadas-hoy', '1,000']).status, 2);
  assert.equal(correr(['--opcion-rara']).status, 2);
});

test('servidor falso: la llave va en header, nunca en la URL ni en pantalla; nunca search.list', async () => {
  const vistas = [];
  const srv = http.createServer((req, res) => {
    vistas.push({ url: req.url, llave: req.headers['x-goog-api-key'] });
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/videos')) res.end(JSON.stringify({ items: [video('zzDemo00001')] }));
    else if (req.url.startsWith('/playlistItems')) res.end(JSON.stringify({ items: [{ contentDetails: { videoId: 'zzDemo00001' } }] }));
    else { res.statusCode = 403; res.end(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } })); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const r = await correrAsync(['--playlist', 'PLzzDemoLista01', '--json'], { YOUTUBE_API_KEY: LLAVE, YOUTUBE_BASE_URL: base });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.ok(vistas.every((v) => v.llave === LLAVE));
    assert.ok(vistas.every((v) => !v.url.includes(LLAVE) && !v.url.startsWith('/search')));
    assert.ok(!r.stdout.includes(LLAVE) && !r.stderr.includes(LLAVE));
    const cupo = await correrAsync(['--canal', '@canal.demo'], { YOUTUBE_API_KEY: LLAVE, YOUTUBE_BASE_URL: base });
    assert.equal(cupo.status, 1);
    assert.match(cupo.stdout, /cupo del día/);
    assert.ok(!cupo.stdout.includes(LLAVE));
  } finally {
    srv.close();
  }
});
