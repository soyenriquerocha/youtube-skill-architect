#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// listar-canal.mjs: arma la tabla de selección de un canal, una playlist o links sueltos con YouTube Data API v3
// (llave simple, solo lectura): título, duración, fecha, licencia, subtítulos, si fue directo y si es público. La
// persona marca qué entra; el script no elige por ella. Nunca usa search.list, nunca abre páginas de YouTube ni baja
// videos. Lee YOUTUBE_API_KEY del entorno o del .env de la carpeta actual y la manda como header; nunca la imprime.
// Sin llave, acepta links pegados y marca [FALTA] lo que no puede saber. Solo librería estándar de Node >= 20.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Unidades del día a partir de las cuales se avisa: 80% de las 10,000 diarias del proyecto. Deja margen para releer
// la lista, revisar licencias y otros usos del mismo proyecto de Google Cloud.
export const AVISO_UNIDADES = 8000;
// Duración bajo la cual el video se marca «posible corto». No hay campo oficial que diga si es Short; bajo 3 minutos
// rara vez cabe un método completo. Solo marca, no excluye.
export const MARCA_CORTO_S = 180;
// Días que vale la lista guardada. Las políticas de la API piden borrar o pedir de nuevo los datos a los 30 días como
// máximo; se dejan 2 de margen por zonas horarias y por abrir el proyecto tarde.
export const CACHE_DIAS = 28;
// Resultados por página e IDs por llamada a videos.list: el máximo que acepta la API. Cada llamada cuesta 1 unidad.
export const POR_PAGINA = 50;
const BASE_POR_DEFECTO = 'https://www.googleapis.com/youtube/v3';

const AYUDA = `listar-canal.mjs: tabla de selección de videos con YouTube Data API v3 (sin bajar nada)

Uso:
  node listar-canal.mjs --canal <link|@handle|UC…> [opciones]
  node listar-canal.mjs --playlist <link|ID> [opciones]
  node listar-canal.mjs --links <archivo.txt> [--video <link>]… [opciones]

Opciones:
  --salida <seleccion.json>  Guarda la tabla (vence en ${CACHE_DIAS} días) para marcar qué entra y estimar el cupo.
  --max-videos N             Corta la lista en N videos (los más recientes primero).
  --usadas-hoy N             Unidades que ya gastaste hoy en este proyecto (para el aviso de ${AVISO_UNIDADES}).
  --offline <respuestas.json> Lee respuestas guardadas en vez de llamar a la red (pruebas y demos).
  --hoy AAAA-MM-DD           Fecha de hoy (por defecto, la local).
  --json                     Resultado completo en JSON.

Llave: YOUTUBE_API_KEY en el entorno o en el .env de la carpeta (consola de Google Cloud → habilita «YouTube Data API v3» → crea una llave).
Sin llave solo funcionan --links/--video, y lo que no se puede saber queda [FALTA].
Cuesta 1 unidad por página de ${POR_PAGINA} y 1 por cada ${POR_PAGINA} videos de detalle, de 10,000 al día. Nunca usa search.list.

Marcas: «posible corto» (menos de ${MARCA_CORTO_S} s, no excluye) · «directo grabado» · «no apto todavía» (P0D o sin
duración) · «Gemini no lo lee por link» (no listado o privado). Descarta directos en curso y próximos.

Salida: 0 = tabla lista · 1 = la lista llegó vacía, ningún video es apto o la API respondió con error · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------------------------------------------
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

/** ISO 8601 de YouTube a segundos: PT#M#S, PT#H#M#S, P#DT#H#M#S, P#D. P0D da 0. Sin valor, null. */
export function duracionIso(v) {
  if (typeof v !== 'string' || !v) return null;
  const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m || v === 'P' || v.endsWith('T')) return null;
  const [d, h, mi, s] = m.slice(1).map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

export function aMarca(seg) {
  if (seg == null) return '[FALTA]';
  const s = Math.max(0, Math.floor(seg));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** ID de video de un link de YouTube (watch, youtu.be, shorts, live, embed) o un ID suelto de 11 caracteres. */
export function idDeVideo(texto) {
  const t = String(texto ?? '').trim();
  const m = t.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/|\/embed\/)([\w-]{11})(?![\w-])/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(t) ? t : null;
}

/** Qué pedir a channels.list según cómo llegó el canal. */
export function leerCanal(texto) {
  const t = String(texto ?? '').trim();
  let m = t.match(/(?:^|\/channel\/)(UC[\w-]{22})(?![\w-])/);
  if (m) return { id: m[1] };
  m = t.match(/(?:^|youtube\.com\/)@([\w.-]{3,30})/);
  if (m) return { forHandle: `@${m[1]}` };
  m = t.match(/youtube\.com\/user\/([\w.-]+)/);
  if (m) return { forUsername: m[1] };
  if (/youtube\.com\/c\//.test(t)) return { error: 'los links /c/… no se pueden resolver por la API: pásame el @handle del canal (aparece debajo de su nombre)' };
  return { error: 'no reconozco el canal: usa su link con @handle, su @handle o su ID (empieza con UC)' };
}

export function leerPlaylist(texto) {
  const t = String(texto ?? '').trim();
  const m = t.match(/[?&]list=([\w-]+)/);
  if (m) return m[1];
  return /^[\w-]{10,64}$/.test(t) ? t : null;
}

export function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Lee una tabla guardada y la devuelve solo si no venció (para licencias.mjs y para no gastar unidades de más). */
export function leerCache(ruta, hoy) {
  try {
    const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    if (!j || !Array.isArray(j.videos) || typeof j.vence !== 'string') return null;
    return hoy <= j.vence ? j : null;
  } catch { return null; }
}

/** Convierte un recurso de videos.list en una fila de la tabla. */
export function fila(v) {
  const sn = v.snippet ?? {};
  const cd = v.contentDetails ?? {};
  const st = v.status ?? {};
  const dur = duracionIso(cd.duration);
  const marcas = [];
  let apto = true;
  let motivo = null;
  if (sn.liveBroadcastContent === 'live' || sn.liveBroadcastContent === 'upcoming') {
    apto = false;
    motivo = sn.liveBroadcastContent === 'live' ? 'directo en curso' : 'directo o estreno próximo';
  } else if (dur === null || dur === 0) {
    apto = false;
    motivo = 'no apto todavía (sin duración)';
  }
  if (v.liveStreamingDetails && sn.liveBroadcastContent === 'none') marcas.push('directo grabado');
  if (dur !== null && dur > 0 && dur < MARCA_CORTO_S) marcas.push('posible corto');
  if (st.privacyStatus && st.privacyStatus !== 'public') {
    marcas.push('Gemini no lo lee por link');
    if (st.privacyStatus === 'private') { apto = false; motivo = motivo ?? 'privado'; }
  }
  return {
    video_id: v.id,
    url: `https://www.youtube.com/watch?v=${v.id}`,
    titulo: sn.title ?? null,
    canal: sn.channelTitle ?? null,
    canal_id: sn.channelId ?? null,
    fecha: typeof sn.publishedAt === 'string' ? sn.publishedAt.slice(0, 10) : null,
    duracion_s: dur,
    duracion: aMarca(dur),
    idioma: sn.defaultAudioLanguage ?? sn.defaultLanguage ?? null,
    licencia: st.license ?? null,
    reclamado: typeof cd.licensedContent === 'boolean' ? cd.licensedContent : null,
    subtitulos: cd.caption === 'true' ? true : cd.caption === 'false' ? false : null,
    privacidad: st.privacyStatus ?? null,
    marcas,
    apto,
    motivo,
    entra: null,
  };
}

function filaSinLlave(id) {
  return {
    video_id: id,
    url: `https://www.youtube.com/watch?v=${id}`,
    titulo: '[FALTA]', canal: '[FALTA]', canal_id: null, fecha: null,
    duracion_s: null, duracion: '[FALTA]', idioma: null, licencia: null, reclamado: null, subtitulos: null,
    privacidad: null, marcas: ['sin datos: no hay YOUTUBE_API_KEY'], apto: null,
    motivo: '[FALTA: duración, licencia y privacidad; con YOUTUBE_API_KEY se completan]', entra: null,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Llamadas a la API (o a respuestas guardadas)
// ---------------------------------------------------------------------------------------------------------------
export class ErrorApi extends Error {}

export function crearCliente({ llave = null, base = BASE_POR_DEFECTO, offline = null } = {}) {
  const cola = offline ? JSON.parse(JSON.stringify(offline)) : null;
  const cliente = {
    unidades: 0,
    async pedir(recurso, params) {
      cliente.unidades++;
      if (cola) {
        const lista = cola[recurso];
        if (!Array.isArray(lista) || !lista.length) throw new ErrorApi(`las respuestas guardadas no traen más «${recurso}»`);
        return lista.length > 1 ? lista.shift() : lista[0];
      }
      const qs = new URLSearchParams(params).toString();
      let res;
      try {
        res = await fetch(`${base.replace(/\/$/, '')}/${recurso}?${qs}`, { headers: { 'X-Goog-Api-Key': llave, Accept: 'application/json' } });
      } catch (e) {
        throw new ErrorApi(`no pude conectar con YouTube Data API (${e.cause?.code ?? e.message})`);
      }
      const texto = await res.text();
      let j = null;
      try { j = JSON.parse(texto); } catch { /* cuerpo no JSON */ }
      if (!res.ok) {
        const razon = j?.error?.errors?.[0]?.reason ?? j?.error?.status ?? '';
        if (/quota/i.test(razon)) throw new ErrorApi('se acabó el cupo del día de YouTube Data API (se reinicia a medianoche del Pacífico). Lo guardado sigue sirviendo.');
        if (/keyInvalid|API_KEY_INVALID/i.test(razon) || res.status === 400 && /key/i.test(texto)) throw new ErrorApi('la llave de YouTube no es válida o no tiene habilitada «YouTube Data API v3».');
        if (/accessNotConfigured|SERVICE_DISABLED/i.test(razon)) throw new ErrorApi('el proyecto de esa llave no tiene habilitada «YouTube Data API v3».');
        throw new ErrorApi(`YouTube Data API respondió ${res.status}${razon ? ` (${razon})` : ''}.`);
      }
      if (!j || typeof j !== 'object') throw new ErrorApi('YouTube Data API respondió algo que no es JSON.');
      return j;
    },
  };
  return cliente;
}

/** Playlist de subidas del canal. */
async function playlistDeSubidas(cliente, canal) {
  const r = await cliente.pedir('channels', { part: 'contentDetails,snippet', ...canal });
  const c = r.items?.[0];
  if (!c) throw new ErrorApi('no encontré ese canal. Revisa el @handle o el ID.');
  const id = c.contentDetails?.relatedPlaylists?.uploads;
  if (!id) throw new ErrorApi('el canal no expone su lista de subidas. Pega los links de los videos con --links.');
  return { id, canal: c.snippet?.title ?? null };
}

async function idsDePlaylist(cliente, playlistId, maxVideos) {
  const ids = [];
  let pageToken;
  do {
    const params = { part: 'contentDetails', playlistId, maxResults: String(POR_PAGINA) };
    if (pageToken) params.pageToken = pageToken;
    const r = await cliente.pedir('playlistItems', params);
    for (const it of r.items ?? []) {
      const id = it.contentDetails?.videoId;
      if (id && !ids.includes(id)) ids.push(id);
    }
    pageToken = r.nextPageToken;
  } while (pageToken && (!maxVideos || ids.length < maxVideos));
  return maxVideos ? ids.slice(0, maxVideos) : ids;
}

async function detalles(cliente, ids) {
  const filas = [];
  for (let i = 0; i < ids.length; i += POR_PAGINA) {
    const grupo = ids.slice(i, i + POR_PAGINA);
    const r = await cliente.pedir('videos', { part: 'snippet,contentDetails,status,liveStreamingDetails', id: grupo.join(','), maxResults: String(POR_PAGINA) });
    const porId = new Map((r.items ?? []).map((v) => [v.id, v]));
    for (const id of grupo) {
      const v = porId.get(id);
      filas.push(v ? fila(v) : { ...filaSinLlave(id), titulo: '[FALTA]', marcas: ['la API no lo devolvió (borrado, privado o mal escrito)'], apto: false, motivo: 'no disponible' });
    }
  }
  return filas;
}

/** Arma la tabla completa. */
export async function listar({ canal = null, playlist = null, links = [], cliente, llave, hoy, maxVideos = null, usadasHoy = 0 }) {
  const avisos = [];
  let origen;
  let ids = [];
  if (canal || playlist) {
    let pl = playlist;
    if (canal) {
      const c = leerCanal(canal);
      if (c.error) throw new ErrorApi(c.error);
      const s = await playlistDeSubidas(cliente, c);
      pl = s.id;
      origen = { tipo: 'canal', valor: canal, canal: s.canal };
    } else origen = { tipo: 'playlist', valor: playlist };
    ids = await idsDePlaylist(cliente, pl, maxVideos);
    if (!ids.length) {
      return { vacia: true, origen, avisos: ['La lista llegó vacía (a veces pasa con la lista de subidas). Pega los links de los videos con --links.'], videos: [] };
    }
  } else origen = { tipo: 'links', valor: `${links.length} link(s)` };
  for (const l of links) {
    const id = idDeVideo(l);
    if (!id) { avisos.push(`No reconozco «${l.slice(0, 80)}» como link de video: lo salté.`); continue; }
    if (!ids.includes(id)) ids.push(id);
  }
  if (maxVideos) ids = ids.slice(0, maxVideos);
  if (!ids.length) return { vacia: true, origen, avisos: [...avisos, 'Ningún link es de un video de YouTube: pega links como https://www.youtube.com/watch?v=… o https://youtu.be/….'], videos: [] };
  const videos = llave || cliente.offline ? await detalles(cliente, ids) : ids.map(filaSinLlave);
  videos.forEach((v, i) => { v.n = i + 1; v.fuente = `F${i + 1}`; });
  const total = usadasHoy + cliente.unidades;
  if (total >= AVISO_UNIDADES) avisos.push(`Van unas ${total} unidades de 10,000 hoy: deja margen para revisar licencias y releer.`);
  const aptos = videos.filter((v) => v.apto === true).length;
  const sinSub = videos.filter((v) => v.subtitulos === false).length;
  if (sinSub) avisos.push(`${sinSub} video(s) sin subtítulos: no tienen «Mostrar transcripción», solo se leen con Gemini.`);
  return {
    vacia: false,
    generado: hoy,
    vence: sumarDias(hoy, CACHE_DIAS),
    origen,
    unidades: cliente.unidades,
    aptos,
    avisos,
    videos,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

function tablaMd(videos) {
  const l = ['| # | Título | Duración | Fecha | Licencia | Subtítulos | Marcas | ¿Apto? |', '|---|---|---|---|---|---|---|---|'];
  for (const v of videos) {
    const titulo = String(v.titulo ?? '').replace(/\|/g, '/').slice(0, 70);
    const sub = v.subtitulos === true ? 'sí' : v.subtitulos === false ? 'no' : '[FALTA]';
    const apto = v.apto === true ? 'sí' : v.apto === false ? `no (${v.motivo})` : '[FALTA]';
    l.push(`| ${v.fuente} | ${titulo} | ${v.duracion} | ${v.fecha ?? '[FALTA]'} | ${v.licencia ?? '[FALTA]'}${v.reclamado ? ' · reclamado' : ''} | ${sub} | ${v.marcas.join(', ')} | ${apto} |`);
  }
  return l.join('\n');
}

async function principal() {
  const argv = process.argv.slice(2);
  const o = { links: [] };
  const conValor = new Set(['--canal', '--playlist', '--links', '--video', '--salida', '--max-videos', '--usadas-hoy', '--offline', '--hoy']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (conValor.has(a)) {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      const v = argv[++i];
      if (a === '--video') o.links.push(v);
      else if (a === '--links') o.archivoLinks = v;
      else o[a.slice(2)] = v;
    } else salirUso(`no conozco la opción «${a}»`);
  }
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }
  const hoy = o.hoy ?? new Date().toLocaleDateString('en-CA');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hoy) || Number.isNaN(Date.parse(`${hoy}T00:00:00Z`))) salirUso('--hoy debe ser AAAA-MM-DD');
  if (o.canal && o.playlist) salirUso('usa --canal o --playlist, no los dos');
  const links = [...o.links];
  if (o.archivoLinks) {
    if (!fs.existsSync(o.archivoLinks)) salirUso(`no encuentro ${o.archivoLinks}`);
    for (const l of fs.readFileSync(o.archivoLinks, 'utf8').split(/\r?\n/)) if (l.trim() && !l.trim().startsWith('#')) links.push(l.trim());
  }
  if (!o.canal && !o.playlist && !links.length) salirUso('pásame --canal, --playlist o --links/--video');
  let maxVideos = null;
  if (o['max-videos'] !== undefined) {
    maxVideos = Number(o['max-videos']);
    if (!Number.isInteger(maxVideos) || maxVideos < 1) salirUso('--max-videos debe ser un entero positivo');
  }
  let usadasHoy = 0;
  if (o['usadas-hoy'] !== undefined) {
    usadasHoy = Number(o['usadas-hoy']);
    if (!Number.isInteger(usadasHoy) || usadasHoy < 0) salirUso('--usadas-hoy debe ser un entero sin separador de miles');
  }
  let playlist = null;
  if (o.playlist) {
    playlist = leerPlaylist(o.playlist);
    if (!playlist) salirUso('no reconozco esa playlist: pásame su link (con list=…) o su ID');
  }

  let offline = null;
  if (o.offline) {
    if (!fs.existsSync(o.offline)) salirUso(`no encuentro ${o.offline}`);
    try { offline = JSON.parse(fs.readFileSync(o.offline, 'utf8')); } catch { salirUso(`${o.offline} no es JSON válido`); }
    if (!offline || typeof offline !== 'object' || Array.isArray(offline)) salirUso(`${o.offline} debe ser un objeto con channels, playlistItems y videos`);
  }
  const llave = leerLlave('YOUTUBE_API_KEY');
  if (!llave && !offline && (o.canal || playlist)) {
    process.stderr.write('Error: sin YOUTUBE_API_KEY no puedo listar un canal ni una playlist. Crea la llave (consola de Google Cloud → «YouTube Data API v3») o pega los links de los videos con --links.\n');
    return 2;
  }
  const cliente = crearCliente({ llave, base: process.env.YOUTUBE_BASE_URL || BASE_POR_DEFECTO, offline });
  cliente.offline = !!offline;

  let r;
  try {
    r = await listar({ canal: o.canal ?? null, playlist, links, cliente, llave, hoy, maxVideos, usadasHoy });
  } catch (e) {
    if (e instanceof ErrorApi) {
      process.stdout.write(`NO PASA: ${e.message}\n`);
      return 1;
    }
    throw e;
  }
  if (!llave && !offline) r.avisos.unshift('Sin YOUTUBE_API_KEY: la tabla solo trae los links. Duración, licencia y subtítulos quedan [FALTA].');
  if (o.salida && !r.vacia) {
    fs.mkdirSync(path.dirname(path.resolve(o.salida)), { recursive: true });
    fs.writeFileSync(o.salida, JSON.stringify(r, null, 2) + '\n');
  }
  if (o.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    const l = [];
    if (r.vacia) l.push('NO PASA: la lista llegó vacía.');
    else {
      l.push(`${r.videos.length} video(s) · ${r.aptos} apto(s) · ${r.unidades} unidad(es) de YouTube Data API · vence ${r.vence}`);
      l.push('', tablaMd(r.videos), '');
      l.push('Marca cuáles entran («entra»: true) y por qué quedan fuera los demás. El script no elige por ti.');
      if (o.salida) l.push(`Guardado en ${o.salida}`);
    }
    for (const a of r.avisos) l.push(`Aviso: ${a}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  if (r.vacia) return 1;
  if (llave || offline) return r.aptos > 0 ? 0 : 1;
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => process.exit(c), (e) => { process.stderr.write(`Error: ${e.message}\n`); process.exit(2); });
}
