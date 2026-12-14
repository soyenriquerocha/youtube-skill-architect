// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/probar-sin-contexto/scripts/muestrear-etiquetas.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cuantas, muestrear, juntar, enlace, generador, hoja, MUESTRA_MIN } from '../skills/probar-sin-contexto/scripts/muestrear-etiquetas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(AQUI, '..', 'skills', 'probar-sin-contexto', 'scripts', 'muestrear-etiquetas.mjs');

function armar(n) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-muestra-'));
  const skill = path.join(raiz, '.claude', 'skills', 'revisar-guion');
  fs.mkdirSync(skill, { recursive: true });
  fs.writeFileSync(path.join(skill, 'fuentes.md'),
    '| F | Video | Título | Canal | Duración |\n|---|---|---|---|---|\n' +
    '| F1 | https://youtu.be/zzAAAAAAAA1 | Guion en tres actos | Canal Fulano | 30:00 |\n' +
    '| F2 | archivo propio: clase-03.mp4 | Mi clase 3 | Mío | 15:00 |\n');
  const reglas = Array.from({ length: n }, (_, i) => `${i + 1}. Regla número ${i + 1} [F${(i % 2) + 1} · ${i}:${String(i % 60).padStart(2, '0')}].`).join('\n');
  fs.writeFileSync(path.join(skill, 'reglas.md'), `# Reglas\n\n${reglas}\n`);
  return raiz;
}

test('cuántas: el mayor entre 5 y 15 %, sin pasar del total', () => {
  assert.equal(cuantas(0), 0);
  assert.equal(cuantas(3), 3);
  assert.equal(cuantas(5), MUESTRA_MIN);
  assert.equal(cuantas(20), 5);
  assert.equal(cuantas(40), 6);
  assert.equal(cuantas(100), 15);
});

test('el generador con la misma semilla repite la secuencia', () => {
  const a = generador('hola');
  const b = generador('hola');
  const c = generador('otra');
  const sa = [a(), a(), a()];
  assert.deepEqual(sa, [b(), b(), b()]);
  assert.notDeepEqual(sa, [c(), c(), c()]);
  for (const v of sa) assert.ok(v >= 0 && v < 1);
});

test('misma build y misma semilla dan la misma muestra; otra semilla, otra', () => {
  const { etiquetas } = juntar(armar(40));
  assert.equal(etiquetas.length, 40);
  const a = muestrear(etiquetas, 'x1');
  const b = muestrear(etiquetas, 'x1');
  const c = muestrear(etiquetas, 'x2');
  assert.equal(a.n, 6);
  assert.deepEqual(a.elegidas, b.elegidas);
  assert.notDeepEqual(a.elegidas.map((e) => e.linea), c.elegidas.map((e) => e.linea));
  assert.ok(a.elegidas.every((e, i, arr) => i === 0 || arr[i - 1].linea < e.linea || arr[i - 1].archivo !== e.archivo));
});

test('sin semilla, la semilla sale de la lista y es estable', () => {
  const { etiquetas } = juntar(armar(12));
  assert.equal(muestrear(etiquetas).semilla, muestrear(etiquetas).semilla);
});

test('enlace al segundo exacto; null si la fuente no es de YouTube', () => {
  const { fuentes } = juntar(armar(2));
  assert.equal(enlace(fuentes.get('F1'), 760), 'https://www.youtube.com/watch?v=zzAAAAAAAA1&t=760s');
  assert.equal(enlace(fuentes.get('F2'), 10), null);
  assert.equal(enlace(undefined, 10), null);
});

test('la hoja trae casillas, semilla y aviso cuando falta el link', () => {
  const raiz = armar(6);
  const { etiquetas, fuentes } = juntar(raiz);
  const md = hoja(muestrear(etiquetas, 's'), fuentes, raiz);
  assert.match(md, /semilla `s`/);
  assert.match(md, /- \[ \] respalda la regla/);
  assert.match(md, /&t=\d+s/);
  assert.match(md, /\[FALTA: link de F2/);
});

test('CLI: escribe la hoja, --json, 1 sin etiquetas, 2 por uso', () => {
  const raiz = armar(10);
  const salida = path.join(raiz, 'hoja.md');
  let r = spawnSync(process.execPath, [SCRIPT, '--build', raiz, '--semilla', 'abc', '--salida', salida], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.readFileSync(salida, 'utf8').includes('Hoja de revisión'));
  r = spawnSync(process.execPath, [SCRIPT, '--build', raiz, '--semilla', 'abc', '--json'], { encoding: 'utf8' });
  const j = JSON.parse(r.stdout);
  assert.equal(j.n, 5);
  assert.equal(j.semilla, 'abc');
  const vacia = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-muestra-vacia-'));
  fs.writeFileSync(path.join(vacia, 'fuentes.md'), '| F | Video |\n|---|---|\n| F1 | https://youtu.be/zzAAAAAAAA1 |\n');
  r = spawnSync(process.execPath, [SCRIPT, '--build', vacia], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  const sinFuentes = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-muestra-sf-'));
  r = spawnSync(process.execPath, [SCRIPT, '--build', sinFuentes], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  r = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--otra'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
});
