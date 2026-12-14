#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// parsear-transcripcion.mjs: convierte la transcripción que la persona pega (del panel «Mostrar transcripción») o un
// .vtt/.srt que exportó de su propio YouTube Studio en bloques con tiempo listos para citar. No baja nada ni abre
// YouTube: solo lee el texto que le das. Si el texto no trae marcas de tiempo, lo dice y no inventa minutos.
// Solo librería estándar de Node >= 20.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Largo de cada bloque citable, en segundos. Es la unidad mínima que se puede citar: lo bastante corta para ubicar
// una cita sin buscar mucho y lo bastante larga para que una frase hablada no quede partida entre dos bloques.
export const BLOQUE_S = 30;
// Fracción mínima de líneas de texto que deben traer marca de tiempo. Por debajo, el minuto de casi cualquier cita
// sería una adivinanza, así que el script no pasa.
export const MIN_LINEAS_CON_MARCA = 0.6;
// Silencio entre dos marcas seguidas que ya se ve sospechoso, en segundos. Es más largo que cualquier pausa normal
// al hablar: suele indicar que se copió solo una parte del panel o que hay un tramo de música.
export const HUECO_SOSPECHOSO_S = 45;
// Si la última marca queda a más de esta fracción del final del video, la copia probablemente está incompleta.
// La duración que da la API puede diferir cerca de 1 segundo de la real, así que el margen es amplio a propósito.
export const FINAL_TOLERANCIA = 0.1;
// Palabras como máximo para que una línea sin marca, pegada antes de una marca, se tome por título de capítulo.
// Los títulos de capítulo son cortos; una línea dicha suele ser más larga.
export const TITULO_MAX_PALABRAS = 6;

const AYUDA = `parsear-transcripcion.mjs: convierte una transcripción pegada en bloques con tiempo para citar

Uso:
  node parsear-transcripcion.mjs --archivo <texto.txt|.vtt|.srt> [opciones]
  cat texto.txt | node parsear-transcripcion.mjs [opciones]

Opciones:
  --fuente F<n>          Número de fuente (por ejemplo F3). Por defecto F1.
  --url <link>           Link del video (para armar el link con minuto).
  --titulo "<texto>"     Título del video.      --canal "<texto>"   Canal.
  --idioma <código>      Idioma de lo dicho (por ejemplo es). Por defecto es.
  --duracion <seg|H:MM:SS>  Duración del video: avisa si la copia parece incompleta.
  --salida <archivo.json>   Guarda el resultado (formato de corpus) en ese archivo.
  --json                 Imprime el resultado completo en JSON.
  --help                 Esta ayuda.

Acepta: marca en línea aparte o al inicio de la línea, M:SS, MM:SS, H:MM:SS y minutos mayores a 59 (75:30),
WEBVTT y SRT. Ignora títulos de capítulo. Junta lo dicho en bloques de ${BLOQUE_S} s como máximo.
Pasa si al menos ${Math.round(MIN_LINEAS_CON_MARCA * 100)}% de las líneas de texto traen marca. Avisa por huecos de más de
${HUECO_SOSPECHOSO_S} s y, con --duracion, si la última marca queda a más de ${Math.round(FINAL_TOLERANCIA * 100)}% del final.

Salida: 0 = bloques listos · 1 = sin marcas suficientes (sin minuto no se puede citar) · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Utilidades compartidas (misma normalización que buscar-frase.mjs y el comprobador de citas)
// ---------------------------------------------------------------------------------------------------------------
/** Minúsculas, sin acentos ni puntuación, espacios simples. Así se compara español con errores de subtítulos. */
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** «12:40» → 760 · «1:02:03» → 3723 · «75:30» → 4530 · «00:01:02.500» → 62. Devuelve null si no es una marca. */
export function aSegundos(marca) {
  const t = String(marca ?? '').trim().replace(',', '.');
  if (/^\d+$/.test(t)) return Number(t);
  const m = t.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/);
  if (!m) return null;
  const [a, b, c] = [Number(m[1]), Number(m[2]), m[3] === undefined ? null : Number(m[3])];
  if (b > 59 || (c !== null && c > 59)) return null;
  return c === null ? a * 60 + b : a * 3600 + b * 60 + c;
}

/** 760 → «12:40» · 3723 → «1:02:03». */
export function aMarca(seg) {
  const s = Math.max(0, Math.floor(seg));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Lectura de formatos
// ---------------------------------------------------------------------------------------------------------------
const RE_MARCA_SOLA = /^\s*\(?\[?(\d{1,3}:\d{2}(?::\d{2})?)\]?\)?\s*$/;
const RE_MARCA_INICIO = /^\s*\(?\[?(\d{1,3}:\d{2}(?::\d{2})?)\]?\)?\s*[-–—:]?\s+(\S.*)$/;
const RE_CUE = /^\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})/;
const RE_CAPITULO_EXPLICITO = /^\s*(?:cap[ií]tulo|chapter|secci[oó]n)\b/i;

const limpiarEtiquetas = (s) => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Lee .vtt o .srt: cada cue trae su inicio. */
function leerCues(lineas) {
  const segmentos = [];
  for (let i = 0; i < lineas.length; i++) {
    const m = lineas[i].match(RE_CUE);
    if (!m) continue;
    const texto = [];
    let j = i + 1;
    while (j < lineas.length && lineas[j].trim() !== '' && !RE_CUE.test(lineas[j])) texto.push(limpiarEtiquetas(lineas[j++]));
    i = j - 1;
    const t = texto.filter(Boolean).join(' ');
    if (t) segmentos.push({ inicio: aSegundos(m[1]), texto: t });
  }
  // Los subtítulos automáticos repiten la línea anterior en el siguiente cue: se quita el arrastre.
  const sinEco = [];
  for (const s of segmentos) {
    const prev = sinEco[sinEco.length - 1];
    if (prev && s.texto === prev.texto) continue;
    if (prev && s.texto.startsWith(prev.texto + ' ')) s.texto = s.texto.slice(prev.texto.length + 1);
    sinEco.push(s);
  }
  return { segmentos: sinEco, lineasTexto: sinEco.length, conMarca: sinEco.length, capitulos: 0 };
}

/** Lee lo pegado del panel: marca sola en su línea (el texto va abajo) o marca al inicio de la línea. */
function leerPanel(lineas) {
  const segmentos = [];
  let capitulos = 0;
  let lineasTexto = 0;
  let conMarca = 0;
  let pendiente = null; // marca sola que espera su texto
  let ultimoConMarca = false;
  const utiles = lineas.map((l) => l.replace(/ /g, ' ').trim()).filter((l) => l !== '');
  for (let i = 0; i < utiles.length; i++) {
    const l = utiles[i];
    const sola = l.match(RE_MARCA_SOLA);
    if (sola && aSegundos(sola[1]) !== null) {
      pendiente = aSegundos(sola[1]);
      continue;
    }
    const inicio = l.match(RE_MARCA_INICIO);
    if (inicio && aSegundos(inicio[1]) !== null) {
      segmentos.push({ inicio: aSegundos(inicio[1]), texto: inicio[2].trim() });
      lineasTexto++; conMarca++; pendiente = null; ultimoConMarca = true;
      continue;
    }
    // Línea sin marca.
    if (pendiente !== null) {
      segmentos.push({ inicio: pendiente, texto: l });
      lineasTexto++; conMarca++; pendiente = null; ultimoConMarca = true;
      continue;
    }
    const sigueMarca = i + 1 < utiles.length && (RE_MARCA_SOLA.test(utiles[i + 1]) || RE_MARCA_INICIO.test(utiles[i + 1]));
    const palabras = l.split(/\s+/).length;
    const pareceTitulo = RE_CAPITULO_EXPLICITO.test(l)
      || (sigueMarca && (ultimoConMarca || segmentos.length === 0) && palabras <= TITULO_MAX_PALABRAS
        && !/[.,;:!?…]$/.test(l) && /^\p{Lu}/u.test(l));
    if (pareceTitulo) {
      capitulos++;
      continue;
    }
    lineasTexto++;
    ultimoConMarca = false;
    // Texto sin marca: se pega al segmento anterior para no perderlo, pero no cuenta como línea con marca.
    if (segmentos.length) segmentos[segmentos.length - 1].texto += ' ' + l;
  }
  return { segmentos, lineasTexto, conMarca, capitulos };
}

/** Detecta el formato y devuelve segmentos {inicio, texto}. */
export function leerTexto(texto) {
  const lineas = String(texto ?? '').replace(/^﻿/, '').split(/\r?\n/);
  const esCues = lineas.some((l) => RE_CUE.test(l));
  const r = esCues ? leerCues(lineas) : leerPanel(lineas);
  return { formato: esCues ? (/^\s*WEBVTT/.test(lineas[0] ?? '') ? 'vtt' : 'srt') : 'panel', ...r };
}

/** Junta segmentos en bloques de BLOQUE_S segundos. */
export function armarBloques(segmentos) {
  const bloques = [];
  let actual = null;
  for (const s of segmentos) {
    if (!actual || s.inicio >= actual.inicio + BLOQUE_S) {
      if (actual) bloques.push(actual);
      actual = { inicio: s.inicio, texto: s.texto };
    } else {
      actual.texto += ' ' + s.texto;
    }
  }
  if (actual) bloques.push(actual);
  return bloques.map((b, i) => ({
    inicio: b.inicio,
    // Ningún bloque dura más de BLOQUE_S: si después viene un hueco, el bloque no se estira para taparlo.
    fin: i + 1 < bloques.length ? Math.min(bloques[i + 1].inicio, b.inicio + BLOQUE_S) : b.inicio + BLOQUE_S,
    marca: aMarca(b.inicio),
    texto: b.texto.replace(/\s+/g, ' ').trim(),
  }));
}

/**
 * Tramos de verdad leídos: se corta en cada hueco de más de HUECO_SOSPECHOSO_S entre dos marcas seguidas, para que una
 * copia parcial del panel no cuente como video leído completo. Cada tramo termina BLOQUE_S después de su última marca
 * (sin pasarse del inicio del tramo siguiente). Recibe los segmentos ya ordenados por inicio.
 */
export function armarTramos(ordenados) {
  const tramos = [];
  let desde = null;
  let ultima = null;
  for (const s of ordenados) {
    if (desde === null) { desde = s.inicio; ultima = s.inicio; continue; }
    if (s.inicio - ultima > HUECO_SOSPECHOSO_S) {
      tramos.push([desde, Math.min(ultima + BLOQUE_S, s.inicio)]);
      desde = s.inicio;
    }
    ultima = s.inicio;
  }
  if (desde !== null) tramos.push([desde, ultima + BLOQUE_S]);
  return tramos;
}

/** Análisis completo: bloques, proporción de marcas, huecos y avisos. */
export function parsear(texto, { duracion = null } = {}) {
  const leido = leerTexto(texto);
  const avisos = [];
  const { segmentos } = leido;
  const proporcion = leido.lineasTexto ? leido.conMarca / leido.lineasTexto : 0;
  const huecos = [];
  let retrocesos = 0;
  for (let i = 1; i < segmentos.length; i++) {
    const d = segmentos[i].inicio - segmentos[i - 1].inicio;
    if (d < 0) retrocesos++;
    if (d > HUECO_SOSPECHOSO_S) huecos.push({ desde: aMarca(segmentos[i - 1].inicio), hasta: aMarca(segmentos[i].inicio), segundos: d });
  }
  if (retrocesos) avisos.push(`${retrocesos} marca(s) van hacia atrás: revisa si se mezclaron dos copias o dos videos.`);
  if (huecos.length) avisos.push(`${huecos.length} hueco(s) de más de ${HUECO_SOSPECHOSO_S} s sin texto (copia parcial o música): ${huecos.map((h) => `${h.desde}→${h.hasta}`).join(', ')}.`);
  if (leido.capitulos) avisos.push(`Ignoré ${leido.capitulos} línea(s) que parecen títulos de capítulo.`);
  const ultima = segmentos.length ? segmentos[segmentos.length - 1].inicio : null;
  if (duracion && ultima !== null) {
    if (ultima < duracion * (1 - FINAL_TOLERANCIA)) avisos.push(`La última marca (${aMarca(ultima)}) queda lejos del final (${aMarca(duracion)}): la copia parece incompleta.`);
    if (ultima > duracion + 2) avisos.push(`Hay marcas después del final del video (${aMarca(ultima)} contra ${aMarca(duracion)}): ¿es el video correcto?`);
  }
  const ordenados = [...segmentos].sort((a, b) => a.inicio - b.inicio);
  // Con la duración conocida, ni el último bloque ni el último tramo se estiran más allá del final del video.
  const tope = (ini, fin) => (duracion ? Math.min(fin, Math.max(duracion, ini)) : fin);
  const bloques = armarBloques(ordenados).map((b) => ({ ...b, fin: tope(b.inicio, b.fin) }));
  const tramos_leidos = armarTramos(ordenados).map(([a, b]) => [a, tope(a, b)]);
  const pasa = segmentos.length > 0 && proporcion >= MIN_LINEAS_CON_MARCA;
  let motivo = null;
  if (!segmentos.length) motivo = 'El texto no trae ninguna marca de tiempo. Sin minuto no se puede citar: vuelve a copiar el panel con las marcas visibles o usa Gemini con el link.';
  else if (!pasa) motivo = `Solo ${Math.round(proporcion * 100)}% de las líneas traen marca (mínimo ${Math.round(MIN_LINEAS_CON_MARCA * 100)}%). Los minutos serían adivinanza: vuelve a copiar con las marcas.`;
  return {
    pasa,
    motivo,
    formato: leido.formato,
    lineas_texto: leido.lineasTexto,
    lineas_con_marca: Number(proporcion.toFixed(3)),
    huecos,
    avisos,
    tramos_leidos,
    bloques,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

function leerArgs(argv) {
  const o = { fuente: 'F1', idioma: 'es' };
  const conValor = new Set(['--archivo', '--fuente', '--url', '--titulo', '--canal', '--idioma', '--duracion', '--salida']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (conValor.has(a)) {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else salirUso(`no conozco la opción «${a}»`);
  }
  return o;
}

function idDeVideo(url) {
  const m = String(url ?? '').match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/);
  return m ? m[1] : null;
}

async function principal() {
  const o = leerArgs(process.argv.slice(2));
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }
  if (!/^F\d+$/.test(o.fuente)) salirUso('--fuente debe ser F seguido de un número, por ejemplo F3');
  let duracion = null;
  if (o.duracion !== undefined) {
    duracion = aSegundos(o.duracion);
    if (duracion === null || duracion <= 0) salirUso('--duracion debe ser segundos o H:MM:SS');
  }
  let texto;
  if (o.archivo) {
    if (!fs.existsSync(o.archivo) || !fs.statSync(o.archivo).isFile()) salirUso(`no encuentro el archivo ${o.archivo}`);
    texto = fs.readFileSync(o.archivo, 'utf8');
  } else if (!process.stdin.isTTY) {
    texto = fs.readFileSync(0, 'utf8');
  } else salirUso('pásame --archivo o el texto por la entrada estándar');
  if (!texto.trim()) salirUso('el texto está vacío');

  const r = parsear(texto, { duracion });
  const video_id = idDeVideo(o.url);
  const corpus = {
    fuente: o.fuente,
    via: 'pegada',
    video_id,
    url: o.url ?? null,
    titulo: o.titulo ?? null,
    canal: o.canal ?? null,
    idioma: o.idioma,
    duracion_s: duracion,
    generado: new Date().toLocaleDateString('en-CA'),
    formato_origen: r.formato,
    lineas_con_marca: r.lineas_con_marca,
    tramos_leidos: r.tramos_leidos,
    avisos: r.avisos,
    ideas: [],
    bloques: r.bloques.map(({ inicio, fin, texto: t }) => ({ inicio, fin, texto: t })),
  };
  if (r.pasa && o.salida) {
    fs.mkdirSync(path.dirname(path.resolve(o.salida)), { recursive: true });
    fs.writeFileSync(o.salida, JSON.stringify(corpus, null, 2) + '\n');
  }
  if (o.json) {
    process.stdout.write(JSON.stringify({ pasa: r.pasa, motivo: r.motivo, huecos: r.huecos, ...corpus }, null, 2) + '\n');
  } else {
    const l = [];
    l.push(r.pasa ? `LISTO · ${o.fuente} · ${r.bloques.length} bloques de ${BLOQUE_S} s (formato ${r.formato})` : `NO PASA · ${o.fuente}`);
    l.push(`Líneas con marca: ${Math.round(r.lineas_con_marca * 100)}% de ${r.lineas_texto}`);
    if (r.motivo) l.push(r.motivo);
    for (const a of r.avisos) l.push(`Aviso: ${a}`);
    if (r.pasa) {
      for (const b of r.bloques.slice(0, 3)) l.push(`  [${o.fuente} · ${aMarca(b.inicio)}] ${b.texto.slice(0, 90)}${b.texto.length > 90 ? '…' : ''}`);
      if (r.bloques.length > 3) l.push(`  … y ${r.bloques.length - 3} bloques más.`);
      if (o.salida) l.push(`Guardado en ${o.salida}`);
    }
    process.stdout.write(l.join('\n') + '\n');
  }
  return r.pasa ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => process.exit(c), (e) => { process.stderr.write(`Error: ${e.message}\n`); process.exit(2); });
}
