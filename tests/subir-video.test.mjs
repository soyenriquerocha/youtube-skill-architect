// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// leer-videos/subir-video.mjs: tope de 2 GB y extensiones conocidas; sin --si solo muestra el plan (con el aviso de
// 48 h y del nivel gratis); con --si sube por el protocolo reanudable, espera ACTIVE, analiza y BORRA siempre, aunque
// el análisis falle; la llave nunca sale en pantalla. Servidor falso local, archivo ficticio de pocos bytes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validarArchivo, TOPE_ARCHIVO } from '../skills/leer-videos/scripts/subir-video.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'leer-videos', 'scripts', 'subir-video.mjs');
const LLAVE = 'llave-gemini-de-prueba-secreta';
const ENV = { ...process.env, GEMINI_API_KEY: '', GOOGLE_API_KEY: '', GEMINI_MODELO: '', GEMINI_BASE_URL: '', ARQ_ESPERA_FACTOR: '0' };
const correr = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...ENV, ...env } });
const correrAsync = (args, env = {}) => new Promise((resolve) => {
  const p = spawn(process.execPath, [SCRIPT, ...args], { env: { ...ENV, ...env } });
  let stdout = ''; let stderr = '';
  p.stdout.on('data', (d) => { stdout += d; });
  p.stderr.on('data', (d) => { stderr += d; });
  p.on('close', (status) => resolve({ status, stdout, stderr }));
});

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'subir-'));
const CLASE = path.join(dir, 'clase-demo.mp4');
fs.writeFileSync(CLASE, Buffer.from('contenido ficticio de un video de prueba'));

function respuestaGemini() {
  const obj = { idioma: 'es', bloques: [{ segundo: 0, texto: 'bienvenidos a la clase' }], ideas: [{ segundo: 12, cita: 'primero el objetivo', tipo: 'paso', idea: 'Define el objetivo', pantalla: '' }] };
  return { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] };
}

async function servidorArchivos({ fallarAnalisis = false } = {}) {
  const vistos = [];
  let consultas = 0;
  const srv = http.createServer((req, res) => {
    const trozos = [];
    req.on('data', (d) => trozos.push(d));
    req.on('end', () => {
      const cuerpo = Buffer.concat(trozos);
      vistos.push({ metodo: req.method, url: req.url, llave: req.headers['x-goog-api-key'], comando: req.headers['x-goog-upload-command'], bytes: cuerpo.length, cuerpo: cuerpo.toString() });
      res.setHeader('Content-Type', 'application/json');
      const base = `http://127.0.0.1:${srv.address().port}`;
      if (req.method === 'POST' && req.url === '/upload/v1beta/files') {
        res.setHeader('x-goog-upload-url', `${base}/subida/123`);
        return res.end('{}');
      }
      if (req.method === 'POST' && req.url === '/subida/123') return res.end(JSON.stringify({ file: { name: 'files/zz123', uri: `${base}/v1beta/files/zz123`, state: 'PROCESSING', mimeType: 'video/mp4' } }));
      if (req.method === 'GET' && req.url === '/v1beta/files/zz123') {
        consultas++;
        return res.end(JSON.stringify({ name: 'files/zz123', uri: `${base}/v1beta/files/zz123`, mimeType: 'video/mp4', state: consultas < 2 ? 'PROCESSING' : 'ACTIVE' }));
      }
      if (req.method === 'POST' && req.url.endsWith(':generateContent')) {
        if (fallarAnalisis) { res.statusCode = 403; return res.end('{}'); }
        return res.end(JSON.stringify(respuestaGemini()));
      }
      if (req.method === 'DELETE' && req.url === '/v1beta/files/zz123') return res.end('{}');
      res.statusCode = 404; res.end('{}');
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${srv.address().port}`, vistos, cerrar: () => srv.close() };
}

test('tope de 2 GB y extensiones', () => {
  assert.equal(TOPE_ARCHIVO, 2 * 1024 ** 3);
  assert.equal(validarArchivo(1000, 'a.mp4').ok, true);
  assert.equal(validarArchivo(TOPE_ARCHIVO + 1, 'a.mp4').ok, false);
  assert.equal(validarArchivo(1000, 'a.exe').ok, false);
  assert.equal(validarArchivo(0, 'a.mov').ok, false);
  assert.equal(validarArchivo(10, 'voz.m4a').mime, 'audio/mp4');
});

test('sin --si (o con --simular) solo muestra el plan con los avisos', () => {
  const r = correr(['--archivo', CLASE, '--duracion', '1:00', '--salida', path.join(dir, 'lecturas')]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /48 h/);
  assert.match(r.stdout, /nivel gratis/);
  assert.match(r.stdout, /--si/);
  const s = correr(['--archivo', CLASE, '--duracion', '60', '--simular', '--json']);
  assert.equal(s.status, 0);
  assert.equal(JSON.parse(s.stdout).plan, true);
});

test('errores de uso', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--archivo', CLASE]).status, 2, 'falta --duracion');
  assert.equal(correr(['--archivo', path.join(dir, 'no.mp4'), '--duracion', '60']).status, 2);
  assert.equal(correr(['--archivo', CLASE, '--duracion', '60', '--salida', dir, '--audio', '--si']).status, 2, '--audio con un mp4');
  assert.equal(correr(['--archivo', CLASE, '--duracion', '60', '--salida', dir, '--si']).status, 2, 'falta la llave');
  const raro = path.join(dir, 'notas.txt');
  fs.writeFileSync(raro, 'x');
  assert.equal(correr(['--archivo', raro, '--duracion', '60', '--salida', dir, '--si']).status, 1);
});

test('servidor falso: sube, espera ACTIVE, analiza, borra; la llave no sale en pantalla', async () => {
  const s = await servidorArchivos();
  const salida = path.join(dir, 'ok', 'lecturas');
  try {
    const r = await correrAsync(['--archivo', CLASE, '--duracion', '1:00', '--salida', salida, '--fuente', 'F4', '--si', '--json'], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: s.base });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const j = JSON.parse(r.stdout);
    assert.equal(j.borrado, true);
    const metodos = s.vistos.map((v) => `${v.metodo} ${v.url.split('?')[0]}`);
    assert.deepEqual(metodos.slice(0, 2), ['POST /upload/v1beta/files', 'POST /subida/123']);
    assert.equal(s.vistos[1].comando, 'upload, finalize');
    assert.equal(s.vistos[1].bytes, fs.statSync(CLASE).size);
    assert.ok(metodos.filter((m) => m === 'GET /v1beta/files/zz123').length >= 2, 'espera hasta ACTIVE');
    assert.equal(metodos[metodos.length - 1], 'DELETE /v1beta/files/zz123');
    const analisis = s.vistos.find((v) => v.url.endsWith(':generateContent'));
    assert.match(analisis.url, /gemini-3\.5-flash-lite/);
    assert.equal(JSON.parse(analisis.cuerpo).contents[0].parts[0].fileData.mimeType, 'video/mp4');
    assert.ok(s.vistos.every((v) => v.llave === LLAVE));
    assert.ok(!r.stdout.includes(LLAVE) && !r.stderr.includes(LLAVE));
    const lectura = JSON.parse(fs.readFileSync(path.join(salida, 'F4.json'), 'utf8'));
    assert.equal(lectura.via, 'propio');
    assert.equal(lectura.url, null);
    assert.equal(lectura.ideas[0].segundo, 12);
  } finally { s.cerrar(); }
});

test('servidor falso: si el análisis falla, igual borra el archivo', async () => {
  const s = await servidorArchivos({ fallarAnalisis: true });
  try {
    const r = await correrAsync(['--archivo', CLASE, '--duracion', '60', '--salida', path.join(dir, 'mal'), '--si'], { GEMINI_API_KEY: LLAVE, GEMINI_BASE_URL: s.base });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /Borré files\/zz123/);
    assert.ok(s.vistos.some((v) => v.metodo === 'DELETE'));
  } finally { s.cerrar(); }
});

test('--offline: no sube nada y deja la lectura', () => {
  const guardada = path.join(dir, 'resp.json');
  fs.writeFileSync(guardada, JSON.stringify(respuestaGemini()));
  const r = correr(['--archivo', CLASE, '--duracion', '60', '--salida', path.join(dir, 'off'), '--offline', guardada]);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(path.join(dir, 'off', 'F1.json')));
});
