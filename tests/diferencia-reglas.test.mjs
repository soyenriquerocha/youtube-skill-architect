// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/corregir-regla/scripts/diferencia-reglas.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { leerReglas, comparar } from '../skills/corregir-regla/scripts/diferencia-reglas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(AQUI, '..', 'skills', 'corregir-regla', 'scripts', 'diferencia-reglas.mjs');

const ANTES = `# Reglas

## Asunto
1. El asunto va corto y nombra algo del cliente [F1 · 0:35].
   Porqué: un asunto genérico parece masivo.
2. Nada de signos de exclamación en el asunto [F2 · 1:10].

## Cierre
3. Una sola pregunta al final, de sí o no [F1 · 12:40].
`;

test('leerReglas junta continuaciones, tema y etiquetas', () => {
  const rs = leerReglas(ANTES);
  assert.equal(rs.length, 3);
  assert.equal(rs[0].tema, 'Asunto');
  assert.match(rs[0].texto, /Porqué: un asunto genérico/);
  assert.deepEqual(rs[2].etiquetas, ['[F1 · 12:40]']);
  assert.equal(rs[2].nombre, '3');
});

test('leerReglas usa R<n> como nombre cuando está', () => {
  const rs = leerReglas('## Tema\n- **R7.** Algo [F1 · 0:10].\n- **R9.** Otra cosa, regla tuya.\n');
  assert.deepEqual(rs.map((r) => r.nombre), ['R7', 'R9']);
  assert.equal(rs[1].propia, true);
});

test('cambiar solo la regla nombrada pasa', () => {
  const despues = ANTES.replace('Una sola pregunta al final, de sí o no [F1 · 12:40].', 'Una sola pregunta al final, de sí o no, en su propio renglón [F1 · 12:52].');
  const r = comparar(ANTES, despues, ['3']);
  assert.equal(r.veredicto, 'PASA', JSON.stringify(r.fallas));
  assert.equal(r.cambiadas.length, 1);
  assert.equal(r.iguales, 2);
});

test('cambiar una regla no nombrada falla', () => {
  const despues = ANTES.replace('Nada de signos de exclamación en el asunto [F2 · 1:10].', 'Nada de signos de exclamación ni emojis en el asunto [F2 · 1:10].');
  const r = comparar(ANTES, despues, ['3']);
  assert.equal(r.veredicto, 'NO PASA');
  assert.match(r.fallas[0].mensaje, /cambió de texto y nadie la nombró/);
});

test('perder la etiqueta en una regla no nombrada falla y lo dice', () => {
  const despues = ANTES.replace(' [F2 · 1:10]', '');
  const r = comparar(ANTES, despues);
  assert.ok(r.fallas.some((f) => /cambió su etiqueta/.test(f.mensaje)));
});

test('borrar una regla no nombrada falla; nombrada pasa', () => {
  const despues = ANTES.replace('2. Nada de signos de exclamación en el asunto [F2 · 1:10].\n', '');
  assert.equal(comparar(ANTES, despues).veredicto, 'NO PASA');
  assert.equal(comparar(ANTES, despues, ['2']).veredicto, 'PASA');
});

test('regla nueva sin etiqueta ni «regla tuya» falla; con «regla tuya» pasa', () => {
  const sin = ANTES.replace('## Cierre\n', '## Cierre\n- Firma solo con el nombre de pila.\n');
  assert.equal(comparar(ANTES, sin).veredicto, 'NO PASA');
  const tuya = ANTES.replace('## Cierre\n', '## Cierre\n- Firma solo con el nombre de pila (regla tuya).\n');
  assert.equal(comparar(ANTES, tuya).veredicto, 'PASA');
});

test('regla nueva al pie o bajo una sección parche da aviso', () => {
  const pie = ANTES + '\n## Reglas aprendidas\n- Responde en menos de un día [F1 · 2:00].\n';
  const r = comparar(ANTES, pie);
  assert.equal(r.veredicto, 'PASA');
  assert.ok(r.avisos.some((a) => /sección al pie/.test(a.mensaje)));
  const suelta = '- Regla suelta [F1 · 0:01].\n' + ANTES;
  assert.ok(comparar(ANTES, suelta).avisos.some((a) => /fuera de cualquier tema/.test(a.mensaje)));
});

test('nombre inexistente en --cambia falla; nombrada sin cambio da aviso', () => {
  const r = comparar(ANTES, ANTES, ['9']);
  assert.equal(r.veredicto, 'NO PASA');
  const r2 = comparar(ANTES, ANTES, ['1']);
  assert.equal(r2.veredicto, 'PASA');
  assert.ok(r2.avisos.some((a) => /quedó igual/.test(a.mensaje)));
});

test('con R<n>, mover y reescribir la nombrada se sigue reconociendo', () => {
  const a = '## A\n- **R1.** Corto [F1 · 0:10].\n- **R2.** Pregunta final [F1 · 0:20].\n';
  const d = '## A\n- **R2.** Termina con una pregunta cerrada y concreta [F1 · 0:25].\n- **R1.** Corto [F1 · 0:10].\n';
  const r = comparar(a, d, ['R2']);
  assert.equal(r.veredicto, 'PASA', JSON.stringify(r.fallas));
  assert.deepEqual(r.cambiadas.map((x) => x.nombre), ['R2']);
});

test('archivos vacíos o basura no truenan y no pasan: sin reglas no hay nada que comparar', () => {
  assert.equal(comparar('', '').veredicto, 'NO PASA');
  assert.equal(comparar('\u0000\u0001basura', 'null').veredicto, 'NO PASA');
  assert.match(comparar(ANTES, '').fallas.map((f) => f.mensaje).join(' '), /borró todas/);
});

test('CLI: 0, 1, 2, --listar y --json', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-dif-'));
  const a = path.join(dir, 'antes.md');
  const d = path.join(dir, 'despues.md');
  fs.writeFileSync(a, ANTES);
  fs.writeFileSync(d, ANTES.replace('[F1 · 12:40]', '[F1 · 12:52]'));
  let r = spawnSync(process.execPath, [SCRIPT, '--antes', a, '--despues', d, '--cambia', '3'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout);
  r = spawnSync(process.execPath, [SCRIPT, '--antes', a, '--despues', d, '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.equal(JSON.parse(r.stdout).veredicto, 'NO PASA');
  r = spawnSync(process.execPath, [SCRIPT, '--listar', a], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /línea 4/);
  r = spawnSync(process.execPath, [SCRIPT, '--antes', a], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--antes', a, '--despues', path.join(dir, 'no.md')], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
});
