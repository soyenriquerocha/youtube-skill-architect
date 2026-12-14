#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// estimar-cupo.mjs: antes de leer un lote con Gemini, calcula horas de video, tokens de entrada y días de cupo
// gratis que se va a comer, y el costo en dólares si son videos propios subidos por la API de archivos. Si el lote es
// grande, propone un piloto chico y deja la cifra lista para pedir el «sí». No usa la red: lee la selección que armó
// listar-canal.mjs (o segundos sueltos) y la tabla precios.json. Solo librería estándar de Node >= 20.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerLlave } from './listar-canal.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Tokens por segundo de video en resolución baja: unos 66 por cuadro a 1 cuadro por segundo más 32 de audio, que la
// documentación redondea a unos 100. Se usa baja porque de un maestro importa sobre todo lo que dice.
export const TOKENS_POR_S = 100;
// Horas de video de YouTube por día que lee el nivel gratis de Gemini por link. En el de paga no hay tope de duración.
export const TOPE_GRATIS_HORAS_DIA = 8;
// Videos por corrida antes de pedir «sí»: decisión de Enrique. Arriba de esto el lote se come buena parte del cupo
// del día y corregir sale caro; mejor un piloto.
export const TOPE_VIDEOS = 20;
// Videos del piloto que se propone cuando el lote pasa del tope: con 1 o 2 videos se arma una primera versión que la
// persona revisa antes de escalar.
export const VIDEOS_PILOTO = 2;
// Modelo por defecto si no llega por --modelo ni GEMINI_MODELO: estable y recomendado para proyectos nuevos al
// 2026-12-13. Nunca queda fijo: se cambia sin tocar código.
export const MODELO_POR_DEFECTO = 'gemini-3.5-flash-lite';

const AYUDA = `estimar-cupo.mjs: cuánto cupo de Gemini se come un lote antes de leerlo

Uso:
  node estimar-cupo.mjs --seleccion <seleccion.json> [opciones]
  node estimar-cupo.mjs --segundos 600,1250,3600 [opciones]

--seleccion   El JSON que dejó listar-canal.mjs (cuenta los videos marcados «entra»; si ninguno está marcado,
              cuenta los aptos) o una lista [{"duracion_s": 600}, …].
--segundos    Duraciones separadas por coma (segundos o H:MM:SS).
--modelo      Modelo de Gemini (por defecto GEMINI_MODELO o ${MODELO_POR_DEFECTO}).
--propios     Son videos tuyos que vas a subir: calcula el costo de entrada con precios.json.
--nivel       gratis (por defecto) o paga. En paga no aplica el tope de ${TOPE_GRATIS_HORAS_DIA} h al día.
--precios     Otra tabla de precios (por defecto, precios.json junto a este script).
--json        Resultado en JSON.

Cuenta: segundos × ${TOKENS_POR_S} tokens (resolución baja). Días de cupo = horas / ${TOPE_GRATIS_HORAS_DIA} (nivel gratis).
Leer por link no se cobra mientras siga en vista previa (puede cambiar). La salida de Gemini no entra en el costo:
depende de cuánto escriba.

Salida: 0 = cabe sin pedir «sí» · 1 = pasa de ${TOPE_VIDEOS} videos o de las horas gratis del día (pide «sí» o piloto)
        · 2 = error de uso.`;

export function aSegundos(v) {
  const t = String(v ?? '').trim();
  if (/^\d+(?:\.\d+)?$/.test(t)) return Math.round(Number(t));
  const m = t.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [a, b, c] = [Number(m[1]), Number(m[2]), m[3] === undefined ? null : Number(m[3])];
  if (b > 59 || (c !== null && c > 59)) return null;
  return c === null ? a * 60 + b : a * 3600 + b * 60 + c;
}

const redondear = (n, d = 2) => Number(n.toFixed(d));

/** Toma la selección de listar-canal.mjs (o una lista simple) y devuelve las duraciones que cuentan. */
export function duracionesDeSeleccion(j) {
  const lista = Array.isArray(j) ? j : Array.isArray(j?.videos) ? j.videos : null;
  if (!lista) return { duraciones: null, sinDuracion: 0 };
  const marcados = lista.filter((v) => v && v.entra === true);
  const base = marcados.length ? marcados : lista.filter((v) => v && v.apto !== false && v.entra !== false);
  const duraciones = [];
  let sinDuracion = 0;
  for (const v of base) {
    const d = Number(v.duracion_s);
    if (Number.isFinite(d) && d > 0) duraciones.push(d);
    else sinDuracion++;
  }
  return { duraciones, sinDuracion, marcados: marcados.length };
}

/** El cálculo. precios: objeto de precios.json. */
export function estimar(duraciones, { modelo = MODELO_POR_DEFECTO, propios = false, nivel = 'gratis', precios = null } = {}) {
  const segundos = duraciones.reduce((a, b) => a + b, 0);
  const horas = segundos / 3600;
  const tokens = segundos * TOKENS_POR_S;
  const dias = nivel === 'gratis' && !propios ? Math.max(1, Math.ceil(horas / TOPE_GRATIS_HORAS_DIA)) : null;
  const avisos = [];
  const razones = [];
  if (duraciones.length > TOPE_VIDEOS) razones.push(`son ${duraciones.length} videos (más de ${TOPE_VIDEOS})`);
  if (nivel === 'gratis' && !propios && horas > TOPE_GRATIS_HORAS_DIA) razones.push(`son ${redondear(horas, 1)} h (más de las ${TOPE_GRATIS_HORAS_DIA} h gratis al día)`);
  let costo = null;
  const p = precios?.modelos?.[modelo] ?? null;
  if (propios) {
    if (p && Number.isFinite(p.entrada)) {
      costo = { usd_entrada: redondear((tokens / 1e6) * p.entrada, 4), precio_entrada: p.entrada, fuente: p.fuente ?? precios.fuente, consultado: p.consultado ?? precios.consultado };
      if (p.nota) avisos.push(`${modelo}: ${p.nota}`);
    } else avisos.push(`[FALTA: precio de ${modelo} en precios.json]: no calculé el costo. Revisa https://aistudio.google.com/docs/pricing y agrégalo.`);
    avisos.push('En el nivel gratis Google puede usar lo que subes; con datos de clientes o alumnos, usa una llave de paga.');
  } else {
    avisos.push('Leer por link de YouTube no se cobra mientras siga en vista previa; puede cambiar. Lo que pesa es el tope diario.');
  }
  if (p?.retiro) avisos.push(`${modelo} se retira el ${p.retiro}: cambia de modelo antes de esa fecha.`);
  const largos = duraciones.filter((d) => d > 3 * 3600).length;
  if (largos) avisos.push(`${largos} video(s) de más de 3 h: se leen por tramos y tardan más.`);
  const orden = [...duraciones];
  const piloto = razones.length
    ? { videos: Math.min(VIDEOS_PILOTO, orden.length), segundos: orden.slice(0, VIDEOS_PILOTO).reduce((a, b) => a + b, 0) }
    : null;
  if (piloto) {
    piloto.horas = redondear(piloto.segundos / 3600);
    piloto.tokens = piloto.segundos * TOKENS_POR_S;
  }
  return {
    modelo,
    nivel,
    propios,
    videos: duraciones.length,
    segundos,
    horas: redondear(horas),
    tokens,
    dias_de_cupo: dias,
    costo,
    pide_si: razones.length > 0,
    razones,
    piloto,
    avisos,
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
  const o = { nivel: 'gratis' };
  const conValor = new Set(['--seleccion', '--segundos', '--modelo', '--nivel', '--precios']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (a === '--propios') o.propios = true;
    else if (conValor.has(a)) {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else salirUso(`no conozco la opción «${a}»`);
  }
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }
  if (!['gratis', 'paga'].includes(o.nivel)) salirUso('--nivel debe ser gratis o paga');
  const modelo = o.modelo || leerLlave('GEMINI_MODELO') || MODELO_POR_DEFECTO;
  if (/\s/.test(modelo)) salirUso('el modelo no lleva espacios');

  let duraciones;
  let sinDuracion = 0;
  if (o.seleccion) {
    if (!fs.existsSync(o.seleccion)) salirUso(`no encuentro ${o.seleccion}`);
    let j;
    try { j = JSON.parse(fs.readFileSync(o.seleccion, 'utf8')); } catch { process.stdout.write(`NO PASA: ${o.seleccion} no es JSON válido.\n`); return 1; }
    const r = duracionesDeSeleccion(j);
    if (!r.duraciones) { process.stdout.write(`NO PASA: ${o.seleccion} no trae una lista de videos.\n`); return 1; }
    duraciones = r.duraciones;
    sinDuracion = r.sinDuracion;
  } else if (o.segundos) {
    duraciones = o.segundos.split(',').map((x) => aSegundos(x));
    if (duraciones.some((d) => d === null || d <= 0)) salirUso('--segundos lleva duraciones positivas en segundos o H:MM:SS, separadas por coma');
  } else salirUso('pásame --seleccion o --segundos');
  if (!duraciones.length) salirUso('no hay ningún video con duración para estimar');

  const rutaPrecios = o.precios ?? path.join(AQUI, 'precios.json');
  let precios = null;
  try { precios = JSON.parse(fs.readFileSync(rutaPrecios, 'utf8')); } catch { if (o.propios) salirUso(`no pude leer la tabla de precios ${rutaPrecios}`); }

  const r = estimar(duraciones, { modelo, propios: !!o.propios, nivel: o.nivel, precios });
  if (sinDuracion) r.avisos.unshift(`${sinDuracion} video(s) sin duración no entraron a la cuenta: [FALTA: su duración].`);
  if (o.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    const l = [];
    l.push(`${r.videos} video(s) · ${r.horas} h · unos ${r.tokens.toLocaleString('es-MX')} tokens de entrada · modelo ${r.modelo}`);
    if (r.dias_de_cupo) l.push(`Cupo gratis: ${r.dias_de_cupo} día(s) de ${TOPE_GRATIS_HORAS_DIA} h de YouTube.`);
    if (r.costo) l.push(`Costo de entrada (videos propios): unos ${r.costo.usd_entrada} USD a ${r.costo.precio_entrada} USD por millón (${r.costo.fuente}, consultado ${r.costo.consultado}). La salida va aparte.`);
    if (r.pide_si) {
      l.push(`Pide «sí»: ${r.razones.join(' y ')}.`);
      l.push(`Piloto propuesto: ${r.piloto.videos} video(s), ${r.piloto.horas} h, unos ${r.piloto.tokens.toLocaleString('es-MX')} tokens.`);
    } else l.push('Cabe sin pedir «sí».');
    for (const a of r.avisos) l.push(`Aviso: ${a}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  return r.pide_si ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exit(principal()); } catch (e) { process.stderr.write(`Error: ${e.message}\n`); process.exit(2); }
}
