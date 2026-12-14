// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// cruzar-maestros/buscar-frase.mjs: encuentra la frase aunque cambien acentos o cruce dos bloques; cuenta canales y no
// videos; arma el link con &t=; --repetidas junta un pasaje compartido en uno solo. Corpus ficticio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cargarCorpus, buscar, repetidas, linkAlMinuto, TRAMO_REPETIDO } from '../skills/cruzar-maestros/scripts/buscar-frase.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'cruzar-maestros', 'scripts', 'buscar-frase.mjs');
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

function armarCorpus() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buscar-'));
  fs.mkdirSync(path.join(dir, 'lecturas'));
  fs.mkdirSync(path.join(dir, 'bloques'));
  const escribir = (sub, j) => fs.writeFileSync(path.join(dir, sub, `${j.fuente}.json`), JSON.stringify(j));
  // F1 y F2: mismo canal. F3: otro canal. Los tres dicen la frase de la petición única.
  escribir('lecturas', { fuente: 'F1', video_id: 'zzDemo00001', canal: 'Canal Uno', bloques: [
    { inicio: 0, fin: 30, texto: 'Hoy te enseño a cerrar un correo.' },
    { inicio: 30, fin: 60, texto: 'Pide una sola cosa al final, nada más.' },
  ] });
  escribir('lecturas', { fuente: 'F2', video_id: 'zzDemo00002', canal: 'Canal Uno', bloques: [
    { inicio: 120, fin: 150, texto: 'Como siempre digo: pide una sola' },
    { inicio: 150, fin: 180, texto: 'cosa al final y espera respuesta.' },
  ] });
  escribir('bloques', { fuente: 'F3', video_id: 'zzDemo00003', canal: 'Otro Canal', bloques: [
    { inicio: 600, fin: 630, texto: 'PÍDE UNA SOLA COSA AL FINAL, así de simple.' },
  ] });
  fs.writeFileSync(path.join(dir, 'bloques', 'roto.json'), '{ no es json');
  return dir;
}

test('busca sin acentos ni mayúsculas y cruza bloques', () => {
  const corpus = cargarCorpus(armarCorpus());
  const r = buscar(corpus, 'pide una sola cosa al final');
  assert.equal(r.hallazgos.length, 3);
  assert.equal(r.fuentes, 3);
  const f2 = r.hallazgos.find((h) => h.fuente === 'F2');
  assert.equal(f2.segundo, 120);
  assert.equal(f2.etiqueta, '[F2 · 2:00]');
  assert.match(corpus.avisos.join(' '), /roto\.json/);
});

test('cuenta canales distintos, no videos', () => {
  const r = buscar(cargarCorpus(armarCorpus()), 'pide una sola cosa al final');
  assert.equal(r.canales, 2);
  assert.equal(r.videos, 3);
});

test('link al minuto con &t= y sin link para videos propios', () => {
  assert.equal(linkAlMinuto('zzDemo00001', 125.7), 'https://www.youtube.com/watch?v=zzDemo00001&t=125s');
  assert.equal(linkAlMinuto(null, 10), null);
});

test('--repetidas junta el pasaje compartido en uno solo y cuenta canales', () => {
  const r = repetidas(cargarCorpus(armarCorpus()));
  assert.equal(TRAMO_REPETIDO, 6);
  assert.ok(r.tramos.length >= 1);
  const top = r.tramos[0];
  assert.equal(top.fuentes, 3);
  assert.equal(top.canales, 2);
  assert.match(top.tramo, /^pide una sola cosa al final/);
  assert.ok(r.pares.some((p) => p.par === 'F1+F2'));
});

test('CLI: 0 si encuentra, 1 si no, 2 en errores de uso', () => {
  const dir = armarCorpus();
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--corpus', dir]).status, 2);
  assert.equal(correr(['--corpus', path.join(dir, 'nada'), '--frase', 'x']).status, 2);
  assert.equal(correr(['--corpus', dir, '--frase', '¿?']).status, 2);
  const si = correr(['--corpus', dir, '--frase', 'Pide una sola cosa', '--json']);
  assert.equal(si.status, 0, si.stderr);
  assert.equal(JSON.parse(si.stdout).canales, 2);
  assert.equal(correr(['--corpus', dir, '--frase', 'esto nunca se dijo']).status, 1);
  const rep = correr(['--corpus', dir, '--repetidas']);
  assert.equal(rep.status, 0);
  assert.match(rep.stdout, /Pasajes de 6\+ palabras/);
});

test('carpeta sin corpus válido: error de uso', () => {
  const vacia = fs.mkdtempSync(path.join(os.tmpdir(), 'buscar-vacio-'));
  fs.writeFileSync(path.join(vacia, 'x.json'), '[]');
  assert.equal(correr(['--corpus', vacia, '--frase', 'hola']).status, 2);
});
