#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// buscar-frase.mjs: busca una frase en todo el corpus de la carpeta del puesto (los JSON de lecturas/ y bloques/) y
// devuelve en qué fuente y en qué segundo aparece, con el link al minuto. Cuenta canales distintos, no videos, para
// que dos videos del mismo creador no inflen un «lo dicen varios». Con --repetidas lista los tramos que se repiten
// entre fuentes. Solo lee archivos locales: no abre YouTube ni usa la red. Solo librería estándar de Node >= 20.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Palabras seguidas que forman un «tramo repetido» entre fuentes. Con menos salen falsos positivos con frases comunes
// del español («lo que tienes que hacer es»); con más se escapan paráfrasis copiadas entre creadores.
export const TRAMO_REPETIDO = 6;
// Fuentes distintas en las que debe aparecer un tramo para listarlo como repetido.
export const FUENTES_MIN_REPETIDO = 2;
// Cuántos tramos repetidos se muestran como máximo en texto (en --json salen todos): más de esto no se lee.
const MUESTRA_TEXTO = 25;
// Carpetas del corpus que se recorren dentro de la carpeta del puesto.
const CARPETAS_CORPUS = ['lecturas', 'bloques'];

const AYUDA = `buscar-frase.mjs: busca una frase en todo el corpus y dice fuente, segundo y link al minuto

Uso:
  node buscar-frase.mjs --corpus <carpeta del puesto> --frase "<frase>" [--json]
  node buscar-frase.mjs --corpus <carpeta del puesto> --repetidas [--json]

--corpus apunta a trabajo/<AAAA-MM-DD>-<puesto>/ (lee los JSON de ${CARPETAS_CORPUS.join('/ y ')}/) o directo a una
carpeta con JSON de corpus. Compara sin acentos, mayúsculas ni puntuación. La frase puede cruzar de un bloque al
siguiente.

Cuenta CANALES distintos (dos videos del mismo canal cuentan como uno). Antes de escribir «lo dicen N canales»,
corre esto y copia el número que sale.

--repetidas lista tramos de ${TRAMO_REPETIDO} palabras que aparecen en ${FUENTES_MIN_REPETIDO} o más fuentes: sirve para marcar
fuentes que se repiten entre sí.

Salida: 0 = encontrada (o lista de repetidas hecha) · 1 = la frase no está en el corpus · 2 = error de uso.`;

// Misma normalización que parsear-transcripcion.mjs y el comprobador de citas.
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function aMarca(seg) {
  const s = Math.max(0, Math.floor(seg));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

export function linkAlMinuto(videoId, seg) {
  return videoId ? `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(seg)}s` : null;
}

/** Junta los JSON de corpus de la carpeta. Cada fuente queda como lista de palabras con el segundo de su bloque. */
export function cargarCorpus(dir) {
  const archivos = [];
  const carpetas = CARPETAS_CORPUS.map((c) => path.join(dir, c)).filter((c) => fs.existsSync(c));
  const dondeBuscar = carpetas.length ? carpetas : [dir];
  for (const c of dondeBuscar) {
    for (const n of fs.readdirSync(c).sort()) if (n.endsWith('.json') && !n.endsWith('.parcial.json')) archivos.push(path.join(c, n));
  }
  const fuentes = new Map();
  const avisos = [];
  for (const a of archivos) {
    let j;
    try { j = JSON.parse(fs.readFileSync(a, 'utf8')); } catch { avisos.push(`${path.basename(a)} no es JSON válido: lo salté.`); continue; }
    if (!j || typeof j !== 'object' || Array.isArray(j) || !Array.isArray(j.bloques)) { avisos.push(`${path.basename(a)} no tiene «bloques»: lo salté.`); continue; }
    const id = typeof j.fuente === 'string' && /^F\d+$/.test(j.fuente) ? j.fuente : path.basename(a, '.json');
    if (fuentes.has(id)) { avisos.push(`${id} aparece en dos archivos; usé el primero (${fuentes.get(id).archivo}).`); continue; }
    const palabras = [];
    for (const b of j.bloques) {
      const seg = Number(b?.inicio);
      if (!Number.isFinite(seg)) continue;
      for (const p of normalizar(b.texto).split(' ').filter(Boolean)) palabras.push({ p, seg });
    }
    fuentes.set(id, {
      fuente: id,
      archivo: path.relative(dir, a) || path.basename(a),
      canal: j.canal ?? null,
      video_id: j.video_id ?? null,
      titulo: j.titulo ?? null,
      palabras,
    });
  }
  return { fuentes, avisos };
}

/** Clave de canal: el nombre normalizado; sin canal, la fuente cuenta sola. */
const claveCanal = (f) => (f.canal ? `canal:${normalizar(f.canal)}` : `fuente:${f.fuente}`);

/** Busca la frase en cada fuente. */
export function buscar(corpus, frase) {
  const objetivo = normalizar(frase).split(' ').filter(Boolean);
  const hallazgos = [];
  if (!objetivo.length) return { hallazgos, fuentes: 0, canales: 0, videos: 0 };
  for (const f of corpus.fuentes.values()) {
    const w = f.palabras;
    for (let i = 0; i + objetivo.length <= w.length; i++) {
      let ok = true;
      for (let k = 0; k < objetivo.length; k++) if (w[i + k].p !== objetivo[k]) { ok = false; break; }
      if (!ok) continue;
      const seg = w[i].seg;
      const desde = Math.max(0, i - 6);
      hallazgos.push({
        fuente: f.fuente,
        canal: f.canal,
        segundo: seg,
        marca: aMarca(seg),
        etiqueta: `[${f.fuente} · ${aMarca(seg)}]`,
        link: linkAlMinuto(f.video_id, seg),
        contexto: w.slice(desde, i + objetivo.length + 6).map((x) => x.p).join(' '),
      });
      i += objetivo.length - 1;
    }
  }
  const fuentesCon = new Set(hallazgos.map((h) => h.fuente));
  const canales = new Set([...fuentesCon].map((id) => claveCanal(corpus.fuentes.get(id))));
  const videos = new Set([...fuentesCon].map((id) => corpus.fuentes.get(id).video_id ?? id));
  return { hallazgos, fuentes: fuentesCon.size, canales: canales.size, videos: videos.size };
}

/** Tramos de TRAMO_REPETIDO palabras presentes en FUENTES_MIN_REPETIDO fuentes o más. Los tramos que se pisan en
 *  el mismo pasaje (mismas fuentes, posiciones seguidas) se juntan en uno solo, más largo. */
export function repetidas(corpus, n = TRAMO_REPETIDO) {
  const vistos = new Map(); // tramo → Map(fuente → índice de palabra)
  for (const f of corpus.fuentes.values()) {
    const w = f.palabras;
    for (let i = 0; i + n <= w.length; i++) {
      const tramo = w.slice(i, i + n).map((x) => x.p).join(' ');
      let m = vistos.get(tramo);
      if (!m) { m = new Map(); vistos.set(tramo, m); }
      if (!m.has(f.fuente)) m.set(f.fuente, i);
    }
  }
  const crudos = [];
  for (const [tramo, m] of vistos) {
    if (m.size < FUENTES_MIN_REPETIDO) continue;
    const ids = [...m.keys()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    crudos.push({ tramo, ids, pos: ids.map((id) => m.get(id)) });
  }
  // Orden por juego de fuentes y posición en la primera, para juntar rachas seguidas.
  crudos.sort((a, b) => a.ids.join().localeCompare(b.ids.join(), 'es', { numeric: true }) || a.pos[0] - b.pos[0]);
  const juntos = [];
  for (const c of crudos) {
    const prev = juntos[juntos.length - 1];
    const sigue = prev && prev.ids.join() === c.ids.join() && c.pos.every((p, k) => p === prev.fin[k] + 1);
    if (sigue) {
      prev.tramo += ' ' + c.tramo.split(' ').pop();
      prev.fin = c.pos;
    } else juntos.push({ tramo: c.tramo, ids: c.ids, pos: c.pos, fin: c.pos });
  }
  const lista = juntos.map((j) => {
    const donde = j.ids.map((id, k) => {
      const seg = corpus.fuentes.get(id).palabras[j.pos[k]].seg;
      return { fuente: id, segundo: seg, etiqueta: `[${id} · ${aMarca(seg)}]` };
    });
    const canales = new Set(j.ids.map((id) => claveCanal(corpus.fuentes.get(id))));
    return { tramo: j.tramo, palabras: j.tramo.split(' ').length, fuentes: j.ids.length, canales: canales.size, donde };
  });
  lista.sort((a, b) => b.fuentes - a.fuentes || b.palabras - a.palabras);
  // Pares de fuentes que comparten pasajes: señal de que una repite a la otra.
  const pares = new Map();
  for (const r of lista) {
    const ids = r.donde.map((d) => d.fuente);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const k = `${ids[i]}+${ids[j]}`;
      pares.set(k, (pares.get(k) ?? 0) + 1);
    }
  }
  return {
    tramos: lista,
    pares: [...pares].map(([par, pasajes]) => ({ par, pasajes })).sort((a, b) => b.pasajes - a.pasajes),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

function principal() {
  const argv = process.argv.slice(2);
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (a === '--repetidas') o.repetidas = true;
    else if (a === '--corpus' || a === '--frase') {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else salirUso(`no conozco la opción «${a}»`);
  }
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }
  if (!o.corpus) salirUso('falta --corpus');
  if (!fs.existsSync(o.corpus) || !fs.statSync(o.corpus).isDirectory()) salirUso(`no encuentro la carpeta ${o.corpus}`);
  if (!o.frase && !o.repetidas) salirUso('pásame --frase "<frase>" o --repetidas');
  if (o.frase !== undefined && !normalizar(o.frase)) salirUso('la frase quedó vacía al quitar puntuación');

  const corpus = cargarCorpus(o.corpus);
  if (!corpus.fuentes.size) salirUso('no encontré JSON de corpus con «bloques» en esa carpeta');

  if (o.repetidas) {
    const r = repetidas(corpus);
    if (o.json) process.stdout.write(JSON.stringify({ fuentes_en_corpus: corpus.fuentes.size, tramo_palabras: TRAMO_REPETIDO, ...r, avisos: corpus.avisos }, null, 2) + '\n');
    else {
      const l = [`Pasajes de ${TRAMO_REPETIDO}+ palabras en ${FUENTES_MIN_REPETIDO}+ fuentes: ${r.tramos.length} (de ${corpus.fuentes.size} fuentes)`];
      for (const t of r.tramos.slice(0, MUESTRA_TEXTO)) l.push(`  «${t.tramo}» · ${t.fuentes} fuentes, ${t.canales} canal(es) · ${t.donde.map((d) => d.etiqueta).join(' ')}`);
      if (r.tramos.length > MUESTRA_TEXTO) l.push(`  … y ${r.tramos.length - MUESTRA_TEXTO} más (usa --json para verlos todos).`);
      if (r.pares.length) l.push('Fuentes que comparten más pasajes:', ...r.pares.slice(0, 5).map((p) => `  ${p.par}: ${p.pasajes} pasaje(s)`));
      for (const a of corpus.avisos) l.push(`Aviso: ${a}`);
      process.stdout.write(l.join('\n') + '\n');
    }
    return 0;
  }

  const r = buscar(corpus, o.frase);
  if (o.json) process.stdout.write(JSON.stringify({ frase: o.frase, ...r, avisos: corpus.avisos }, null, 2) + '\n');
  else {
    const l = [];
    if (!r.hallazgos.length) l.push(`No está: «${o.frase}» no aparece en ninguna de las ${corpus.fuentes.size} fuentes.`);
    else {
      l.push(`«${o.frase}»: ${r.hallazgos.length} vez/veces · ${r.fuentes} fuente(s) · ${r.canales} canal(es) distintos`);
      for (const h of r.hallazgos) l.push(`  ${h.etiqueta}${h.canal ? ` ${h.canal}` : ''} · ${h.link ?? 'video propio, sin link'} · contexto: ${h.contexto}`);
    }
    for (const a of corpus.avisos) l.push(`Aviso: ${a}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  return r.hallazgos.length ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exit(principal()); } catch (e) { process.stderr.write(`Error: ${e.message}\n`); process.exit(2); }
}
