// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// fichar-video/validar-ficha.mjs: el ejemplo de references/esquema-de-ficha.md pasa; falla sin etiqueta, sin nivel,
// con otra fuente, fuera de la duración, con algo pagado como regla, con citas largas o con datos de terceros; avisa
// por tramos sin cubrir y por lectura pobre. Fichas ficticias.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validar, leerFicha, SECCIONES, NIVELES, CITA_MAX_PALABRAS } from '../skills/fichar-video/scripts/validar-ficha.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'fichar-video', 'scripts', 'validar-ficha.mjs');
const REFERENCIA = path.join(RAIZ, 'skills', 'fichar-video', 'references', 'esquema-de-ficha.md');
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

const EJEMPLO = fs.readFileSync(REFERENCIA, 'utf8').match(/```markdown\n([\s\S]*?)```/)[1];
const cambiar = (de, a) => { assert.ok(EJEMPLO.includes(de), de); return EJEMPLO.replace(de, a); };

test('el ejemplo de la referencia pasa (lo que se enseña se cumple)', () => {
  const r = validar(EJEMPLO);
  assert.deepEqual(r.errores, []);
  assert.equal(r.pasa, true);
  assert.equal(r.fuente, 'F1');
  assert.equal(r.candidatas, 2);
  assert.equal(SECCIONES.length, 9);
  assert.deepEqual(NIVELES, ['pantalla', 'ejemplo', 'dicho', 'pagado']);
  const f = leerFicha(EJEMPLO);
  assert.equal(f.campos['Sirve al puesto'].split(',')[0], 'alto');
});

test('línea sin etiqueta o sin nivel falla', () => {
  const sinEtiqueta = validar(cambiar('- [F1 · 4:05] (dicho) Pedir tres', '- (dicho) Pedir tres'));
  assert.equal(sinEtiqueta.pasa, false);
  assert.match(sinEtiqueta.errores.join(' '), /sin etiqueta/);
  const sinNivel = validar(cambiar('[F1 · 4:05] (dicho)', '[F1 · 4:05]'));
  assert.match(sinNivel.errores.join(' '), /nivel de evidencia/);
});

test('etiqueta de otra fuente o fuera de la duración falla', () => {
  assert.match(validar(cambiar('[F1 · 4:05]', '[F2 · 4:05]')).errores.join(' '), /apunta a F2/);
  assert.match(validar(cambiar('[F1 · 6:55]', '[F1 · 13:10]')).errores.join(' '), /después del final/);
  assert.equal(validar(cambiar('[F1 · 6:55]', '[F1 · 12:31]')).pasa, true, 'dentro de la gracia de 2 s');
});

test('algo pagado en «Candidatas a regla» falla', () => {
  const r = validar(cambiar('- [F1 · 0:31] (dicho) Cada correo', '- [F1 · 11:50] (pagado) Cada correo'));
  assert.match(r.errores.join(' '), /pagado no puede ser regla/);
});

test(`cita de más de ${CITA_MAX_PALABRAS} palabras falla`, () => {
  const larga = Array.from({ length: CITA_MAX_PALABRAS + 1 }, (_, i) => `palabra${i}`).join(' ');
  const r = validar(cambiar('«una sola petición, no tres»', `«${larga}»`));
  assert.match(r.errores.join(' '), /cita de 26 palabras/);
});

test('correos y teléfonos de terceros fallan', () => {
  assert.match(validar(cambiar('quitando dos párrafos', 'de fulano@ejemplo.dev quitando dos párrafos')).errores.join(' '), /correo/);
  assert.match(validar(cambiar('quitando dos párrafos', 'que contesta al 55 1234 5678 quitando dos párrafos')).errores.join(' '), /teléfono/);
});

test('faltan campos o secciones: falla', () => {
  assert.match(validar(cambiar('Habla: el dueño del canal (según el título)\n', '')).errores.join(' '), /«Habla:»/);
  assert.match(validar(cambiar('## Lo que se ve\n', '')).errores.join(' '), /## Lo que se ve/);
  assert.match(validar(cambiar('Vía: pegada', 'Vía: descargada')).errores.join(' '), /«Vía»/);
});

test('avisa por tramos leídos sin cubrir y por lectura pobre', () => {
  const lectura = { fuente: 'F1', duracion_s: 7200, tramos_leidos: [[0, 1200], [1200, 2400], [2400, 3600], [3600, 4800], [4800, 6000], [6000, 7200]] };
  const r = validar(cambiar('Duración: 12:30', 'Duración: 2:00:00'), { lectura });
  assert.equal(r.pasa, true);
  assert.match(r.avisos.join(' '), /tramo\(s\) leído\(s\) sin ninguna línea/);
  assert.match(r.avisos.join(' '), /lectura pobre/);
  assert.match(validar(EJEMPLO, { lectura: { fuente: 'F2' } }).errores.join(' '), /la lectura es de F2/);
});

test('CLI: archivo, carpeta del puesto y códigos de salida', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ficha-'));
  fs.mkdirSync(path.join(dir, 'fichas'));
  fs.mkdirSync(path.join(dir, 'bloques'));
  fs.writeFileSync(path.join(dir, 'fichas', 'F1.md'), EJEMPLO);
  fs.writeFileSync(path.join(dir, 'bloques', 'F1.json'), JSON.stringify({ fuente: 'F1', duracion_s: 750, tramos_leidos: [[0, 750]], bloques: [] }));
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--nada']).status, 2);
  assert.equal(correr([path.join(dir, 'no.md')]).status, 2);
  assert.equal(correr(['--duracion', 'x', path.join(dir, 'fichas', 'F1.md')]).status, 2);
  const ok = correr(['--carpeta', dir, '--json']);
  assert.equal(ok.status, 0, ok.stdout);
  assert.equal(JSON.parse(ok.stdout).pasa, true);
  fs.writeFileSync(path.join(dir, 'fichas', 'F2.md'), EJEMPLO.replace('# F1', '# F2'));
  const mal = correr(['--carpeta', dir]);
  assert.equal(mal.status, 1);
  assert.match(mal.stdout, /NO PASA/);
  fs.writeFileSync(path.join(dir, 'basura.json'), 'null');
  assert.equal(correr(['--lectura', path.join(dir, 'basura.json'), path.join(dir, 'fichas', 'F1.md')]).status, 1);
});
