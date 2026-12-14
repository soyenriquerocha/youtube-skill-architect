// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// pegar-transcripcion/parsear-transcripcion.mjs: marca en línea aparte o al inicio, M:SS, H:MM:SS y minutos mayores a
// 59; VTT y SRT; títulos de capítulo ignorados; sin marcas sale 1 y no inventa minutos; huecos y copia incompleta
// avisan. Los textos son ficticios, escritos para esta prueba.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { aSegundos, aMarca, normalizar, parsear, BLOQUE_S } from '../skills/pegar-transcripcion/scripts/parsear-transcripcion.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'pegar-transcripcion', 'scripts', 'parsear-transcripcion.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'parsear-'));
const archivo = (n, t) => { const r = path.join(tmp, n); fs.writeFileSync(r, t); return r; };
const correr = (args, entrada) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', input: entrada });

const PANEL = [
  'Introducción',
  '0:00', 'hola, hoy vamos a ver cómo escribir un correo en frío',
  '0:12', 'lo primero es decidir qué le vas a pedir al final',
  '0:31', 'una sola petición, no tres',
  'El asunto',
  '0:58', 'el asunto va corto y sin mayúsculas gritonas',
  '1:20', 'yo lo dejo en cinco palabras o menos',
].join('\n');

test('marcas en sus formatos, incluido minutos mayores a 59', () => {
  assert.equal(aSegundos('0:05'), 5);
  assert.equal(aSegundos('12:40'), 760);
  assert.equal(aSegundos('1:02:03'), 3723);
  assert.equal(aSegundos('75:30'), 4530);
  assert.equal(aSegundos('00:01:02.500'), 62);
  assert.equal(aSegundos('00:01:02,500'), 62);
  assert.equal(aSegundos('1:75'), null);
  assert.equal(aSegundos('hola'), null);
  assert.equal(aMarca(760), '12:40');
  assert.equal(aMarca(3723), '1:02:03');
});

test('normaliza sin acentos, mayúsculas ni puntuación', () => {
  assert.equal(normalizar('¿Qué PIDES, al final?'), 'que pides al final');
  assert.equal(normalizar('Año   niño'), 'ano nino');
});

test('panel con marca en línea aparte: bloques de 30 s y capítulos ignorados', () => {
  const r = parsear(PANEL);
  assert.equal(r.pasa, true);
  assert.equal(r.formato, 'panel');
  assert.equal(r.lineas_con_marca, 1);
  assert.match(r.avisos.join(' '), /2 línea\(s\) que parecen títulos de capítulo/);
  assert.deepEqual(r.bloques.map((b) => b.inicio), [0, 31, 80]);
  // Cada bloque termina donde empieza el siguiente, pero nunca dura más de BLOQUE_S.
  assert.ok(r.bloques.every((b, i, a) => b.fin === (i === a.length - 1 ? b.inicio + BLOQUE_S : Math.min(a[i + 1].inicio, b.inicio + BLOQUE_S))));
  assert.ok(!r.bloques.some((b) => /El asunto|Introducción/.test(b.texto)));
  assert.ok(BLOQUE_S === 30);
});

test('marca al inicio de la línea y video de más de una hora', () => {
  const t = '59:58 casi una hora\n1:00:05 ya pasamos la hora\n1:00:40 y seguimos con el cierre';
  const r = parsear(t, { duracion: 3650 });
  assert.equal(r.pasa, true);
  assert.deepEqual(r.bloques.map((b) => b.inicio), [3598, 3640]);
});

test('WEBVTT y SRT, con el eco de los subtítulos automáticos quitado', () => {
  const vtt = 'WEBVTT\nKind: captions\n\n00:00:01.000 --> 00:00:04.000\nprimera idea del video\n\n00:00:04.000 --> 00:00:07.000\nprimera idea del video\nsegunda parte\n\n00:00:40.000 --> 00:00:44.000\n<c>otra</c> cosa distinta\n';
  const r = parsear(vtt);
  assert.equal(r.formato, 'vtt');
  assert.equal(r.pasa, true);
  assert.equal(r.bloques[0].texto, 'primera idea del video segunda parte');
  assert.equal(r.bloques[1].inicio, 40);
  const srt = '1\n00:00:02,000 --> 00:00:05,000\nhola desde srt\n\n2\n00:00:35,500 --> 00:00:38,000\nsegundo bloque\n';
  const s = parsear(srt);
  assert.equal(s.formato, 'srt');
  assert.deepEqual(s.bloques.map((b) => b.inicio), [2, 35]);
});

test('sin marcas: no pasa y no inventa minutos', () => {
  const r = parsear('hola a todos\nhoy vamos a ver algo\nsin ninguna marca de tiempo');
  assert.equal(r.pasa, false);
  assert.equal(r.bloques.length, 0);
  assert.match(r.motivo, /Sin minuto no se puede citar/);
  const cli = correr(['--archivo', archivo('sin.txt', 'texto sin marcas\nmás texto\n')]);
  assert.equal(cli.status, 1);
});

test('pocas líneas con marca (menos de 60%) no pasa', () => {
  const t = '0:00 una línea con marca\notra sin marca\notra más sin marca\ny otra\n';
  const r = parsear(t);
  assert.equal(r.pasa, false);
  assert.match(r.motivo, /Solo 25%/);
});

test('huecos largos y copia incompleta avisan', () => {
  const t = '0:00 inicio\n0:20 sigue\n2:00 de pronto aquí\n2:10 fin de lo copiado';
  const r = parsear(t, { duracion: 600 });
  assert.equal(r.pasa, true);
  assert.equal(r.huecos.length, 1);
  assert.match(r.avisos.join(' '), /hueco/);
  assert.match(r.avisos.join(' '), /incompleta/);
});

test('un hueco de una hora parte tramos_leidos en dos y ningún bloque pasa de 30 s', () => {
  const t = '0:00 arranca la clase\n0:04 sigue la idea\n1:02:03 aquí retoma después del hueco';
  const r = parsear(t);
  assert.equal(r.pasa, true);
  assert.equal(r.tramos_leidos.length, 2);
  assert.deepEqual(r.tramos_leidos, [[0, 34], [3723, 3753]]);
  for (const b of r.bloques) assert.ok(b.fin - b.inicio <= BLOQUE_S, `bloque ${b.inicio}-${b.fin}`);
  // La CLI escribe los mismos tramos en el formato de corpus.
  const res = correr(['--json'], t);
  assert.equal(res.status, 0);
  assert.equal(JSON.parse(res.stdout).tramos_leidos.length, 2);
});

test('CLI: --help 0, opciones malas 2, guarda el formato de corpus con --salida', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr(['--nada']).status, 2);
  assert.equal(correr(['--fuente', 'X3', '--archivo', archivo('p.txt', PANEL)]).status, 2);
  assert.equal(correr(['--archivo', path.join(tmp, 'no-existe.txt')]).status, 2);
  assert.equal(correr(['--duracion', 'mucho', '--archivo', archivo('p2.txt', PANEL)]).status, 2);
  const salida = path.join(tmp, 'bloques', 'F2.json');
  const r = correr(['--archivo', archivo('p3.txt', PANEL), '--fuente', 'F2', '--url', 'https://www.youtube.com/watch?v=zzDemo00001', '--canal', 'Canal Demo', '--salida', salida, '--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(fs.readFileSync(salida, 'utf8'));
  assert.equal(j.fuente, 'F2');
  assert.equal(j.via, 'pegada');
  assert.equal(j.video_id, 'zzDemo00001');
  assert.ok(Array.isArray(j.bloques) && j.bloques.length === 3);
  assert.ok(j.bloques.every((b) => Number.isInteger(b.inicio) && typeof b.texto === 'string'));
});

test('CLI: lee de la entrada estándar', () => {
  const r = correr(['--json'], '0:00 hola\n0:40 adiós\n');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).bloques.length, 2);
});

test('el ejemplo de references/como-copiar-la-transcripcion.md pasa (lo que se enseña se cumple)', () => {
  const ref = fs.readFileSync(path.join(RAIZ, 'skills', 'pegar-transcripcion', 'references', 'como-copiar-la-transcripcion.md'), 'utf8');
  const ejemplo = ref.match(/```text\n([\s\S]*?)```/)[1];
  const r = parsear(ejemplo);
  assert.equal(r.pasa, true);
  assert.equal(r.lineas_con_marca, 1);
  assert.deepEqual(r.bloques.map((b) => b.inicio), [0, 31]);
  assert.match(r.bloques[1].texto, /una sola petición, no tres/);
});
