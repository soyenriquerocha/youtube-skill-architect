#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// diferencia-reglas.mjs: compara la versión anterior y la nueva de reglas.md después de una corrección. Falla si una
// regla que nadie nombró cambió de texto, perdió su etiqueta o desapareció, y si una regla nueva o cambiada no dice
// de dónde sale (etiqueta [F3 · 12:40] o «regla tuya»). Avisa si las reglas nuevas quedaron pegadas al final, fuera
// de un tema. Sin red.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------------------------------------------

// Parecido mínimo (palabras compartidas sobre palabras de la más larga) para decir que una regla «cambió» en vez de
// «se borró y nació otra». 0.5: con la mitad de las palabras en común suele ser la misma idea reescrita.
export const PARECIDO_MIN = 0.5;
// Marca de una regla que viene de la persona y no de un video.
export const MARCA_PROPIA = /regla tuya/i;
const RE_ETQ = /\[F\d+\s*·\s*\d{1,3}:\d{2}(?::\d{2})?\]/g;
// Encabezados que delatan una «sección parche» al pie en lugar de agrupar por tema.
const RE_PARCHE = /^(?:reglas? (?:aprendidas?|nuevas?|extra)|correcciones|parches?|notas? (?:finales|extra)|otros?|varios)$/i;

const AYUDA = `diferencia-reglas.mjs: qué cambió entre dos versiones de reglas.md

Uso:
  node diferencia-reglas.mjs --antes <reglas-antes.md> --despues <reglas.md> [--cambia R4,7] [--json]
  node diferencia-reglas.mjs --listar <reglas.md>

Una regla es cada punto de lista (- , * o 1.) con sus renglones de continuación. Su nombre es «R<n>» si la regla
empieza con él (**R4.** …); si no, su número de orden en el archivo de antes (--listar te los enseña).
--cambia  las reglas que la corrección sí debía tocar (cambiar o borrar), separadas por coma.

Falla (sale 1) si: una regla no nombrada cambió de texto o desapareció · perdió o cambió su etiqueta · una regla
nueva o cambiada no trae etiqueta [F · momento] ni «regla tuya» · un nombre de --cambia no existe.
Avisa si: hay reglas nuevas fuera de cualquier tema (##) o bajo una sección parche al pie · una regla nombrada no cambió.

Salida: 0 = ok · 1 = no pasa · 2 = error de uso.`;

const norm = (s) => s.replace(/\s+/g, ' ').trim();
const palabras = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

/** Saca las reglas de un reglas.md con su tema, línea, nombre y etiquetas. */
export function leerReglas(texto) {
  const reglas = [];
  let tema = null;
  let actual = null;
  const lineas = String(texto).split(/\r?\n/);
  lineas.forEach((l, i) => {
    const h = l.match(/^#{2,6}\s+(.*)$/);
    if (h) {
      tema = h[1].trim();
      actual = null;
      return;
    }
    if (/^#\s/.test(l)) {
      actual = null;
      return;
    }
    const it = l.match(/^ {0,3}(?:[-*]|\d+[.)])\s+(.*)$/);
    if (it) {
      actual = { tema, linea: i + 1, crudo: it[1] };
      reglas.push(actual);
      return;
    }
    // Un renglón sangrado continúa la regla; uno en blanco no la corta; cualquier otro texto, sí.
    if (actual && /^\s+\S/.test(l)) actual.crudo += ' ' + l.trim();
    else if (l.trim()) actual = null;
  });
  return reglas.map((r, k) => {
    const texto2 = norm(r.crudo);
    const id = texto2.match(/^(?:\*\*|__)?(R\d+)\b/);
    return {
      nombre: id ? id[1] : String(k + 1),
      orden: k + 1,
      tema: r.tema,
      linea: r.linea,
      texto: texto2,
      etiquetas: (texto2.match(RE_ETQ) || []).map((e) => e.replace(/\s+/g, ' ')),
      propia: MARCA_PROPIA.test(texto2),
    };
  });
}

function parecido(a, b) {
  const A = new Set(palabras(a));
  const B = new Set(palabras(b));
  if (!A.size || !B.size) return 0;
  let comun = 0;
  for (const w of A) if (B.has(w)) comun++;
  return comun / Math.max(A.size, B.size);
}

/** Compara dos versiones. */
export function comparar(antesTxt, despuesTxt, cambia = []) {
  const antes = leerReglas(antesTxt);
  const despues = leerReglas(despuesTxt);
  const fallas = [];
  const avisos = [];
  const nombrados = new Set(cambia.map((c) => c.trim()).filter(Boolean));
  const conIds = antes.some((r) => /^R\d+$/.test(r.nombre));
  if (!antes.length) fallas.push({ linea: null, mensaje: 'El archivo de antes no trae ninguna regla (renglones «- …» o «**R1.** …» con su etiqueta): no hay nada que comparar.' });
  if (antes.length && !despues.length) fallas.push({ linea: null, mensaje: 'El archivo de después no trae ninguna regla: la corrección las borró todas.' });
  for (const n of nombrados) {
    if (!antes.some((r) => r.nombre === n || String(r.orden) === n)) fallas.push({ linea: null, mensaje: `«${n}» no es ninguna regla del archivo de antes (usa --listar).` });
  }
  const esNombrada = (r) => nombrados.has(r.nombre) || nombrados.has(String(r.orden));
  const usadas = new Set();
  const resultado = [];

  // 1) Iguales: mismo texto exacto.
  for (const r of antes) {
    const k = despues.findIndex((d, i) => !usadas.has(i) && d.texto === r.texto);
    if (k !== -1) {
      usadas.add(k);
      resultado.push({ estado: 'igual', antes: r, despues: despues[k] });
    }
  }
  // 2) Cambiadas: por nombre R<n> o por parecido.
  for (const r of antes) {
    if (resultado.some((x) => x.antes === r)) continue;
    let k = -1;
    if (conIds && /^R\d+$/.test(r.nombre)) k = despues.findIndex((d, i) => !usadas.has(i) && d.nombre === r.nombre);
    if (k === -1) {
      let mejor = 0;
      despues.forEach((d, i) => {
        if (usadas.has(i)) return;
        const p = parecido(r.texto, d.texto);
        if (p >= PARECIDO_MIN && p > mejor) { mejor = p; k = i; }
      });
    }
    if (k !== -1) {
      usadas.add(k);
      resultado.push({ estado: 'cambiada', antes: r, despues: despues[k] });
    } else {
      resultado.push({ estado: 'borrada', antes: r, despues: null });
    }
  }
  // 3) Nuevas.
  despues.forEach((d, i) => {
    if (!usadas.has(i)) resultado.push({ estado: 'nueva', antes: null, despues: d });
  });

  for (const x of resultado) {
    const etq = (r) => r.etiquetas.join(' ');
    if (x.estado === 'igual') {
      if (esNombrada(x.antes)) avisos.push({ linea: x.despues.linea, mensaje: `La regla ${x.antes.nombre} estaba nombrada para cambiar y quedó igual.` });
      continue;
    }
    if (x.estado === 'borrada') {
      if (!esNombrada(x.antes)) fallas.push({ linea: x.antes.linea, mensaje: `La regla ${x.antes.nombre} («${x.antes.texto.slice(0, 60)}») desapareció y nadie la nombró. Regrésala o nómbrala con --cambia.` });
      continue;
    }
    const d = x.despues;
    if (!d.etiquetas.length && !d.propia) {
      fallas.push({ linea: d.linea, mensaje: `La regla ${x.estado === 'nueva' ? 'nueva' : x.antes.nombre} no dice de dónde sale: ponle su etiqueta [F · momento] o escribe «regla tuya».` });
    }
    if (x.estado === 'cambiada') {
      if (!esNombrada(x.antes)) {
        const perdio = x.antes.etiquetas.length && etq(x.antes) !== etq(d);
        fallas.push({ linea: d.linea, mensaje: perdio
          ? `La regla ${x.antes.nombre} cambió su etiqueta (${etq(x.antes)} → ${etq(d) || 'ninguna'}) y nadie la nombró.`
          : `La regla ${x.antes.nombre} cambió de texto y nadie la nombró. Regrésala o nómbrala con --cambia.` });
      }
    } else {
      if (!d.tema) avisos.push({ linea: d.linea, mensaje: 'Regla nueva fuera de cualquier tema (##): agrúpala con las de su tema.' });
      else if (RE_PARCHE.test(d.tema)) avisos.push({ linea: d.linea, mensaje: `Regla nueva bajo «${d.tema}»: mejor junto a las de su tema que en una sección al pie.` });
    }
  }

  const cuenta = (e) => resultado.filter((x) => x.estado === e).length;
  return {
    veredicto: fallas.length ? 'NO PASA' : 'PASA',
    iguales: cuenta('igual'),
    cambiadas: resultado.filter((x) => x.estado === 'cambiada').map((x) => ({ nombre: x.antes.nombre, linea: x.despues.linea })),
    borradas: resultado.filter((x) => x.estado === 'borrada').map((x) => ({ nombre: x.antes.nombre, linea: x.antes.linea })),
    nuevas: resultado.filter((x) => x.estado === 'nueva').map((x) => ({ linea: x.despues.linea, tema: x.despues.tema })),
    fallas,
    avisos,
  };
}

function leerArgs(argv) {
  const op = { cambia: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => {
      if (i + 1 >= argv.length) throw new Error(`Falta el valor de ${a}.`);
      return argv[++i];
    };
    if (a === '--help' || a === '-h') op.ayuda = true;
    else if (a === '--json') op.json = true;
    else if (a === '--antes') op.antes = sig();
    else if (a === '--despues') op.despues = sig();
    else if (a === '--listar') op.listar = sig();
    else if (a === '--cambia') op.cambia.push(...sig().split(','));
    else throw new Error(`No conozco la opción ${a}. Usa --help.`);
  }
  return op;
}

function leer(p) {
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) throw new Error(`No encuentro el archivo: ${p}`);
  return fs.readFileSync(p, 'utf8');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let op;
  try {
    op = leerArgs(process.argv.slice(2));
    if (op.ayuda) {
      console.log(AYUDA);
      process.exit(0);
    }
    if (op.listar) {
      const rs = leerReglas(leer(op.listar));
      if (op.json) console.log(JSON.stringify(rs, null, 2));
      else for (const r of rs) console.log(`${r.nombre.padStart(4)}  línea ${r.linea}  [${r.tema ?? 'sin tema'}]  ${r.texto.slice(0, 90)}`);
      process.exit(0);
    }
    if (!op.antes || !op.despues) throw new Error('Faltan --antes y --despues. Usa --help.');
    op.antesTxt = leer(op.antes);
    op.despuesTxt = leer(op.despues);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const r = comparar(op.antesTxt, op.despuesTxt, op.cambia);
  if (op.json) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(r.veredicto);
    console.log(`Iguales: ${r.iguales} · cambiadas: ${r.cambiadas.length} · borradas: ${r.borradas.length} · nuevas: ${r.nuevas.length}`);
    for (const f of r.fallas) console.log(`  Falla${f.linea ? ` (línea ${f.linea})` : ''}: ${f.mensaje}`);
    for (const a of r.avisos) console.log(`  Aviso (línea ${a.linea}): ${a.mensaje}`);
  }
  process.exit(r.veredicto === 'PASA' ? 0 : 1);
}
