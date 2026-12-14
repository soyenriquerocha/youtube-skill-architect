#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// subir-video.mjs: para videos PROPIOS de la persona (cursos o clases en su disco). Sube el archivo por la API de
// archivos de Gemini, espera a que quede activo, lo analiza con el mismo esquema que leer-video.mjs y lo borra al
// terminar (pase lo que pase). Antes avisa: el archivo sale de tu computadora, queda hasta 48 h en Google y en el
// nivel gratis Google puede usarlo. Sin --si solo muestra el plan. Con --audio transcribe audio propio.
// Nunca toca YouTube. Lee GEMINI_API_KEY del entorno o del .env de la carpeta actual.
// Solo librería estándar de Node >= 20.
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { leerLlave, leerUnVideo, colaOffline, aSegundos, aMarca, COBERTURA_MIN, MODELO_POR_DEFECTO, ErrorGemini } from './leer-video.mjs';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Tamaño máximo por archivo: 2 GB. Dos páginas oficiales difieren (una dice 2 GB para todos, otra 2 GB en el gratis y
// 20 GB en el de paga); se valida el tope que comparten las dos.
export const TOPE_ARCHIVO = 2 * 1024 ** 3;
// Cada cuánto se pregunta si el archivo ya quedó activo, y cuánto se espera como máximo. Criterio propio: un video de
// hasta 2 GB suele quedar listo en pocos minutos; 10 minutos deja holgura sin dejar el proceso colgado.
export const ESPERA_ESTADO_MS = 5000;
export const MAX_ESPERA_ACTIVO_MS = 10 * 60 * 1000;
// Modelo de transcripción para --audio: el que la documentación nombra para marcas por palabra y español LATAM.
export const MODELO_AUDIO = 'gemini-transcribe-1';
export const IDIOMA_AUDIO = 'es-419';
const BASE_POR_DEFECTO = 'https://generativelanguage.googleapis.com';
const MIME = {
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo',
  '.mpeg': 'video/mpeg', '.mpg': 'video/mpeg', '.m4v': 'video/mp4', '.3gp': 'video/3gpp',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.ogg': 'audio/ogg',
};

const AYUDA = `subir-video.mjs: analiza un video TUYO subiéndolo a la API de archivos de Gemini (y lo borra al final)

Uso:
  node subir-video.mjs --archivo <clase.mp4> --duracion <seg|H:MM:SS> --salida <trabajo/<puesto>/lecturas> [opciones]

Opciones:
  --fuente F<n>     Número de fuente (por defecto F1).     --titulo "<texto>"   Título para la ficha.
  --modelo <id>     Modelo de Gemini (por defecto GEMINI_MODELO o ${MODELO_POR_DEFECTO}).
  --audio           Es audio: transcribe con ${MODELO_AUDIO} (${IDIOMA_AUDIO}) en vez de analizar video.
  --simular         Solo muestra el plan; no sube nada.
  --si              Sube de verdad (después del «sí» de la persona). Sin --si, muestra el plan.
  --offline <respuesta.json>  No sube: usa una respuesta guardada de Gemini (pruebas y demos).
  --json            Resumen en JSON.

Antes de subir, ten claro: el archivo sale de tu computadora, queda hasta 48 h en Google (aquí se borra al terminar)
y en el nivel gratis Google puede usar lo que mandas para mejorar sus productos. Con datos de clientes o alumnos,
usa una llave de paga o no lo subas. Tope: 2 GB por archivo. Lo que subes no se puede volver a bajar.

Para pruebas: GEMINI_BASE_URL cambia el servidor y ARQ_ESPERA_FACTOR=0 quita las esperas.

Salida: 0 = leído y borrado · 1 = no quedó completo, Google no lo procesó o la API falló · 2 = error de uso o falta la llave.`;

export function validarArchivo(tamano, nombre) {
  const ext = path.extname(nombre).toLowerCase();
  if (!MIME[ext]) return { ok: false, motivo: `no reconozco la extensión «${ext || '(ninguna)'}». Usa mp4, mov, webm, mkv, mp3, wav, m4a…` };
  if (tamano <= 0) return { ok: false, motivo: 'el archivo está vacío' };
  if (tamano > TOPE_ARCHIVO) return { ok: false, motivo: `pesa ${(tamano / 1024 ** 3).toFixed(2)} GB y el tope es 2 GB: recórtalo o expórtalo más ligero` };
  return { ok: true, mime: MIME[ext] };
}

const factorEspera = () => {
  const f = Number(process.env.ARQ_ESPERA_FACTOR);
  return Number.isFinite(f) && f >= 0 ? f : 1;
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms * factorEspera()));

async function pedirJson(url, opciones, que) {
  let res;
  try { res = await fetch(url, opciones); } catch (e) { throw new ErrorGemini(`no pude conectar para ${que} (${e.cause?.code ?? e.message})`, 'parar'); }
  const texto = await res.text();
  if (!res.ok) throw new ErrorGemini(`${que}: la API respondió ${res.status}`, 'parar', { estado: res.status });
  try { return { json: texto ? JSON.parse(texto) : {}, res }; } catch { throw new ErrorGemini(`${que}: la respuesta no es JSON`, 'parar'); }
}

/** Sube por el protocolo reanudable de la API de archivos. Devuelve el recurso del archivo. */
export async function subir({ base, llave, ruta, mime, tamano }) {
  const inicio = await fetch(`${base}/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': llave,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(tamano),
      'X-Goog-Upload-Header-Content-Type': mime,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: path.basename(ruta) } }),
  }).catch((e) => { throw new ErrorGemini(`no pude conectar para subir (${e.cause?.code ?? e.message})`, 'parar'); });
  if (!inicio.ok) throw new ErrorGemini(`al iniciar la subida la API respondió ${inicio.status}`, 'parar', { estado: inicio.status });
  const destino = inicio.headers.get('x-goog-upload-url');
  if (!destino) throw new ErrorGemini('la API no devolvió la dirección de subida', 'parar');
  const { json } = await pedirJson(destino, {
    method: 'POST',
    headers: { 'x-goog-api-key': llave, 'Content-Length': String(tamano), 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' },
    body: Readable.toWeb(fs.createReadStream(ruta)),
    duplex: 'half',
  }, 'subir el archivo');
  const archivo = json.file ?? json;
  if (!archivo?.name) throw new ErrorGemini('la subida terminó sin nombre de archivo', 'parar');
  return archivo;
}

export async function esperarActivo({ base, llave, nombre }) {
  const limite = Date.now() + MAX_ESPERA_ACTIVO_MS * Math.max(factorEspera(), 0.0001);
  for (;;) {
    const { json } = await pedirJson(`${base}/v1beta/${nombre}`, { headers: { 'x-goog-api-key': llave } }, 'consultar el estado del archivo');
    if (json.state === 'ACTIVE') return json;
    if (json.state === 'FAILED') throw new ErrorGemini('Google no pudo procesar el archivo (estado FAILED): revisa que el video abra bien', 'parar');
    if (Date.now() > limite) throw new ErrorGemini(`el archivo no quedó activo en ${MAX_ESPERA_ACTIVO_MS / 60000} minutos`, 'parar');
    await dormir(ESPERA_ESTADO_MS);
  }
}

export async function borrar({ base, llave, nombre }) {
  try {
    const res = await fetch(`${base}/v1beta/${nombre}`, { method: 'DELETE', headers: { 'x-goog-api-key': llave } });
    return res.ok;
  } catch { return false; }
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------
function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

async function principal() {
  const argv = process.argv.slice(2);
  const o = { fuente: 'F1' };
  const conValor = new Set(['--archivo', '--duracion', '--salida', '--fuente', '--titulo', '--modelo', '--offline']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (a === '--simular') o.simular = true;
    else if (a === '--si') o.si = true;
    else if (a === '--audio') o.audio = true;
    else if (conValor.has(a)) {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else salirUso(`no conozco la opción «${a}»`);
  }
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }
  if (!o.archivo) salirUso('falta --archivo');
  if (!fs.existsSync(o.archivo) || !fs.statSync(o.archivo).isFile()) salirUso(`no encuentro el archivo ${o.archivo}`);
  if (!/^F\d+$/.test(o.fuente)) salirUso('--fuente debe ser F seguido de un número');
  const duracion = aSegundos(o.duracion ?? '');
  if (!duracion || duracion <= 0) salirUso('falta --duracion (segundos o H:MM:SS; la ves en tu reproductor)');
  if (!o.salida && !o.simular) salirUso('falta --salida (la carpeta lecturas/ del puesto)');
  const modelo = o.modelo || (o.audio ? MODELO_AUDIO : leerLlave('GEMINI_MODELO') || MODELO_POR_DEFECTO);
  if (!/^[\w.-]+$/.test(modelo)) salirUso('el modelo solo lleva letras, números, puntos y guiones');

  const tamano = fs.statSync(o.archivo).size;
  const v = validarArchivo(tamano, o.archivo);
  if (!v.ok) { process.stdout.write(`NO PASA: ${v.motivo}.\n`); return 1; }
  if (o.audio && !v.mime.startsWith('audio/')) salirUso('--audio es para archivos de audio (mp3, wav, m4a…)');

  const aviso = [
    `Archivo: ${path.basename(o.archivo)} · ${(tamano / 1024 ** 2).toFixed(1)} MB · ${v.mime} · ${aMarca(duracion)} · modelo ${modelo}`,
    'Antes de subir: el archivo sale de tu computadora y queda hasta 48 h en Google (este script lo borra al terminar).',
    'En el nivel gratis Google puede usar lo que mandas para mejorar sus productos. Con datos de clientes o alumnos, usa una llave de paga o no lo subas.',
  ];
  if (o.simular || (!o.si && !o.offline)) {
    const plan = { plan: true, archivo: path.basename(o.archivo), bytes: tamano, mime: v.mime, duracion_s: duracion, modelo, avisos: aviso.slice(1) };
    if (o.json) process.stdout.write(JSON.stringify(plan, null, 2) + '\n');
    else process.stdout.write([...aviso, o.simular ? 'Simulación: no subí nada.' : 'No subí nada. Con el «sí» de la persona, corre de nuevo con --si.'].join('\n') + '\n');
    return 0;
  }

  const llave = leerLlave('GEMINI_API_KEY');
  if (!llave && !o.offline) {
    process.stderr.write('Error: falta GEMINI_API_KEY (ni en el entorno ni en el .env de esta carpeta). Créala en https://aistudio.google.com/apikey.\n');
    return 2;
  }
  let siguienteOffline = null;
  if (o.offline) {
    if (!fs.existsSync(o.offline)) salirUso(`no encuentro ${o.offline}`);
    let j;
    try { j = JSON.parse(fs.readFileSync(o.offline, 'utf8')); } catch { salirUso(`${o.offline} no es JSON válido`); }
    if (!j || typeof j !== 'object' || Array.isArray(j)) salirUso(`${o.offline} debe ser un objeto JSON`);
    siguienteOffline = colaOffline(j);
  }
  fs.mkdirSync(o.salida, { recursive: true });
  const base = (process.env.GEMINI_BASE_URL || BASE_POR_DEFECTO).replace(/\/$/, '');
  const registro = (m) => { if (!o.json) process.stderr.write(`${m}\n`); };
  if (!o.json) process.stderr.write(aviso.join('\n') + '\n');

  let archivo = null;
  let borrado = null;
  let resultado = null;
  let fallo = null;
  try {
    let uri = 'offline';
    let mime = v.mime;
    if (!o.offline) {
      archivo = await subir({ base, llave, ruta: o.archivo, mime: v.mime, tamano });
      registro(`Subido como ${archivo.name}; esperando a que quede activo…`);
      const activo = await esperarActivo({ base, llave, nombre: archivo.name });
      uri = activo.uri ?? archivo.uri;
      mime = activo.mimeType ?? v.mime;
    }
    const video = {
      fuente: o.fuente, via: 'propio', url: uri, video_id: null, archivo_local: `${path.basename(o.archivo)}:${tamano}`,
      titulo: o.titulo ?? path.basename(o.archivo), canal: 'video propio', duracion_s: duracion, idioma: null, licencia: 'propio', mime_type: mime,
    };
    resultado = await leerUnVideo(video, {
      salida: o.salida, modelo, hoy: new Date().toLocaleDateString('en-CA'), modoTexto: !!o.audio, audio: !!o.audio,
      idioma: o.audio ? IDIOMA_AUDIO : null, registro,
      api: { base, llave, modelo, siguienteOffline, registro },
      guardarAvance: () => {},
    });
  } catch (e) {
    if (!(e instanceof ErrorGemini)) throw e;
    fallo = e.message;
  } finally {
    if (archivo?.name) borrado = await borrar({ base, llave, nombre: archivo.name });
  }

  const pasa = !fallo && !!resultado?.completo;
  const resumen = { pasa, fuente: o.fuente, modelo, resultado, fallo, subido: !!archivo, borrado };
  if (o.json) process.stdout.write(JSON.stringify(resumen, null, 2) + '\n');
  else {
    const l = [];
    if (resultado) l.push(`${resultado.completo ? 'LEÍDO' : 'INCOMPLETO'} · ${o.fuente} · ${Math.round(resultado.cobertura * 100)}% (mínimo ${Math.round(COBERTURA_MIN * 100)}%) · ${resultado.ideas} idea(s) · ${resultado.archivo}`);
    if (fallo) l.push(`NO PASA: ${fallo}.`);
    if (archivo) l.push(borrado ? `Borré ${archivo.name} de Google.` : `No pude borrar ${archivo.name}: se borra solo a las 48 h, o bórralo desde AI Studio.`);
    process.stdout.write(l.join('\n') + '\n');
  }
  return pasa ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => process.exit(c), (e) => { process.stderr.write(`Error: ${e.message}\n`); process.exit(2); });
}
