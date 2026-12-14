#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// comprobar-citas.mjs: el veredicto por código sobre una build terminada (skill o agente hecho con videos). Revisa
// todos los archivos de la carpeta: que cada cita entre comillas con etiqueta [F3 · 12:40] esté en la transcripción
// cerca de ese momento, que cada etiqueta apunte a una fuente de fuentes.md y a un momento real, que no haya tramos
// largos copiados sin comillas, ni restos de plantilla, rutas personales o llaves. Solo librería estándar, sin red.
// Su límite, dicho siempre: confirma que la cita existe y que el momento es real, no que respalde la regla de al lado.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (todas juntas, cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Ventana alrededor del momento citado, a cada lado. 20 s cubren un bloque de 30 s de la transcripción pegada más el
// redondeo al segundo de Gemini; el 2 % de la duración crece con el video porque el desvío aparece en videos largos
// (60 min quedan en 72 s); el techo de 120 s impide que una cita «case» en cualquier parte de un video de horas.
// Es un punto de partida: no hay medición pública del error de minuto en español. Se cambia con --ventana.
export const VENTANA_MIN_S = 20;
export const VENTANA_PROP = 0.02;
export const VENTANA_MAX_S = 120;
// Cita máxima: aproximadamente una o dos frases. Una idea, no un pasaje. La ley no da cifra: es
// criterio prudente.
export const CITA_MAX_PALABRAS = 25;
// Cada trozo de una cita cortada con puntos suspensivos (…) necesita 4 palabras o más: con menos, casi cualquier par
// de palabras se encuentra en algún lado y el corte deja de probar nada.
export const TROZO_MIN_PALABRAS = 4;
// Copia sin comillas: 14 palabras seguidas iguales a una transcripción ya no son una frase hecha del oficio ni un
// nombre de producto largo (unos 6 s de habla), pero todavía no alcanzan una idea completa redactada igual.
export const COPIA_MAX_SEGUIDAS = 14;
// Tramo con el que se mide el parecido: 6 palabras. Con menos salen coincidencias por gramática común del español;
// con más se escapa la paráfrasis pegada.
export const TRAMO_PARECIDO = 6;
// Aviso si más del 10 % de las palabras de un archivo forman tramos que coinciden con las fuentes: la paráfrasis
// está demasiado pegada aunque ningún tramo llegue al tope.
export const PROPORCION_AVISO = 0.1;
// La proporción solo se mide en archivos de 80 palabras o más: en uno de tres renglones, un solo tramo ya pasa del 10 %.
export const PALABRAS_MIN_PROPORCION = 80;
// La duración que da YouTube puede diferir cerca de 1 s de la reproducción real; 2 s de margen evitan falsos «fuera
// del video» en la última frase.
export const TOLERANCIA_DURACION_S = 2;
// Si un bloque no dice dónde termina y es el último, se le dan 30 s: el mismo largo de bloque que usa la
// transcripción pegada.
export const FIN_BLOQUE_S = 30;
// Para adivinar el idioma de una cita se piden 4 palabras o más y 2 aciertos de ventaja: con menos, cualquier cita
// corta parece de cualquier idioma.
const IDIOMA_MIN_PALABRAS = 4;
const IDIOMA_VENTAJA = 2;

// Palabras de función propias de cada idioma (solo las que no comparte con los otros dos de la lista).
const FUNCION = {
  es: ['el', 'los', 'las', 'y', 'es', 'del', 'por', 'pero', 'cuando', 'muy', 'esto', 'tu', 'tienes', 'hay', 'su', 'lo', 'yo', 'si', 'ella', 'nada'],
  en: ['the', 'and', 'of', 'to', 'is', 'you', 'that', 'it', 'in', 'for', 'with', 'this', 'what', 'your', 'are', 'be', 'have', 'just', 'when', 'so'],
  pt: ['nao', 'voce', 'isso', 'muito', 'tambem', 'entao', 'ele', 'mas', 'sao', 'tem', 'aqui', 'esse', 'essa', 'pra', 'meu', 'seu', 'ou', 'foi', 'vai', 'nos'],
};

const EXT_TEXTO = new Set(['.md', '.markdown', '.txt', '.json', '.yaml', '.yml', '.csv', '.mjs', '.js', '.py', '.sh', '.html']);
const EXT_CORPUS = new Set(['.json', '.vtt', '.srt', '.txt']);
const CARPETAS_FUERA = new Set(['build', 'node_modules', '.git', '.respaldo']);

const LIMITE =
  'Límite: este script confirma que cada cita existe y que su momento es real; no confirma que ese momento respalde la regla de al lado. Eso lo revisa el verificador-de-fidelidad o una persona.';

const AYUDA = `comprobar-citas.mjs: veredicto por código sobre una build hecha con videos

Uso:
  node comprobar-citas.mjs --build <carpeta> --corpus <carpeta> [--ventana <s>] [--solo <ruta>]... [--json]
  node comprobar-citas.mjs --build <carpeta> --sin-corpus [--json]

--build    carpeta de la build (p. ej. trabajo/2026-12-13-ventas/build). Revisa todos sus archivos de texto.
           La lista de fuentes es el o los fuentes.md que haya dentro.
--corpus   carpeta con las lecturas y bloques (p. ej. trabajo/2026-12-13-ventas). Lee .json, .vtt, .srt y .txt con
           marcas de tiempo; se salta las carpetas build/, .git/ y .respaldo/.
--sin-corpus  revisa etiquetas, restos y llaves, pero no las citas ni la copia; el veredicto lo dice.
--ventana  segundos a cada lado del momento citado (por defecto: el mayor entre ${VENTANA_MIN_S} s y ${VENTANA_PROP * 100} % de la
           duración, con techo de ${VENTANA_MAX_S} s).
--solo     reporta solo fallas de esa ruta (relativa a la build); se puede repetir. Lo global se revisa igual.

Qué falla: cita sin encontrar en su ventana (y dice si está en otro momento, en otra fuente o en ninguna) · cita de
más de ${CITA_MAX_PALABRAS} palabras · trozo cortado con puntos suspensivos (…) de menos de ${TROZO_MIN_PALABRAS} palabras · cita en otro idioma que su fuente ·
${COPIA_MAX_SEGUIDAS} o más palabras seguidas de una transcripción fuera de una cita etiquetada · etiqueta a una fuente que no existe,
con rango o fuera de la duración · build sin ninguna etiqueta · huecos de plantilla (mayúsculas entre comillas angulares o dobles corchetes) · rutas personales ·
llaves de Google.
Avisos: fuentes sin usar · texto entre comillas que coincide con una fuente y no lleva etiqueta · más de ${PROPORCION_AVISO * 100} % de un
archivo en tramos de ${TRAMO_PARECIDO} palabras iguales a las fuentes · [FALTA: …] pendientes.

${LIMITE}

Salida: 0 = PASA · 1 = NO PASA · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------------------------------------------

const RE_PALABRA = /[\p{L}\p{N}\p{M}]+/gu;

/** Normaliza una palabra: sin acentos ni mayúsculas. */
export function normalizarPalabra(p) {
  return p.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Palabras normalizadas de un texto (sin acentos, mayúsculas ni puntuación). */
export function palabras(texto) {
  const out = [];
  for (const m of String(texto ?? '').matchAll(RE_PALABRA)) {
    const w = normalizarPalabra(m[0]);
    if (w) out.push(w);
  }
  return out;
}

/** Convierte «12:40», «1:02:03», «75:10» o un número a segundos. Devuelve null si no se entiende. */
export function aSegundos(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : null;
  const s = String(v ?? '').trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = s.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?(?:[.,](\d{1,3}))?$/);
  if (!m) return null;
  if (m[3] !== undefined) {
    if (Number(m[2]) > 59 || Number(m[3]) > 59) return null;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
  if (Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 760 → «12:40»; 3723 → «1:02:03». */
export function aMarca(seg) {
  const t = Math.max(0, Math.round(seg));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function idDeVideo(texto) {
  const m = String(texto ?? '').match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return m ? m[1] : null;
}

function idiomaBase(v) {
  const s = String(v ?? '').trim().toLowerCase();
  const m = s.match(/^([a-z]{2,3})(?:[-_][a-z0-9]+)?$/);
  if (m) return m[1];
  if (/espa[nñ]ol|spanish/.test(s)) return 'es';
  if (/ingl[eé]s|english/.test(s)) return 'en';
  if (/portugu[eê]s|portuguese/.test(s)) return 'pt';
  return null;
}

/** Adivina es/en/pt por palabras de función. null si no hay ventaja clara. */
export function adivinarIdioma(texto) {
  const ws = palabras(texto);
  if (ws.length < IDIOMA_MIN_PALABRAS) return null;
  const puntos = Object.entries(FUNCION).map(([id, lista]) => [id, ws.filter((w) => lista.includes(w)).length]);
  puntos.sort((a, b) => b[1] - a[1]);
  if (puntos[0][1] >= IDIOMA_VENTAJA && puntos[0][1] - puntos[1][1] >= IDIOMA_VENTAJA) return puntos[0][0];
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Etiquetas, citas y fuentes.md
// ---------------------------------------------------------------------------------------------------------------

export const RE_ETIQUETA = /\[F(\d+)\s*·\s*(\d{1,3}:\d{2}(?::\d{2})?)\]/g;
const RE_ETIQUETA_SOLA = new RegExp(`^${RE_ETIQUETA.source}$`);
// Algo que quiso ser etiqueta pero no tiene la forma: rangos, otro separador, dos momentos.
const RE_CASI_ETIQUETA = /\[F\d+\s*[·\-–—|,:;]\s*[^\]\n]*\]/g;
const SEP = String.raw`\s*[,;:—–-]?\s*\(?\s*`;
const ETQ = String.raw`\[F(\d+)\s*·\s*(\d{1,3}:\d{2}(?::\d{2})?)\]`;
const RE_CITAS = [
  new RegExp(String.raw`«([^«»\n]+)»` + SEP + ETQ, 'g'),
  new RegExp(String.raw`“([^“”\n]+)”` + SEP + ETQ, 'g'),
  new RegExp(String.raw`"([^"\n]+)"` + SEP + ETQ, 'g'),
];
const RE_COMILLAS_SUELTAS = [/«([^«»\n]+)»/g, /“([^“”\n]+)”/g, /"([^"\n]+)"/g];

function inicioDeLineas(texto) {
  const out = [0];
  for (let i = 0; i < texto.length; i++) if (texto[i] === '\n') out.push(i + 1);
  return out;
}
function lineaDe(inicios, offset) {
  let lo = 0;
  let hi = inicios.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (inicios[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** Todas las etiquetas bien formadas de un texto, con su línea. */
export function etiquetasDe(texto) {
  const inicios = inicioDeLineas(texto);
  const out = [];
  for (const m of texto.matchAll(RE_ETIQUETA)) {
    out.push({ fuente: `F${Number(m[1])}`, marca: m[2], segundo: aSegundos(m[2]), linea: lineaDe(inicios, m.index), indice: m.index });
  }
  return out;
}

/** Citas entre comillas seguidas de etiqueta. */
export function citasDe(texto) {
  const inicios = inicioDeLineas(texto);
  const out = [];
  for (const re of RE_CITAS) {
    for (const m of texto.matchAll(re)) {
      out.push({
        texto: m[1],
        fuente: `F${Number(m[2])}`,
        marca: m[3],
        segundo: aSegundos(m[3]),
        linea: lineaDe(inicios, m.index),
        desde: m.index,
        hasta: m.index + m[0].length,
      });
    }
  }
  return out.sort((a, b) => a.desde - b.desde);
}

function celdas(linea) {
  const s = linea.trim().replace(/^\|/, '').replace(/\|$/, '');
  return s.split('|').map((c) => c.trim());
}
function limpiarCelda(c) {
  return c.replace(/\*\*|__|`/g, '').trim();
}
const RE_F = /^\[?F(\d+)\]?$/;

/** Lee un fuentes.md (tabla o lista) y devuelve un mapa F<n> → datos. */
export function leerFuentes(texto) {
  const fuentes = new Map();
  const lineas = String(texto).split(/\r?\n/);
  let cab = null;
  const tomar = (f, datos, linea) => {
    if (!fuentes.has(f)) fuentes.set(f, { fuente: f, linea, ...datos });
    else fuentes.get(f).repetida = linea;
  };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (/^\s*\|/.test(l)) {
      const cs = celdas(l).map(limpiarCelda);
      if (cs.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) continue;
      const fi = cs.findIndex((c) => RE_F.test(c));
      if (fi === -1) {
        cab = cs.map((c) => normalizarPalabra(c));
        continue;
      }
      const col = (pistas) => {
        if (!cab) return null;
        const k = cab.findIndex((c) => pistas.some((p) => c.includes(p)));
        return k >= 0 && k < cs.length ? cs[k] : null;
      };
      const crudo = celdas(l).join(' | ');
      const durCelda = col(['duracion', 'duration', 'dura']) ?? cs.find((c) => /^\d{1,3}:\d{2}(:\d{2})?$/.test(c)) ?? null;
      tomar(`F${Number(cs[fi].match(RE_F)[1])}`, {
        video: idDeVideo(crudo),
        enlace: (crudo.match(/https?:\/\/[^\s)|>\]]+/) || [null])[0],
        titulo: col(['titulo', 'title']),
        canal: col(['canal', 'creador', 'channel', 'autor']),
        duracion_s: durCelda ? aSegundos(durCelda) : null,
        idioma: idiomaBase(col(['idioma', 'lengua', 'lang'])),
        licencia: col(['licencia', 'license']),
      }, i + 1);
      continue;
    }
    const lm = l.match(/^\s*(?:[-*]|\d+[.)])\s+(?:\*\*|__)?\[?F(\d+)\]?(?:\*\*|__)?\b(.*)$/);
    if (lm) {
      const resto = lm[2];
      const dur = resto.match(/duraci[oó]n:?\s*(\d{1,3}:\d{2}(?::\d{2})?)/i) || resto.match(/(?:^|[\s·|,(])(\d{1,3}:\d{2}(?::\d{2})?)(?=$|[\s·|,)])/);
      const idi = resto.match(/idioma:?\s*([A-Za-z]{2,3}(?:-[A-Za-z0-9]+)?)/i);
      const can = resto.match(/canal:?\s*([^·|\n]+?)\s*(?:[·|]|$)/i);
      const lic = resto.match(/licencia:?\s*([^·|\n]+?)\s*(?:[·|]|$)/i);
      tomar(`F${Number(lm[1])}`, {
        video: idDeVideo(resto),
        enlace: (resto.match(/https?:\/\/[^\s)|>\]]+/) || [null])[0],
        titulo: (resto.match(/\[([^\]]+)\]\(/) || [null, null])[1],
        canal: can ? can[1].trim() : null,
        duracion_s: dur ? aSegundos(dur[1]) : null,
        idioma: idi ? idiomaBase(idi[1]) : null,
        licencia: lic ? lic[1].trim() : null,
      }, i + 1);
    }
  }
  return fuentes;
}

// ---------------------------------------------------------------------------------------------------------------
// Corpus
// ---------------------------------------------------------------------------------------------------------------

const CLAVES_TIEMPO = ['inicio', 'segundo', 'seg', 's', 'start', 't', 'tiempo', 'marca', 'momento', 'offset'];
const CLAVES_FIN = ['fin', 'end', 'hasta'];
const CLAVES_TEXTO = ['texto', 'text', 'cita', 'frase', 'contenido'];

// Si un JSON trae la transcripción completa (bloques) y además ideas sueltas con su cita, se usa solo la
// transcripción: las citas sueltas repetirían texto y partirían en dos una cita que cruza de un bloque al siguiente.
const LISTAS_TRANSCRIPCION = ['bloques', 'segmentos', 'transcripcion'];

function segmentosDeJson(nodo, out, clave = null) {
  if (Array.isArray(nodo)) {
    for (const el of nodo) {
      if (el && typeof el === 'object' && !Array.isArray(el)) {
        const kt = CLAVES_TIEMPO.find((k) => k in el);
        const kx = CLAVES_TEXTO.find((k) => typeof el[k] === 'string');
        if (kt && kx) {
          const t = aSegundos(el[kt]);
          if (t !== null) {
            const kf = CLAVES_FIN.find((k) => k in el);
            out.push({ inicio: t, fin: kf ? aSegundos(el[kf]) : null, texto: el[kx], lista: clave });
            continue;
          }
        }
      }
      segmentosDeJson(el, out, clave);
    }
  } else if (nodo && typeof nodo === 'object') {
    for (const [k, v] of Object.entries(nodo)) if (v && typeof v === 'object') segmentosDeJson(v, out, k);
  }
}

function segmentosDeSubtitulos(texto) {
  const out = [];
  const bloques = texto.replace(/\r/g, '').split(/\n\s*\n/);
  for (const b of bloques) {
    const ls = b.split('\n');
    const k = ls.findIndex((l) => /-->/.test(l));
    if (k === -1) continue;
    const m = ls[k].match(/((?:\d+:)?\d{1,2}:\d{2})[.,]\d+\s*-->\s*((?:\d+:)?\d{1,2}:\d{2})/);
    if (!m) continue;
    const texto2 = ls.slice(k + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (texto2) out.push({ inicio: aSegundos(m[1]), fin: aSegundos(m[2]), texto: texto2 });
  }
  return out;
}

function segmentosDeTxt(texto) {
  const out = [];
  let actual = null;
  for (const l of texto.replace(/\r/g, '').split('\n')) {
    const m = l.match(/^\s*[[(]?(\d{1,3}:\d{2}(?::\d{2})?)[\])]?\s*(.*)$/);
    if (m && aSegundos(m[1]) !== null) {
      actual = { inicio: aSegundos(m[1]), fin: null, texto: m[2].trim() };
      out.push(actual);
    } else if (actual && l.trim()) {
      actual.texto += (actual.texto ? ' ' : '') + l.trim();
    }
  }
  return out.filter((s) => s.texto);
}

function recorrer(dir, saltar, out = []) {
  let entradas;
  try {
    entradas = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entradas) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (saltar(p, e.name)) continue;
      recorrer(p, saltar, out);
    } else if (e.isFile()) out.push(p);
  }
  return out;
}

/** Lee el corpus: una entrada por transcripción o lectura, con sus segmentos ordenados. */
export function leerCorpus(dir, { excluir = [] } = {}) {
  const fuera = excluir.map((x) => path.resolve(x));
  const archivos = recorrer(dir, (p, nombre) => CARPETAS_FUERA.has(nombre) || fuera.some((f) => path.resolve(p) === f));
  const docs = [];
  for (const a of archivos) {
    const ext = path.extname(a).toLowerCase();
    if (!EXT_CORPUS.has(ext)) continue;
    let crudo;
    try {
      crudo = fs.readFileSync(a, 'utf8');
    } catch {
      continue;
    }
    const meta = {};
    let segs = [];
    if (ext === '.json') {
      let j;
      try {
        j = JSON.parse(crudo);
      } catch {
        continue;
      }
      if (j && typeof j === 'object' && !Array.isArray(j)) {
        meta.fuente = typeof j.fuente === 'string' && /^F\d+$/i.test(j.fuente) ? `F${Number(j.fuente.slice(1))}` : null;
        meta.video = idDeVideo(j.url ?? j.link ?? j.enlace ?? '') ?? (typeof j.video_id === 'string' ? j.video_id : null) ??
          (typeof j.video === 'string' && /^[A-Za-z0-9_-]{11}$/.test(j.video) ? j.video : idDeVideo(j.video ?? ''));
        meta.idioma = idiomaBase(j.idioma ?? j.lang ?? j.language);
        meta.duracion_s = aSegundos(j.duracion_s ?? j.duracion ?? j.duration_s ?? '') ?? null;
      }
      segmentosDeJson(j, segs);
      const deTranscripcion = segs.filter((x) => LISTAS_TRANSCRIPCION.includes(x.lista));
      if (deTranscripcion.length) segs = deTranscripcion;
    } else if (ext === '.vtt' || ext === '.srt') {
      segs = segmentosDeSubtitulos(crudo);
    } else {
      segs = segmentosDeTxt(crudo);
    }
    if (!segs.length) continue;
    const base = path.basename(a, ext);
    if (!meta.fuente) {
      const mf = base.match(/(?:^|[^A-Za-z0-9])F(\d+)(?![0-9])/) || base.match(/^F(\d+)$/);
      if (mf) meta.fuente = `F${Number(mf[1])}`;
    }
    if (!meta.video && /^[A-Za-z0-9_-]{11}$/.test(base) && !/^F\d+$/.test(base)) meta.video = base;
    segs.sort((x, y) => x.inicio - y.inicio);
    segs.forEach((s, i) => {
      if (s.fin === null || s.fin === undefined || s.fin < s.inicio) s.fin = i + 1 < segs.length ? segs[i + 1].inicio : s.inicio + FIN_BLOQUE_S;
      s.palabras = palabras(s.texto);
    });
    docs.push({ archivo: a, ...meta, segmentos: segs });
  }
  return docs;
}

// ---------------------------------------------------------------------------------------------------------------
// Búsqueda
// ---------------------------------------------------------------------------------------------------------------

function buscarEnOrden(hay, trozos) {
  // hay: arreglo de palabras; trozos: arreglos de palabras. Devuelve el índice de la primera palabra o -1.
  let desde = 0;
  let primero = -1;
  for (const t of trozos) {
    let hallado = -1;
    for (let i = desde; i + t.length <= hay.length; i++) {
      let ok = true;
      for (let k = 0; k < t.length; k++) if (hay[i + k] !== t[k]) { ok = false; break; }
      if (ok) { hallado = i; break; }
    }
    if (hallado === -1) return -1;
    if (primero === -1) primero = hallado;
    desde = hallado + t.length;
  }
  return primero;
}

function textoDeTramo(segs, desde, hasta) {
  const ws = [];
  const tiempos = [];
  for (const s of segs) {
    if (s.inicio <= hasta && s.fin >= desde) {
      for (const w of s.palabras) { ws.push(w); tiempos.push(s.inicio); }
    }
  }
  return { ws, tiempos };
}

export function ventanaPara(duracion, fija) {
  if (Number.isFinite(fija) && fija >= 0) return fija;
  if (!Number.isFinite(duracion) || duracion <= 0) return VENTANA_MIN_S;
  return Math.min(VENTANA_MAX_S, Math.max(VENTANA_MIN_S, duracion * VENTANA_PROP));
}

// ---------------------------------------------------------------------------------------------------------------
// Comprobación
// ---------------------------------------------------------------------------------------------------------------

function esTexto(p) {
  return EXT_TEXTO.has(path.extname(p).toLowerCase()) || path.extname(p) === '';
}

function enCodigo(texto) {
  // Rangos [desde, hasta) dentro de bloques ``` … ```.
  const r = [];
  const re = /^```[^\n]*\n[\s\S]*?^```/gm;
  for (const m of texto.matchAll(re)) r.push([m.index, m.index + m[0].length]);
  return r;
}
const dentro = (rangos, i) => rangos.some(([a, b]) => i >= a && i < b);

/**
 * Comprueba una build. Devuelve el informe; no imprime nada.
 * opciones: { build, corpus, sinCorpus, ventana, solo }
 */
export function comprobar({ build, corpus = null, sinCorpus = false, ventana = null, solo = [] }) {
  const fallas = [];
  const avisos = [];
  const raiz = path.resolve(build);
  const archivos = recorrer(raiz, (p, n) => n === '.git' || n === 'node_modules').filter(esTexto).sort();
  const rel = (p) => path.relative(raiz, p).split(path.sep).join('/');
  const textos = new Map();
  for (const a of archivos) {
    let t;
    try {
      t = fs.readFileSync(a, 'utf8');
    } catch {
      continue;
    }
    if (t.includes('\u0000')) continue;
    textos.set(rel(a), t);
  }

  // Fuentes
  const fuentes = new Map();
  for (const [r, t] of textos) {
    if (path.basename(r).toLowerCase() !== 'fuentes.md') continue;
    for (const [f, d] of leerFuentes(t)) {
      if (d.repetida) fallas.push({ archivo: r, linea: d.repetida, tipo: 'fuente-repetida', mensaje: `${f} aparece dos veces en ${r}: deja una sola fila por fuente.` });
      const previa = fuentes.get(f);
      if (previa && previa.video !== d.video) {
        fallas.push({ archivo: r, linea: d.linea, tipo: 'fuente-repetida', mensaje: `${f} apunta a otro video que en ${previa.archivo}:${previa.linea}. Una sola lista de fuentes.` });
        continue;
      }
      if (!previa) fuentes.set(f, { ...d, archivo: r });
    }
  }
  if (!fuentes.size) fallas.push({ archivo: 'fuentes.md', linea: 1, tipo: 'sin-fuentes', mensaje: 'No hay fuentes.md con fuentes F1, F2… dentro de la build.' });

  // Corpus
  let docs = [];
  if (!sinCorpus && corpus) docs = leerCorpus(corpus, { excluir: [raiz] });
  const porFuente = new Map();
  for (const [f, d] of fuentes) {
    const doc = docs.find((x) => x.fuente === f) || (d.video ? docs.find((x) => x.video === d.video) : null);
    if (doc) {
      porFuente.set(f, doc);
      if (!Number.isFinite(d.duracion_s) && Number.isFinite(doc.duracion_s)) d.duracion_s = doc.duracion_s;
      if (!d.idioma && doc.idioma) d.idioma = doc.idioma;
    }
  }
  // Índice de tramos para la copia.
  const indice = new Set();
  if (!sinCorpus) {
    for (const doc of docs) {
      const ws = doc.segmentos.flatMap((s) => s.palabras);
      for (let i = 0; i + TRAMO_PARECIDO <= ws.length; i++) indice.add(ws.slice(i, i + TRAMO_PARECIDO).join(' '));
    }
  }

  const usadas = new Set();
  let totalEtiquetas = 0;
  let totalCitas = 0;
  let encontradas = 0;
  let tramoMax = { palabras: 0, archivo: null, linea: null };
  let proporcionMax = { valor: 0, archivo: null };

  for (const [r, t] of textos) {
    const esFuentes = path.basename(r).toLowerCase() === 'fuentes.md';
    const inicios = inicioDeLineas(t);
    const codigo = enCodigo(t);

    // Etiquetas
    const etqs = etiquetasDe(t);
    totalEtiquetas += etqs.length;
    for (const e of etqs) {
      usadas.add(e.fuente);
      const f = fuentes.get(e.fuente);
      if (!f) {
        fallas.push({ archivo: r, linea: e.linea, tipo: 'etiqueta-huerfana', mensaje: `[${e.fuente} · ${e.marca}] apunta a una fuente que no está en fuentes.md.` });
        continue;
      }
      if (e.segundo === null) {
        fallas.push({ archivo: r, linea: e.linea, tipo: 'etiqueta-mal-formada', mensaje: `[${e.fuente} · ${e.marca}]: el momento no es válido (minutos y segundos de 00 a 59 después de las horas).` });
      } else if (Number.isFinite(f.duracion_s) && f.duracion_s > 0) {
        if (e.segundo > f.duracion_s + TOLERANCIA_DURACION_S) {
          fallas.push({ archivo: r, linea: e.linea, tipo: 'fuera-de-duracion', mensaje: `[${e.fuente} · ${e.marca}] pasa del final del video (${aMarca(f.duracion_s)}).` });
        }
      } else {
        avisos.push({ archivo: r, linea: e.linea, tipo: 'sin-duracion', mensaje: `${e.fuente} no tiene duración en fuentes.md ni en el corpus: no se pudo comprobar que ${e.marca} exista.` });
      }
    }
    for (const m of t.matchAll(RE_CASI_ETIQUETA)) {
      if (RE_ETIQUETA_SOLA.test(m[0])) continue;
      fallas.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'etiqueta-mal-formada', mensaje: `${m[0]} no tiene la forma [F3 · 12:40]: un solo momento, sin rangos ni otro separador.` });
    }

    // Citas
    const citas = citasDe(t);
    const mascara = citas.map((c) => [c.desde, c.hasta]);
    for (const c of citas) {
      totalCitas++;
      const trozosTexto = c.texto.split(/…|\.\.\./).map((x) => x.trim()).filter(Boolean);
      const trozos = trozosTexto.map(palabras).filter((x) => x.length);
      const n = trozos.reduce((s, x) => s + x.length, 0);
      const lugar = `«${c.texto.length > 60 ? c.texto.slice(0, 57) + '…' : c.texto}» [${c.fuente} · ${c.marca}]`;
      if (n > CITA_MAX_PALABRAS) {
        fallas.push({ archivo: r, linea: c.linea, tipo: 'cita-larga', mensaje: `${lugar} tiene ${n} palabras; el tope es ${CITA_MAX_PALABRAS}. Recórtala o parafrasea.` });
      }
      if (trozos.length > 1 && trozos.some((x) => x.length < TROZO_MIN_PALABRAS)) {
        fallas.push({ archivo: r, linea: c.linea, tipo: 'trozo-corto', mensaje: `${lugar}: cada trozo cortado con puntos suspensivos (…) necesita ${TROZO_MIN_PALABRAS} palabras o más.` });
      }
      const f = fuentes.get(c.fuente);
      if (!f) continue; // ya falló como etiqueta huérfana
      const idiomaCita = adivinarIdioma(c.texto);
      if (f.idioma && idiomaCita && idiomaCita !== f.idioma) {
        fallas.push({ archivo: r, linea: c.linea, tipo: 'cita-otro-idioma', mensaje: `${lugar} parece en «${idiomaCita}» y la fuente está en «${f.idioma}»: parafrasea o cita en el idioma original.` });
        continue;
      }
      if (sinCorpus) continue;
      const doc = porFuente.get(c.fuente);
      if (!doc) {
        fallas.push({ archivo: r, linea: c.linea, tipo: 'sin-transcripcion', mensaje: `${lugar}: no hay transcripción ni lectura de ${c.fuente} en el corpus.` });
        continue;
      }
      if (c.segundo === null || !trozos.length) continue;
      const v = ventanaPara(f.duracion_s, ventana);
      const { ws } = textoDeTramo(doc.segmentos, c.segundo - v, c.segundo + v);
      if (buscarEnOrden(ws, trozos) !== -1) {
        encontradas++;
        continue;
      }
      // ¿Dónde está, si está?
      const todo = textoDeTramo(doc.segmentos, -Infinity, Infinity);
      const k = buscarEnOrden(todo.ws, trozos);
      if (k !== -1) {
        fallas.push({ archivo: r, linea: c.linea, tipo: 'cita-otro-momento', mensaje: `${lugar}: está en la misma fuente, pero cerca de ${aMarca(todo.tiempos[k])}, no en ${c.marca} (±${Math.round(v)} s). Corrige la etiqueta.` });
        continue;
      }
      let otra = null;
      for (const [f2, d2] of porFuente) {
        if (f2 === c.fuente) continue;
        const tt = textoDeTramo(d2.segmentos, -Infinity, Infinity);
        const k2 = buscarEnOrden(tt.ws, trozos);
        if (k2 !== -1) { otra = `${f2} · ${aMarca(tt.tiempos[k2])}`; break; }
      }
      if (otra) fallas.push({ archivo: r, linea: c.linea, tipo: 'cita-otra-fuente', mensaje: `${lugar}: está en otra fuente, [${otra}]. Corrige la etiqueta.` });
      else fallas.push({ archivo: r, linea: c.linea, tipo: 'cita-inexistente', mensaje: `${lugar}: no está en ninguna fuente del corpus. Bórrala o parafrasea sin comillas.` });
    }

    // Comillas sin etiqueta que coinciden con una fuente
    if (!sinCorpus && indice.size) {
      for (const re of RE_COMILLAS_SUELTAS) {
        for (const m of t.matchAll(re)) {
          if (mascara.some(([a, b]) => m.index >= a && m.index < b)) continue;
          const ws = palabras(m[1]);
          if (ws.length < TRAMO_PARECIDO) continue;
          let hay = false;
          for (let i = 0; i + TRAMO_PARECIDO <= ws.length; i++) if (indice.has(ws.slice(i, i + TRAMO_PARECIDO).join(' '))) { hay = true; break; }
          if (hay) avisos.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'cita-sin-etiqueta', mensaje: `«${m[1].slice(0, 60)}» coincide con una fuente y no lleva etiqueta [F · momento].` });
        }
      }
    }

    // Copia sin comillas
    if (!sinCorpus && indice.size) {
      const toks = [];
      for (const m of t.matchAll(RE_PALABRA)) {
        if (mascara.some(([a, b]) => m.index >= a && m.index < b)) { toks.push(null); continue; }
        toks.push({ w: normalizarPalabra(m[0]), linea: lineaDe(inicios, m.index) });
      }
      const cubierto = new Array(toks.length).fill(false);
      for (let i = 0; i + TRAMO_PARECIDO <= toks.length; i++) {
        const seg = toks.slice(i, i + TRAMO_PARECIDO);
        if (seg.some((x) => x === null)) continue;
        if (indice.has(seg.map((x) => x.w).join(' '))) for (let k = i; k < i + TRAMO_PARECIDO; k++) cubierto[k] = true;
      }
      let run = 0;
      let inicioRun = -1;
      let peor = { n: 0, linea: null };
      let cubiertas = 0;
      const total = toks.filter(Boolean).length;
      for (let i = 0; i <= toks.length; i++) {
        if (i < toks.length && cubierto[i]) {
          if (run === 0) inicioRun = i;
          run++;
          cubiertas++;
        } else if (run) {
          if (run > peor.n) peor = { n: run, linea: toks[inicioRun].linea };
          if (run >= COPIA_MAX_SEGUIDAS) {
            fallas.push({ archivo: r, linea: toks[inicioRun].linea, tipo: 'copia-larga', mensaje: `${run} palabras seguidas iguales a una transcripción, fuera de una cita etiquetada (tope ${COPIA_MAX_SEGUIDAS - 1}). Redáctalo con tus palabras.` });
          }
          run = 0;
        }
      }
      if (peor.n > tramoMax.palabras) tramoMax = { palabras: peor.n, archivo: r, linea: peor.linea };
      const prop = total ? cubiertas / total : 0;
      if (!esFuentes && total >= PALABRAS_MIN_PROPORCION) {
        if (prop > proporcionMax.valor) proporcionMax = { valor: Number(prop.toFixed(3)), archivo: r };
        if (prop > PROPORCION_AVISO) avisos.push({ archivo: r, linea: 1, tipo: 'parafrasis-pegada', mensaje: `${Math.round(prop * 100)} % de las palabras de ${r} forman tramos iguales a las fuentes: redacta más con tus palabras.` });
      }
    }

    // Restos y secretos
    for (const m of t.matchAll(/«[A-Z_]{2,}»/g)) {
      if (dentro(codigo, m.index)) continue;
      fallas.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'resto-plantilla', mensaje: `Hueco de plantilla sin llenar: ${m[0]}.` });
    }
    for (const m of t.matchAll(/\[\[[^\]\n]*\]\]/g)) {
      if (dentro(codigo, m.index)) continue;
      fallas.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'resto-plantilla', mensaje: `Hueco de plantilla sin llenar: ${m[0]}.` });
    }
    for (const m of t.matchAll(/\[FALTA:[^\]\n]*\]/g)) {
      avisos.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'falta', mensaje: `Pendiente: ${m[0]}.` });
    }
    for (const m of t.matchAll(/(?:\/Users\/[^/\s]+|\/home\/[^/\s]+|[A-Za-z]:\\Users\\[^\\\s]+)/g)) {
      fallas.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'ruta-personal', mensaje: 'Ruta de una carpeta personal: usa rutas relativas al proyecto.' });
    }
    for (const m of t.matchAll(/AIza[0-9A-Za-z_-]{35}/g)) {
      fallas.push({ archivo: r, linea: lineaDe(inicios, m.index), tipo: 'llave', mensaje: 'Una llave de Google escrita en la build. Bórrala y revócala en la consola de Google.' });
    }
  }

  if (!totalEtiquetas) fallas.push({ archivo: '.', linea: 1, tipo: 'sin-etiquetas', mensaje: 'La build no tiene ni una etiqueta [F · momento]: ninguna regla se puede comprobar.' });
  const sinUsar = [...fuentes.keys()].filter((f) => !usadas.has(f));
  for (const f of sinUsar) {
    const d = fuentes.get(f);
    avisos.push({ archivo: d.archivo, linea: d.linea, tipo: 'fuente-sin-usar', mensaje: `${f} está en fuentes.md y ninguna regla la usa.` });
  }

  const soloSet = new Set((solo || []).map((s) => s.split(path.sep).join('/').replace(/^\.\//, '')));
  const filtrar = (xs) => (soloSet.size ? xs.filter((x) => soloSet.has(x.archivo) || x.tipo === 'sin-fuentes' || x.tipo === 'sin-etiquetas') : xs);
  const fallasF = filtrar(fallas);
  const avisosF = filtrar(avisos);
  const canales = new Set([...fuentes.values()].map((d) => (d.canal || '').toLowerCase()).filter(Boolean));
  const horas = [...fuentes.values()].reduce((s, d) => s + (Number.isFinite(d.duracion_s) ? d.duracion_s : 0), 0) / 3600;

  return {
    veredicto: fallasF.length ? 'NO PASA' : 'PASA',
    citas_comprobadas: !sinCorpus,
    build: raiz,
    archivos: textos.size,
    fuentes: fuentes.size,
    canales: canales.size,
    horas: Number(horas.toFixed(2)),
    etiquetas: totalEtiquetas,
    citas: {
      total: totalCitas,
      encontradas: sinCorpus ? null : encontradas,
      porcentaje: sinCorpus || !totalCitas ? null : Math.round((encontradas / totalCitas) * 1000) / 10,
    },
    copia: { tramo_mas_largo: tramoMax.palabras, archivo: tramoMax.archivo, linea: tramoMax.linea, proporcion_max: proporcionMax },
    fuentes_sin_usar: sinUsar,
    fallas: fallasF,
    avisos: avisosF,
    limite: LIMITE,
  };
}

export function aTexto(inf) {
  const l = [];
  l.push(inf.veredicto + (inf.citas_comprobadas ? '' : ' (sin corpus: las citas y la copia NO se comprobaron)'));
  l.push('');
  if (inf.fallas.length) {
    l.push('Fallas:');
    for (const f of inf.fallas) l.push(`  ${f.archivo}:${f.linea}  ${f.mensaje}`);
    l.push('');
  }
  if (inf.avisos.length) {
    l.push('Avisos:');
    for (const a of inf.avisos) l.push(`  ${a.archivo}:${a.linea}  ${a.mensaje}`);
    l.push('');
  }
  l.push(`Archivos revisados: ${inf.archivos} · fuentes: ${inf.fuentes} · canales: ${inf.canales} · horas de video: ${inf.horas}`);
  l.push(`Etiquetas: ${inf.etiquetas} · citas: ${inf.citas.total}` +
    (inf.citas.porcentaje === null ? '' : ` · encontradas cerca de su momento: ${inf.citas.encontradas} (${inf.citas.porcentaje} %)`));
  if (inf.citas_comprobadas) {
    l.push(`Tramo copiado más largo: ${inf.copia.tramo_mas_largo} palabras` + (inf.copia.archivo ? ` (${inf.copia.archivo}:${inf.copia.linea})` : '') +
      ` · mayor proporción parecida: ${Math.round(inf.copia.proporcion_max.valor * 100)} %` + (inf.copia.proporcion_max.archivo ? ` (${inf.copia.proporcion_max.archivo})` : ''));
  }
  if (inf.fuentes_sin_usar.length) l.push(`Fuentes sin usar: ${inf.fuentes_sin_usar.join(', ')}`);
  l.push('');
  l.push(inf.limite);
  return l.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

function principal(argv) {
  const op = { solo: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => {
      if (i + 1 >= argv.length) throw new Error(`Falta el valor de ${a}.`);
      return argv[++i];
    };
    if (a === '--help' || a === '-h') op.ayuda = true;
    else if (a === '--json') op.json = true;
    else if (a === '--build') op.build = sig();
    else if (a === '--corpus') op.corpus = sig();
    else if (a === '--sin-corpus') op.sinCorpus = true;
    else if (a === '--ventana') {
      const v = Number(sig());
      if (!Number.isFinite(v) || v < 0) throw new Error('--ventana pide segundos (un número de 0 en adelante).');
      op.ventana = v;
    } else if (a === '--solo') op.solo.push(sig());
    else throw new Error(`No conozco la opción ${a}. Usa --help.`);
  }
  return op;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let op;
  try {
    op = principal(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (op.ayuda) {
    console.log(AYUDA);
    process.exit(0);
  }
  if (!op.build) {
    console.error('Falta --build <carpeta>. Usa --help.');
    process.exit(2);
  }
  if (!fs.existsSync(op.build) || !fs.statSync(op.build).isDirectory()) {
    console.error(`No encuentro la carpeta de la build: ${op.build}`);
    process.exit(2);
  }
  if (!op.sinCorpus && !op.corpus) {
    console.error('Falta --corpus <carpeta> (o --sin-corpus para revisar solo etiquetas, restos y llaves).');
    process.exit(2);
  }
  if (op.corpus && (!fs.existsSync(op.corpus) || !fs.statSync(op.corpus).isDirectory())) {
    console.error(`No encuentro la carpeta del corpus: ${op.corpus}`);
    process.exit(2);
  }
  const inf = comprobar(op);
  console.log(op.json ? JSON.stringify(inf, null, 2) : aTexto(inf));
  process.exit(inf.veredicto === 'PASA' ? 0 : 1);
}
