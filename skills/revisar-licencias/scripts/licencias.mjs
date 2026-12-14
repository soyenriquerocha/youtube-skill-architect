#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// licencias.mjs: lee la licencia de cada video de la build con YouTube Data API v3 (videos.list, solo lectura) y da
// un semáforo antes de publicar, vender o compartir: Creative Commons sin reclamo permite reuso con crédito; licencia
// estándar, contenido reclamado o sin dato quedan pendientes de tu «sí». Sin llave, usa la licencia que guardó
// listar-canal.mjs si no venció. YOUTUBE_API_KEY se lee del entorno o del .env de la carpeta actual, va en un header
// y nunca se imprime.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerFuentes } from '../../comprobar-citas/scripts/comprobar-citas.mjs';

// ---------------------------------------------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------------------------------------------

// videos.list acepta hasta 50 IDs por llamada y cada llamada cuesta 1 unidad de las 10,000 diarias.
export const IDS_POR_LLAMADA = 50;
// Días que vale lo guardado: las políticas de la API piden borrar o renovar a los 30; 2 de margen por zonas
// horarias y por abrir el proyecto tarde. Es el mismo valor que usa listar-canal.mjs.
export const CACHE_DIAS = 28;
// Tiempo máximo por llamada antes de rendirse: la API responde en menos de un segundo; 20 s cubren una red lenta.
const ESPERA_MAX_MS = 20000;
const BASE = 'https://www.googleapis.com';

const AYUDA = `licencias.mjs: semáforo de licencias de las fuentes antes de compartir una build

Uso:
  node licencias.mjs --fuentes <fuentes.md> [--json]
  node licencias.mjs --ids zzAAAAAAAA1,zzBBBBBBBB2 [--json]
  node licencias.mjs --fuentes <fuentes.md> --offline <respuesta.json>          (respuesta guardada de videos.list)
  node licencias.mjs --fuentes <fuentes.md> --cache <listado.json> [--hoy AAAA-MM-DD]  (sin llave)

Con YOUTUBE_API_KEY (en el entorno o en el .env de la carpeta) llama a videos.list (part=status,contentDetails) en grupos de ${IDS_POR_LLAMADA}: 1 unidad por grupo.
Sin llave usa --cache (lo que guardó listar-canal.mjs) mientras no pasen ${CACHE_DIAS} días (o su fecha «vence»); si venció, lo dice.
YOUTUBE_BASE_URL solo existe para pruebas.

Estados por fuente:
  reuso-con-credito  creativeCommon y sin reclamo: se puede reusar dando crédito (título, canal, link y licencia).
  pide-si            licencia estándar de YouTube o contenido reclamado: compartir o vender queda pendiente de tu «sí».
  sin-dato           YouTube no lo devolvió o no hay dato vigente: igual que pide-si.
  propio             archivo tuyo sin link de YouTube: lo decides tú.
Usarla en tu computadora no necesita permiso. Esto no es consejo legal.

Salida: 0 = todas las de YouTube permiten reuso con crédito · 1 = alguna pide «sí» o no tiene dato · 2 = error de uso,
de red o de la API.`;

/**
 * Valor de una llave: primero el entorno; si no viene, el `.env` de la carpeta
 * desde donde se corre el script. Solo toma la línea de esa variable, quita comillas y comentario al final, y nunca la
 * imprime ni la guarda. Devuelve null si no está en ninguno de los dos.
 */
export function leerLlave(nombre, cwd = process.cwd(), env = process.env) {
  const delEntorno = typeof env[nombre] === 'string' ? env[nombre].trim() : '';
  if (delEntorno) return delEntorno;
  let texto = '';
  try { texto = fs.readFileSync(path.join(cwd, '.env'), 'utf8'); } catch { return null; }
  for (const renglon of texto.split(/\r?\n/)) {
    const par = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=(.*)$/.exec(renglon);
    if (!par || par[1] !== nombre) continue;
    const entreComillas = /^\s*(["'])(.*?)\1/.exec(par[2]);
    const valor = entreComillas ? entreComillas[2] : par[2].replace(/\s#.*$/, '');
    return valor.trim() || null;
  }
  return null;
}

/** Fecha local AAAA-MM-DD (no UTC). */
export function hoyLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function aFecha(s) {
  const m = String(s ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
}

export function diasEntre(a, b) {
  return Math.round((aFecha(b) - aFecha(a)) / 86400000);
}

/** Normaliza un video en forma de la API o plana a { id, licencia, reclamado }. */
export function datoDeVideo(v) {
  if (!v || typeof v !== 'object') return null;
  const id = typeof v.id === 'string' ? v.id : v.video ?? v.video_id ?? null;
  if (!id) return null;
  const licencia = v.status?.license ?? v.licencia ?? v.license ?? null;
  const rec = v.contentDetails?.licensedContent ?? v.reclamado ?? v.licensedContent ?? null;
  return { id, licencia: licencia ?? null, reclamado: rec === null ? null : rec === true || rec === 'true' };
}

/** Saca los videos de una o varias respuestas de videos.list (u otro listado con items/videos). */
export function videosDe(json) {
  const out = [];
  const tomar = (x) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach(tomar);
    const lista = Array.isArray(x.items) ? x.items : Array.isArray(x.videos) ? x.videos : null;
    if (lista) lista.forEach((v) => { const d = datoDeVideo(v); if (d) out.push(d); });
    else { const d = datoDeVideo(x); if (d) out.push(d); }
  };
  tomar(json);
  return out;
}

export function estadoDe(d) {
  if (!d) return { estado: 'sin-dato', motivo: 'YouTube no devolvió este video (privado, borrado o id mal escrito) o no hay dato vigente.' };
  if (d.reclamado === true) return { estado: 'pide-si', motivo: 'Un socio de contenido reclamó este video (licensedContent): compartir lo hecho con él pide tu «sí».' };
  if (d.licencia === 'creativeCommon') {
    if (d.reclamado === null) return { estado: 'sin-dato', motivo: 'Es Creative Commons, pero falta saber si tiene reclamo (licensedContent).' };
    return { estado: 'reuso-con-credito', motivo: 'Creative Commons (CC BY) sin reclamo: se puede reusar dando crédito.' };
  }
  if (d.licencia === 'youtube') return { estado: 'pide-si', motivo: 'Licencia estándar de YouTube: el crédito no da permiso de reuso.' };
  return { estado: 'sin-dato', motivo: 'No se sabe la licencia.' };
}

export function semaforo(fuentes, videos) {
  const porId = new Map(videos.map((v) => [v.id, v]));
  return fuentes.map((f) => {
    if (!f.video) return { ...f, estado: 'propio', motivo: 'Archivo sin link de YouTube: si es tuyo, lo decides tú.' };
    const d = porId.get(f.video) ?? null;
    return { ...f, licencia: d?.licencia ?? null, reclamado: d?.reclamado ?? null, ...estadoDe(d) };
  });
}

export function credito(filas) {
  return filas
    .filter((f) => f.estado === 'reuso-con-credito')
    .map((f) => `- «${f.titulo ?? `[FALTA: título de ${f.fuente}]`}», de ${f.canal ?? `[FALTA: canal de ${f.fuente}]`}. https://www.youtube.com/watch?v=${f.video} · Licencia Creative Commons Atribución (CC BY).`)
    .join('\n');
}

async function pedir(ids, llave, base) {
  const videos = [];
  for (let i = 0; i < ids.length; i += IDS_POR_LLAMADA) {
    const grupo = ids.slice(i, i + IDS_POR_LLAMADA);
    const url = `${base.replace(/\/$/, '')}/youtube/v3/videos?part=status,contentDetails&maxResults=${IDS_POR_LLAMADA}&id=${grupo.map(encodeURIComponent).join(',')}`;
    const ctl = new AbortController();
    const reloj = setTimeout(() => ctl.abort(), ESPERA_MAX_MS);
    let r;
    try {
      r = await fetch(url, { headers: { 'X-Goog-Api-Key': llave, Accept: 'application/json' }, signal: ctl.signal });
    } finally {
      clearTimeout(reloj);
    }
    if (!r.ok) {
      const e = new Error(`YouTube Data API respondió ${r.status}. ${r.status === 403 ? 'Revisa que la API esté habilitada en tu proyecto y que te quede cuota hoy.' : r.status === 400 ? 'Revisa los IDs y la llave.' : ''}`.trim());
      e.codigo = r.status;
      throw e;
    }
    videos.push(...videosDe(await r.json()));
  }
  return { videos, unidades: Math.ceil(ids.length / IDS_POR_LLAMADA) };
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
    else if (a === '--fuentes') op.fuentes = sig();
    else if (a === '--ids') op.ids = sig();
    else if (a === '--offline') op.offline = sig();
    else if (a === '--cache') op.cache = sig();
    else if (a === '--hoy') op.hoy = sig();
    else throw new Error(`No conozco la opción ${a}. Usa --help.`);
  }
  return op;
}

function leerJson(p) {
  if (!fs.existsSync(p)) throw new Error(`No encuentro el archivo: ${p}`);
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    throw new Error(`${p} no es JSON válido.`);
  }
}

export async function correr(op, env = process.env) {
  let fuentes = [];
  if (op.fuentes) {
    if (!fs.existsSync(op.fuentes)) throw Object.assign(new Error(`No encuentro ${op.fuentes}.`), { uso: true });
    fuentes = [...leerFuentes(fs.readFileSync(op.fuentes, 'utf8')).values()];
    if (!fuentes.length) throw Object.assign(new Error(`${op.fuentes} no tiene fuentes F1, F2…`), { uso: true });
  }
  if (op.ids) {
    for (const id of op.ids.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw Object.assign(new Error(`«${id}» no parece un ID de video de YouTube (11 caracteres).`), { uso: true });
      if (!fuentes.some((f) => f.video === id)) fuentes.push({ fuente: id, video: id, titulo: null, canal: null });
    }
  }
  if (!fuentes.length) throw Object.assign(new Error('Falta --fuentes <fuentes.md> o --ids. Usa --help.'), { uso: true });
  const hoy = op.hoy ?? hoyLocal();
  if (!aFecha(hoy)) throw Object.assign(new Error(`--hoy no es una fecha válida AAAA-MM-DD: ${hoy}`), { uso: true });
  const ids = [...new Set(fuentes.map((f) => f.video).filter(Boolean))];
  const llave = leerLlave('YOUTUBE_API_KEY', process.cwd(), env);
  let videos = [];
  let via;
  let unidades = 0;
  const avisos = [];
  if (op.offline) {
    videos = videosDe(leerJson(op.offline));
    via = 'respuesta guardada';
  } else if (llave && ids.length) {
    const r = await pedir(ids, llave, env.YOUTUBE_BASE_URL || BASE);
    videos = r.videos;
    unidades = r.unidades;
    via = 'YouTube Data API v3';
  } else if (op.cache) {
    const c = leerJson(op.cache);
    const fecha = c && typeof c === 'object' ? c.generado ?? c.fecha ?? c.guardado ?? c.consultado ?? null : null;
    const vence = c && typeof c === 'object' && aFecha(c.vence) ? c.vence : null;
    if (!aFecha(fecha) && !vence) {
      avisos.push(`${op.cache} no dice cuándo se guardó: no se usa (las políticas piden renovar a los 30 días).`);
    } else if (vence ? diasEntre(vence, hoy) > 0 : diasEntre(fecha, hoy) > CACHE_DIAS) {
      avisos.push(`Lo guardado en ${op.cache} ${fecha ? `es del ${fecha} y ` : ''}venció (vale ${CACHE_DIAS} días). Vuelve a listar con tu llave o pega la licencia de cada video.`);
    } else {
      videos = videosDe(c);
      via = `lo guardado${fecha ? ` el ${fecha}` : ''}`;
    }
  } else if (ids.length) {
    avisos.push('No hay YOUTUBE_API_KEY (ni en el entorno ni en el .env) ni --cache vigente: no se pudo leer ninguna licencia.');
  }
  const filas = semaforo(fuentes, videos);
  const pendientes = filas.filter((f) => f.estado === 'pide-si' || f.estado === 'sin-dato');
  return {
    veredicto: pendientes.length ? 'PIDE SÍ' : 'REUSO CON CRÉDITO',
    via: via ?? 'ninguna',
    unidades,
    hoy,
    fuentes: filas.map(({ fuente, video, titulo, canal, licencia, reclamado, estado, motivo }) => ({ fuente, video, titulo, canal, licencia: licencia ?? null, reclamado: reclamado ?? null, estado, motivo })),
    credito: credito(filas),
    avisos,
    nota: 'Usarla en tu computadora no necesita permiso. Dar crédito no da permiso. Esto no es consejo legal.',
  };
}

function aTexto(r) {
  const l = [`${r.veredicto} · vía: ${r.via}${r.unidades ? ` · ${r.unidades} unidad(es) de cuota` : ''}`, ''];
  const marca = { 'reuso-con-credito': 'VERDE   ', 'pide-si': 'PIDE SÍ ', 'sin-dato': 'SIN DATO', propio: 'PROPIO  ' };
  for (const f of r.fuentes) l.push(`  ${marca[f.estado]}  ${f.fuente}${f.titulo ? ` «${f.titulo}»` : ''}${f.canal ? ` · ${f.canal}` : ''}: ${f.motivo}`);
  for (const a of r.avisos) l.push(`  Aviso: ${a}`);
  if (r.credito) l.push('', 'Crédito para copiar:', r.credito);
  l.push('', r.nota);
  return l.join('\n');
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
  try {
    const r = await correr(op);
    console.log(op.json ? JSON.stringify(r, null, 2) : aTexto(r));
    process.exit(r.veredicto === 'REUSO CON CRÉDITO' ? 0 : 1);
  } catch (e) {
    if (e.name === 'AbortError') console.error('YouTube Data API no respondió a tiempo. Intenta de nuevo más tarde.');
    else if (e.cause) console.error(`No pude conectar con YouTube Data API (${e.cause.code ?? 'sin red'}). Revisa tu conexión o usa --cache.`);
    else console.error(e.message);
    process.exit(2);
  }
}
