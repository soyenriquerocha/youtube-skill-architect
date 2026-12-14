#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// validar-ficha.mjs: revisa la ficha de un video (trabajo/<puesto>/fichas/F<n>.md) antes de usarla para escribir
// reglas. Cada línea lleva etiqueta [F<n> · M:SS] y nivel de evidencia; el segundo cae dentro del video; nada pagado
// entra como regla candidata; las citas son cortas; no quedan correos ni teléfonos de terceros. Avisa si la ficha no
// cubre todos los tramos leídos o si salió pobre para el largo del video. No usa la red. Solo librería estándar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Escala de evidencia del repo (la única): lo que Gemini describe en pantalla, lo que el creador aplica a un caso,
// lo que solo afirma y lo patrocinado o venta propia (nunca se vuelve regla). Cuatro porque lo pagado va aparte de lo
// dicho y lo visto aparte de lo dicho: la transcripción sola no ve la pantalla.
export const NIVELES = ['pantalla', 'ejemplo', 'dicho', 'pagado'];
// Palabras como máximo por cita textual: una o dos frases, una idea y no un pasaje. Es el mismo tope que usa el
// comprobador de citas sobre la build; aquí se adelanta para no arrastrar citas largas.
export const CITA_MAX_PALABRAS = 25;
// Ideas mínimas por cada 10 minutos de video. Un video que enseña da varias por tramo; menos que esto suele decir que
// el video no sirve al puesto o que la lectura se saltó partes.
export const IDEAS_MIN_10MIN = 1;
// Segundos de gracia sobre la duración: la duración de la API puede diferir cerca de 1 s de la real y Gemini redondea
// al segundo.
export const GRACIA_DURACION_S = 2;
// Secciones de la ficha, en orden. «Preguntas abiertas» es la única donde una línea puede ir sin etiqueta.
export const SECCIONES = [
  'Método paso a paso',
  'Números y ajustes',
  'Cuidado con',
  'Casos que muestra',
  'Frases textuales',
  'Lo que se ve',
  'Pagado o venta propia',
  'Candidatas a regla',
  'Preguntas abiertas',
];
// Secciones cuyas líneas cuentan como «ideas» para el aviso de lectura pobre.
const SECCIONES_IDEA = new Set(['Método paso a paso', 'Números y ajustes', 'Cuidado con', 'Casos que muestra', 'Lo que se ve', 'Candidatas a regla']);
// Campos de la cabecera que deben estar.
export const CAMPOS = ['Canal', 'Habla', 'Duración', 'Vía', 'Sirve al puesto', 'Qué vende'];
const SIRVE = ['alto', 'medio', 'bajo', 'nada'];
const VIAS = ['gemini', 'pegada', 'propio'];

const AYUDA = `validar-ficha.mjs: revisa las fichas de video antes de escribir reglas

Uso:
  node validar-ficha.mjs <fichas/F3.md> [más fichas…] [--lectura <lecturas/F3.json>] [--duracion <seg|H:MM:SS>] [--json]
  node validar-ficha.mjs --carpeta <trabajo/<puesto>> [--json]

Con --carpeta revisa todas las fichas/F<n>.md y busca su lectura en lecturas/ o bloques/ (mismo F<n>).

Falla (sale 1) si:
  · falta un campo de cabecera (${CAMPOS.join(', ')}) o una sección (${SECCIONES.length} en total);
  · una línea con contenido no trae etiqueta [F<n> · M:SS] de esa misma fuente o su nivel (${NIVELES.join(', ')});
  · un segundo cae fuera de la duración del video;
  · algo «pagado» aparece en «Candidatas a regla»;
  · una cita textual pasa de ${CITA_MAX_PALABRAS} palabras;
  · queda un correo o un teléfono.
Avisa si un tramo leído no tiene ninguna línea o si hay menos de ${IDEAS_MIN_10MIN} idea por cada 10 minutos.

Salida: 0 = pasa · 1 = no pasa · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------------------------------------------
const sinAcentos = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

export function aSegundos(marca) {
  const t = String(marca ?? '').trim();
  if (/^\d+$/.test(t)) return Number(t);
  const m = t.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [a, b, c] = [Number(m[1]), Number(m[2]), m[3] === undefined ? null : Number(m[3])];
  if (b > 59 || (c !== null && c > 59)) return null;
  return c === null ? a * 60 + b : a * 3600 + b * 60 + c;
}

const RE_ETIQUETA = /\[F(\d+)\s*·\s*(\d{1,3}:\d{2}(?::\d{2})?)\]/g;
const RE_NIVEL = new RegExp(`\\((${NIVELES.join('|')})\\)`, 'i');
const RE_CITA = /«([^»]+)»|"([^"]+)"|“([^”]+)”/g;
const RE_CORREO = /[\w.+-]+@[\w-]+\.[\w.-]+/;
// Teléfono con forma de número local o con lada (55 1234 5678, (55) 1234-5678, +52 55 1234 5678, 5512345678).
// No casa listas de cifras cortas («10 20 30 40») ni marcas de tiempo.
const RE_TELEFONO = /(?<![\d:])(?:\+?\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{4}(?![\d:])/;

/** Lee la ficha: título, cabecera y secciones con sus líneas (y número de línea). */
export function leerFicha(texto) {
  const lineas = String(texto ?? '').split(/\r?\n/);
  const ficha = { fuente: null, titulo: null, campos: {}, secciones: new Map(), lineas: lineas.length };
  let actual = null;
  lineas.forEach((l, k) => {
    const n = k + 1;
    const t = l.match(/^#\s+F(\d+)\s*·\s*(.+)$/);
    if (t && !ficha.fuente) { ficha.fuente = `F${t[1]}`; ficha.titulo = t[2].trim(); return; }
    const s = l.match(/^##\s+(.+?)\s*$/);
    if (s) {
      const nombre = SECCIONES.find((x) => sinAcentos(x) === sinAcentos(s[1])) ?? s[1];
      actual = nombre;
      if (!ficha.secciones.has(nombre)) ficha.secciones.set(nombre, []);
      return;
    }
    if (!actual) {
      const c = l.match(/^([^:]{2,30}):\s*(.*)$/);
      if (c) {
        const campo = CAMPOS.find((x) => sinAcentos(x) === sinAcentos(c[1]));
        if (campo) ficha.campos[campo] = c[2].trim();
        else ficha.campos[c[1].trim()] = c[2].trim();
      }
      return;
    }
    const b = l.match(/^\s*[-*]\s+(.+)$/);
    if (b) ficha.secciones.get(actual).push({ n, texto: b[1].trim() });
  });
  return ficha;
}

/** Valida una ficha. lectura: JSON de corpus de la misma fuente (opcional). duracion: segundos (opcional). */
export function validar(texto, { lectura = null, duracion = null, archivo = 'ficha' } = {}) {
  const f = leerFicha(texto);
  const errores = [];
  const avisos = [];
  const err = (n, msg) => errores.push(`${archivo}${n ? `:${n}` : ''}: ${msg}`);
  const avi = (n, msg) => avisos.push(`${archivo}${n ? `:${n}` : ''}: ${msg}`);

  if (!f.fuente) err(1, 'falta el título «# F<n> · <título del video>»');
  for (const c of CAMPOS) if (!(c in f.campos) || f.campos[c] === '') err(0, `falta el campo «${c}:» en la cabecera`);
  if (f.campos['Sirve al puesto'] && !SIRVE.includes(sinAcentos(f.campos['Sirve al puesto']).split(/[\s,;.:]/)[0])) err(0, `«Sirve al puesto» debe ser ${SIRVE.join(', ')}`);
  if (f.campos['Vía'] && !VIAS.includes(sinAcentos(f.campos['Vía']).split(/[\s,;.:]/)[0])) err(0, `«Vía» debe ser ${VIAS.join(', ')}`);
  for (const s of SECCIONES) if (!f.secciones.has(s)) err(0, `falta la sección «## ${s}»`);
  for (const s of f.secciones.keys()) if (!SECCIONES.includes(s)) avi(0, `sección «${s}» fuera del esquema (no se revisa)`);

  // Duración: bandera > lectura > cabecera.
  let dur = duracion;
  if (dur == null && lectura && Number.isFinite(Number(lectura.duracion_s)) && Number(lectura.duracion_s) > 0) dur = Number(lectura.duracion_s);
  if (dur == null && f.campos['Duración']) dur = aSegundos(f.campos['Duración']);
  if (dur == null) avi(0, 'sin duración conocida: no pude revisar que los segundos caigan dentro del video');
  if (lectura?.fuente && f.fuente && lectura.fuente !== f.fuente) err(0, `la lectura es de ${lectura.fuente} y la ficha de ${f.fuente}`);

  const segundosVistos = [];
  let ideas = 0;
  let candidatas = 0;
  for (const [seccion, items] of f.secciones) {
    if (!SECCIONES.includes(seccion)) continue;
    for (const it of items) {
      const t = it.texto;
      if (RE_CORREO.test(t)) err(it.n, 'hay un correo: los datos de terceros se dejan fuera');
      if (RE_TELEFONO.test(t.replace(RE_ETIQUETA, ' '))) err(it.n, 'hay un teléfono: los datos de terceros se dejan fuera');
      for (const m of t.matchAll(RE_CITA)) {
        const cita = (m[1] ?? m[2] ?? m[3]).replace(/…|\.\.\./g, ' ');
        const palabras = cita.split(/\s+/).filter(Boolean).length;
        if (palabras > CITA_MAX_PALABRAS) err(it.n, `cita de ${palabras} palabras (máximo ${CITA_MAX_PALABRAS}): recórtala o parafrasea`);
      }
      if (seccion === 'Preguntas abiertas') continue;
      const etiquetas = [...t.matchAll(RE_ETIQUETA)];
      if (!etiquetas.length) { err(it.n, `línea sin etiqueta [${f.fuente ?? 'F<n>'} · M:SS]`); continue; }
      const nivel = t.match(RE_NIVEL)?.[1]?.toLowerCase();
      if (!nivel) err(it.n, `falta el nivel de evidencia (${NIVELES.map((x) => `(${x})`).join(', ')})`);
      for (const e of etiquetas) {
        const fuente = `F${e[1]}`;
        const seg = aSegundos(e[2]);
        if (f.fuente && fuente !== f.fuente) err(it.n, `la etiqueta apunta a ${fuente}, pero esta ficha es de ${f.fuente}`);
        if (seg === null) err(it.n, `marca «${e[2]}» inválida`);
        else if (dur != null && seg > dur + GRACIA_DURACION_S) err(it.n, `el segundo ${e[2]} cae después del final del video`);
        else segundosVistos.push(seg);
      }
      if (seccion === 'Candidatas a regla') {
        candidatas++;
        if (nivel === 'pagado') err(it.n, 'algo pagado no puede ser regla candidata: muévelo a «Pagado o venta propia»');
      }
      if (seccion === 'Pagado o venta propia' && nivel && nivel !== 'pagado') avi(it.n, 'en «Pagado o venta propia» el nivel debería ser (pagado)');
      if (nivel === 'pagado' && seccion !== 'Pagado o venta propia' && seccion !== 'Frases textuales') avi(it.n, 'línea pagada fuera de «Pagado o venta propia»');
      if (SECCIONES_IDEA.has(seccion) && nivel !== 'pagado') ideas++;
    }
  }
  if (!candidatas) avi(0, '«Candidatas a regla» está vacía: este video no aporta reglas al puesto');

  // Cobertura de tramos leídos.
  const tramos = Array.isArray(lectura?.tramos_leidos) ? lectura.tramos_leidos.filter((x) => Array.isArray(x) && x.length === 2) : [];
  const sinCubrir = tramos.filter(([a, b]) => !segundosVistos.some((s) => s >= a && s <= b));
  if (sinCubrir.length) avi(0, `${sinCubrir.length} tramo(s) leído(s) sin ninguna línea en la ficha: ${sinCubrir.map(([a, b]) => `${a}-${b} s`).join(', ')}`);

  // Lectura pobre.
  if (dur != null && dur > 0) {
    const minimo = Math.floor((dur / 600) * IDEAS_MIN_10MIN);
    if (ideas < minimo) avi(0, `lectura pobre: ${ideas} idea(s) para ${Math.round(dur / 60)} min (mínimo ${minimo}). El video no sirve al puesto o la lectura se saltó partes.`);
  }

  return { archivo, fuente: f.fuente, pasa: errores.length === 0, ideas, candidatas, errores, avisos };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

function leerJson(ruta) {
  try {
    const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    return j && typeof j === 'object' && !Array.isArray(j) ? j : null;
  } catch { return null; }
}

function principal() {
  const argv = process.argv.slice(2);
  const o = { fichas: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (a === '--lectura' || a === '--duracion' || a === '--carpeta') {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) salirUso(`no conozco la opción «${a}»`);
    else o.fichas.push(a);
  }
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }

  let duracion = null;
  if (o.duracion !== undefined) {
    duracion = aSegundos(o.duracion);
    if (duracion === null || duracion <= 0) salirUso('--duracion debe ser segundos o H:MM:SS');
  }
  let lecturaFija = null;
  if (o.lectura) {
    if (!fs.existsSync(o.lectura)) salirUso(`no encuentro ${o.lectura}`);
    lecturaFija = leerJson(o.lectura);
    if (!lecturaFija) { process.stdout.write(`NO PASA: ${o.lectura} no es un objeto JSON.\n`); return 1; }
  }

  const trabajos = [];
  if (o.carpeta) {
    const dirFichas = path.join(o.carpeta, 'fichas');
    if (!fs.existsSync(dirFichas)) salirUso(`no encuentro ${dirFichas}`);
    for (const n of fs.readdirSync(dirFichas).filter((x) => /^F\d+\.md$/.test(x)).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) {
      const id = n.replace(/\.md$/, '');
      const cand = ['lecturas', 'bloques'].map((c) => path.join(o.carpeta, c, `${id}.json`)).find((r) => fs.existsSync(r));
      trabajos.push({ ruta: path.join(dirFichas, n), lectura: cand ? leerJson(cand) : null });
    }
    if (!trabajos.length) salirUso(`no hay fichas F<n>.md en ${dirFichas}`);
  }
  for (const r of o.fichas) {
    if (!fs.existsSync(r)) salirUso(`no encuentro ${r}`);
    trabajos.push({ ruta: r, lectura: lecturaFija });
  }
  if (!trabajos.length) salirUso('pásame una ficha o --carpeta');
  if (lecturaFija && trabajos.length > 1) salirUso('--lectura sirve con una sola ficha; con varias usa --carpeta');

  const resultados = trabajos.map((t) => validar(fs.readFileSync(t.ruta, 'utf8'), { lectura: t.lectura, duracion, archivo: t.ruta }));
  const pasa = resultados.every((r) => r.pasa);
  if (o.json) process.stdout.write(JSON.stringify({ pasa, resultados }, null, 2) + '\n');
  else {
    const l = [];
    for (const r of resultados) {
      l.push(`${r.pasa ? 'PASA' : 'NO PASA'} · ${r.archivo} · ${r.ideas} idea(s), ${r.candidatas} candidata(s) a regla`);
      for (const e of r.errores) l.push(`  Falla: ${e}`);
      for (const a of r.avisos) l.push(`  Aviso: ${a}`);
    }
    l.push(pasa ? 'Resultado: PASA' : 'Resultado: NO PASA');
    process.stdout.write(l.join('\n') + '\n');
  }
  return pasa ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exit(principal()); } catch (e) { process.stderr.write(`Error: ${e.message}\n`); process.exit(2); }
}
