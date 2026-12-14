#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// muestrear-etiquetas.mjs: elige al azar, con semilla fija, unas cuantas etiquetas [F3 · 12:40] de la build y arma
// la hoja de revisión con el link al segundo exacto de cada una. Con la misma semilla, otra persona revisa la misma
// muestra. Lo usa probar-sin-contexto antes de que el verificador-de-fidelidad abra los videos. Sin red.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { etiquetasDe, leerFuentes, aMarca } from '../../comprobar-citas/scripts/comprobar-citas.mjs';

// ---------------------------------------------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------------------------------------------

// Mínimo de etiquetas en la muestra: con 5 cae al menos una por maestro en builds chicas de 2 a 4 fuentes.
export const MUESTRA_MIN = 5;
// Proporción: 15 % mantiene la revisión a mano en minutos aunque la build tenga cien etiquetas o más.
export const MUESTRA_PROP = 0.15;
// Extensiones que se leen como texto dentro de la build.
const EXT = new Set(['.md', '.markdown', '.txt']);

const AYUDA = `muestrear-etiquetas.mjs: muestra al azar (reproducible) de etiquetas para revisar a mano

Uso:
  node muestrear-etiquetas.mjs --build <carpeta> [--semilla <texto>] [--salida hoja.md] [--json]

Cuántas: el mayor entre ${MUESTRA_MIN} y el ${MUESTRA_PROP * 100} % del total, sin pasar del total.
Semilla: si no la das, sale de la lista de etiquetas (la misma build da la misma muestra). Se imprime siempre, para
que otra persona repita exactamente la misma revisión.
--salida escribe la hoja de revisión en markdown: por etiqueta, archivo:línea, la línea de la regla, el link al
segundo exacto y tres casillas (respalda · exagera o recorta · no lo dice).

Salida: 0 = ok · 1 = la build no tiene etiquetas o fuentes.md · 2 = error de uso.`;

/** Generador pseudoaleatorio con semilla (xorshift de 32 bits sembrado con SHA-256). */
export function generador(semilla) {
  const h = createHash('sha256').update(String(semilla)).digest();
  let x = h.readUInt32LE(0) || 0x9e3779b9;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x / 0x100000000;
  };
}

export function cuantas(total) {
  return Math.min(total, Math.max(MUESTRA_MIN, Math.ceil(total * MUESTRA_PROP)));
}

function recorrer(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== '.git' && e.name !== 'node_modules') recorrer(p, out);
    } else if (e.isFile() && EXT.has(path.extname(e.name).toLowerCase())) out.push(p);
  }
  return out;
}

/** Junta todas las etiquetas de la build con su archivo, línea y texto de la línea. */
export function juntar(build) {
  const raiz = path.resolve(build);
  const etiquetas = [];
  const fuentes = new Map();
  for (const a of recorrer(raiz).sort()) {
    const rel = path.relative(raiz, a).split(path.sep).join('/');
    const t = fs.readFileSync(a, 'utf8');
    if (path.basename(a).toLowerCase() === 'fuentes.md') {
      for (const [f, d] of leerFuentes(t)) if (!fuentes.has(f)) fuentes.set(f, d);
      continue;
    }
    const lineas = t.split(/\r?\n/);
    for (const e of etiquetasDe(t)) {
      etiquetas.push({ archivo: rel, linea: e.linea, fuente: e.fuente, marca: e.marca, segundo: e.segundo, texto: lineas[e.linea - 1].trim() });
    }
  }
  return { etiquetas, fuentes };
}

export function enlace(fuente, segundo) {
  if (!fuente || !fuente.video || segundo === null) return null;
  return `https://www.youtube.com/watch?v=${fuente.video}&t=${Math.round(segundo)}s`;
}

/** Elige la muestra. Mismo conjunto y misma semilla → misma muestra, en el orden de la build. */
export function muestrear(etiquetas, semilla) {
  const s = semilla ?? createHash('sha256').update(etiquetas.map((e) => `${e.archivo}:${e.linea}:${e.fuente}:${e.marca}`).join('\n')).digest('hex').slice(0, 12);
  const azar = generador(s);
  const idx = etiquetas.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const n = cuantas(etiquetas.length);
  const elegidas = idx.slice(0, n).sort((a, b) => a - b).map((i) => etiquetas[i]);
  return { semilla: String(s), total: etiquetas.length, n, elegidas };
}

export function hoja(m, fuentes, build) {
  const l = [];
  l.push('# Hoja de revisión de etiquetas');
  l.push('');
  l.push(`Build: \`${build}\` · ${m.n} de ${m.total} etiquetas · semilla \`${m.semilla}\``);
  l.push('');
  l.push('Abre cada link, escucha unos segundos antes y después, y marca una casilla. «Exagera o recorta» incluye');
  l.push('atribuirle al creador algo que no dijo así. Lo que no respalde la regla va a la lista de arreglos.');
  l.push('');
  m.elegidas.forEach((e, i) => {
    const f = fuentes.get(e.fuente);
    const link = enlace(f, e.segundo);
    l.push(`## ${i + 1}. [${e.fuente} · ${e.marca}] · ${e.archivo}:${e.linea}`);
    l.push('');
    l.push(`> ${e.texto}`);
    l.push('');
    l.push(link ? `Video: ${link}` : `Video: [FALTA: link de ${e.fuente} en fuentes.md; abre el archivo propio en ${aMarca(e.segundo ?? 0)}]`);
    if (f && f.titulo) l.push(`Título: ${f.titulo}${f.canal ? ` · ${f.canal}` : ''}`);
    l.push('');
    l.push('- [ ] respalda la regla');
    l.push('- [ ] exagera o recorta');
    l.push('- [ ] no lo dice');
    l.push('');
  });
  return l.join('\n');
}

function leerArgs(argv) {
  const op = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => {
      if (i + 1 >= argv.length) throw new Error(`Falta el valor de ${a}.`);
      return argv[++i];
    };
    if (a === '--help' || a === '-h') op.ayuda = true;
    else if (a === '--json') op.json = true;
    else if (a === '--build') op.build = sig();
    else if (a === '--semilla') op.semilla = sig();
    else if (a === '--salida') op.salida = sig();
    else throw new Error(`No conozco la opción ${a}. Usa --help.`);
  }
  return op;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let op;
  try {
    op = leerArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (op.ayuda) {
    console.log(AYUDA);
    process.exit(0);
  }
  if (!op.build || !fs.existsSync(op.build) || !fs.statSync(op.build).isDirectory()) {
    console.error('Falta --build <carpeta> o la carpeta no existe. Usa --help.');
    process.exit(2);
  }
  const { etiquetas, fuentes } = juntar(op.build);
  if (!fuentes.size) {
    console.error('La build no tiene fuentes.md con F1, F2…: no hay a dónde mandar los links.');
    process.exit(1);
  }
  if (!etiquetas.length) {
    console.error('La build no tiene etiquetas [F · momento]: no hay nada que muestrear.');
    process.exit(1);
  }
  const m = muestrear(etiquetas, op.semilla);
  const md = hoja(m, fuentes, op.build);
  if (op.salida) fs.writeFileSync(op.salida, md + '\n');
  if (op.json) {
    console.log(JSON.stringify({ semilla: m.semilla, total: m.total, n: m.n, elegidas: m.elegidas.map((e) => ({ ...e, enlace: enlace(fuentes.get(e.fuente), e.segundo) })) }, null, 2));
  } else {
    console.log(op.salida ? `Hoja escrita en ${op.salida}: ${m.n} de ${m.total} etiquetas · semilla ${m.semilla}` : md);
  }
  process.exit(0);
}
