// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// elegir-videos/estimar-cupo.mjs: tokens = segundos × 100; días de cupo contra 8 h; más de 20 videos o más de 8 h pide
// «sí» y propone piloto de 2; costo de videos propios desde precios.json con fuente y fecha; modelo sin precio queda
// [FALTA]. Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estimar, duracionesDeSeleccion, aSegundos, TOKENS_POR_S, TOPE_VIDEOS } from '../skills/elegir-videos/scripts/estimar-cupo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'elegir-videos', 'scripts', 'estimar-cupo.mjs');
const PRECIOS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'skills', 'elegir-videos', 'scripts', 'precios.json'), 'utf8'));
const correr = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, GEMINI_MODELO: '', ...env } });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cupo-'));

test('tokens y días de cupo', () => {
  const r = estimar([1200, 1800], { precios: PRECIOS });
  assert.equal(TOKENS_POR_S, 100);
  assert.equal(r.tokens, 300000);
  assert.equal(r.horas, 0.83);
  assert.equal(r.dias_de_cupo, 1);
  assert.equal(r.pide_si, false);
  assert.equal(r.costo, null);
  assert.match(r.avisos.join(' '), /vista previa/);
});

test('más de 20 videos pide «sí» y propone piloto de 2', () => {
  const r = estimar(Array(TOPE_VIDEOS + 1).fill(600), { precios: PRECIOS });
  assert.equal(r.pide_si, true);
  assert.match(r.razones.join(' '), /21 videos/);
  assert.equal(r.piloto.videos, 2);
  assert.equal(r.piloto.tokens, 120000);
  assert.equal(estimar(Array(TOPE_VIDEOS).fill(600)).pide_si, false);
});

test('más de 8 horas en el nivel gratis pide «sí»; en paga no', () => {
  const nueve = [3 * 3600, 3 * 3600, 3 * 3600];
  const g = estimar(nueve);
  assert.equal(g.pide_si, true);
  assert.equal(g.dias_de_cupo, 2);
  assert.equal(estimar(nueve, { nivel: 'paga' }).pide_si, false);
});

test('videos propios: costo desde precios.json con fuente y fecha', () => {
  const r = estimar([3600], { propios: true, precios: PRECIOS, modelo: 'gemini-3.5-flash-lite' });
  assert.equal(r.costo.usd_entrada, 0.108);
  assert.equal(r.costo.consultado, '2026-12-13');
  assert.match(r.costo.fuente, /aistudio\.google\.com\/docs\/pricing/);
  assert.match(r.avisos.join(' '), /llave de paga/);
  const sin = estimar([3600], { propios: true, precios: PRECIOS, modelo: 'gemini-x-inventado' });
  assert.equal(sin.costo, null);
  assert.match(sin.avisos.join(' '), /\[FALTA: precio de gemini-x-inventado/);
});

test('lee la selección de listar-canal: cuenta los marcados «entra»', () => {
  const sel = { videos: [{ duracion_s: 600, entra: true, apto: true }, { duracion_s: 900, entra: false, apto: true }, { duracion_s: null, entra: true }] };
  const r = duracionesDeSeleccion(sel);
  assert.deepEqual(r.duraciones, [600]);
  assert.equal(r.sinDuracion, 1);
  const sinMarcar = duracionesDeSeleccion({ videos: [{ duracion_s: 600, apto: true, entra: null }, { duracion_s: 50, apto: false, entra: null }] });
  assert.deepEqual(sinMarcar.duraciones, [600]);
  assert.equal(aSegundos('1:00:00'), 3600);
});

test('CLI: 0 si cabe, 1 si pide «sí», 2 en errores de uso', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--segundos', '10,-3']).status, 2);
  assert.equal(correr(['--segundos', '600', '--nivel', 'vip']).status, 2);
  const ok = correr(['--segundos', '600,12:30', '--json']);
  assert.equal(ok.status, 0, ok.stderr);
  const j = JSON.parse(ok.stdout);
  assert.equal(j.segundos, 1350);
  assert.equal(j.modelo, 'gemini-3.5-flash-lite');
  assert.equal(correr(['--segundos', Array(21).fill('60').join(',')]).status, 1);
  assert.equal(JSON.parse(correr(['--segundos', '60', '--json'], { GEMINI_MODELO: 'gemini-4-hydrogen' }).stdout).modelo, 'gemini-4-hydrogen');
  const sel = path.join(tmp, 'sel.json');
  fs.writeFileSync(sel, JSON.stringify({ videos: [{ duracion_s: 600, entra: true }] }));
  assert.equal(correr(['--seleccion', sel]).status, 0);
  fs.writeFileSync(sel, 'null');
  assert.equal(correr(['--seleccion', sel]).status, 1);
});
