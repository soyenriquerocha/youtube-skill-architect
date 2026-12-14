#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// colocar-build.mjs: instala una build aprobada (skills y agentes en trabajo/<puesto>/build/) en .claude/ de tu
// proyecto, o en ~/.claude solo con tu «sí». Antes corre comprobar-citas y no instala si no pasa. Reconstruye cada
// cabecera solo con los campos permitidos, rechaza nombres raros, enlaces simbólicos que salen de la carpeta y
// líneas que corren comandos al cargar. Respalda lo que ya existía en .respaldo/. Sin red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { comprobar } from '../../comprobar-citas/scripts/comprobar-citas.mjs';

// ---------------------------------------------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------------------------------------------

// Campos que sobreviven en la cabecera de una skill: los portables (funcionan en Claude Code, claude.ai y la API).
// Sin allowed-tools: daría permisos sin preguntar.
export const CAMPOS_SKILL = ['name', 'description', 'license', 'compatibility', 'metadata'];
// En un agente, además de nombre y descripción, sus herramientas y su modelo. Nada de permissionMode ni hooks.
export const CAMPOS_AGENTE = ['name', 'description', 'tools', 'model'];
// Herramientas que recibe un agente que no declara ninguna: sin «tools», heredaría todas.
export const TOOLS_SOLO_LECTURA = 'Read, Grep, Glob';
// Nombre válido: minúsculas, números y guiones, hasta 64 caracteres (límite de Claude Code), sin «claude».
const RE_NOMBRE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NOMBRE_MAX = 64;
// Una línea !`comando` en un .md se ejecuta antes de que Claude lea la skill.
const RE_INYECCION = /!`[^`\n]*`/;

const AYUDA = `colocar-build.mjs: instala una build aprobada en .claude/ (proyecto por defecto)

Uso:
  node colocar-build.mjs --build <trabajo/…/build> --corpus <trabajo/…> [--proyecto .] [--si] [--json]
  node colocar-build.mjs --build <…> --corpus <…> --global --si        (exige ARQ_SI=1: aplica en todos tus proyectos)
  node colocar-build.mjs --quitar <nombre> [--proyecto .] [--global] [--si]

Sin --si solo muestra el plan (lo mismo que --simular). Con --si escribe.
--corpus      carpeta con las lecturas y bloques; comprobar-citas corre antes y, si no pasa, no se instala nada.
--sin-corpus  instala sin comprobar las citas (solo etiquetas, restos y llaves); el reporte lo dice.
--conectores  conserva mcpServers en los agentes (solo si el puesto necesita un conector que tú elegiste).
--global      escribe en ~/.claude: le gana a una skill del proyecto con el mismo nombre. Pide ARQ_SI=1 además de --si.
              Sin --global se niega si el proyecto es tu carpeta personal, la contiene o queda dentro de ~/.claude.
--quitar      desinstala skills/<nombre>, agents/<nombre>.md y referencias/<nombre>, con respaldo.

La build puede traer .claude/skills/<n>/SKILL.md, .claude/agents/<n>.md y .claude/referencias/<n>/ (reglas y fuentes
de un agente sin skill). Si ya existe una con el mismo nombre, la anterior va a .respaldo/<fecha-hora>/.

Salida: 0 = instalado o plan listo · 1 = no pasa (citas, nombres, enlaces, cabecera o falta tu «sí») · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Cabecera
// ---------------------------------------------------------------------------------------------------------------

/** Parte un .md en cabecera (bloques por clave) y cuerpo. null si no hay cabecera. */
export function partir(texto) {
  const lineas = String(texto).split(/\r?\n/);
  if (lineas[0] !== '---') return null;
  const fin = lineas.indexOf('---', 1);
  if (fin === -1) return null;
  const bloques = [];
  const raros = [];
  for (let i = 1; i < fin; i++) {
    const l = lineas[i];
    const m = l.match(/^([A-Za-z][\w-]*):(.*)$/);
    if (m) bloques.push({ clave: m[1], valor: m[2].trim(), lineas: [l] });
    else if (bloques.length && (l === '' || /^\s/.test(l))) bloques[bloques.length - 1].lineas.push(l);
    else raros.push(i + 1);
  }
  return { bloques, raros, cuerpo: lineas.slice(fin + 1).join('\n') };
}

const sinComillas = (v) => v.replace(/^(['"])(.*)\1$/, '$2').trim();

/** Revisa y reconstruye la cabecera. Devuelve { texto, quitados, agregados, problemas }. */
export function reconstruir(texto, { tipo, nombre, conectores = false }) {
  const problemas = [];
  const p = partir(texto);
  if (!p) return { problemas: ['no tiene cabecera --- … --- al inicio'] };
  if (p.raros.length) problemas.push(`la cabecera tiene líneas que no son campos (línea ${p.raros.join(', ')})`);
  const permitidos = tipo === 'skill' ? CAMPOS_SKILL : conectores ? [...CAMPOS_AGENTE, 'mcpServers'] : CAMPOS_AGENTE;
  const vistos = new Set();
  for (const b of p.bloques) {
    if (vistos.has(b.clave)) problemas.push(`el campo «${b.clave}» está dos veces`);
    vistos.add(b.clave);
  }
  const nb = p.bloques.find((b) => b.clave === 'name');
  if (!nb) problemas.push('falta «name»');
  else {
    const v = sinComillas(nb.valor);
    if (nb.lineas.length > 1 && nb.lineas.slice(1).some((l) => l.trim())) problemas.push('«name» ocupa más de una línea');
    if (v !== nombre) problemas.push(`«name» dice «${v}» y la ${tipo === 'skill' ? 'carpeta' : 'archivo'} se llama «${nombre}»`);
  }
  const db = p.bloques.find((b) => b.clave === 'description');
  if (!db || !db.lineas.join('\n').replace(/^description:\s*[>|]?-?/, '').trim()) problemas.push('falta «description»');
  const quitados = p.bloques.filter((b) => !permitidos.includes(b.clave)).map((b) => b.clave);
  const quedan = p.bloques.filter((b) => permitidos.includes(b.clave));
  const agregados = [];
  if (tipo === 'agente' && !quedan.some((b) => b.clave === 'tools')) {
    const k = quedan.findIndex((b) => b.clave === 'description');
    quedan.splice(k + 1, 0, { clave: 'tools', lineas: [`tools: ${TOOLS_SOLO_LECTURA}`] });
    agregados.push(`tools: ${TOOLS_SOLO_LECTURA}`);
  }
  const cab = ['---', ...quedan.flatMap((b) => b.lineas), '---'].join('\n');
  return { texto: `${cab}\n${p.cuerpo}`, quitados, agregados, problemas };
}

export function nombreValido(n) {
  if (!RE_NOMBRE.test(n)) return 'solo minúsculas, números y guiones';
  if (n.length > NOMBRE_MAX) return `más de ${NOMBRE_MAX} caracteres`;
  if (n.includes('claude')) return 'lleva «claude»';
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------------------------

function raizClaude(build) {
  const b = path.resolve(build);
  return fs.existsSync(path.join(b, '.claude')) ? path.join(b, '.claude') : b;
}

/** Recorre una carpeta y avisa de enlaces simbólicos: los de carpeta y los que salen de la build se rechazan. */
function archivosDe(dir, raiz, problemas, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const rel = path.relative(raiz, p);
    if (e.isSymbolicLink()) {
      let real;
      try {
        real = fs.realpathSync(p);
      } catch {
        problemas.push(`${rel}: enlace simbólico roto`);
        continue;
      }
      const raizReal = fs.realpathSync(raiz);
      if (!real.startsWith(raizReal + path.sep)) problemas.push(`${rel}: enlace simbólico que sale de la build`);
      else if (fs.statSync(real).isDirectory()) problemas.push(`${rel}: enlace simbólico a una carpeta (cópiala de verdad)`);
      else out.push(p);
    } else if (e.isDirectory()) archivosDe(p, raiz, problemas, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** Arma el plan: qué se instala, de dónde, a dónde, y qué problemas hay. No escribe nada. */
export function planear({ build, destino, conectores = false, global = false }) {
  const problemas = [];
  const base = raizClaude(build);
  const piezas = [];
  const raizBuild = path.resolve(build);
  const todos = archivosDe(raizBuild, raizBuild, problemas);
  for (const a of todos) {
    if (!/\.(md|markdown)$/i.test(a)) continue;
    const t = fs.readFileSync(a, 'utf8');
    const lineas = t.split(/\r?\n/);
    const k = lineas.findIndex((l) => RE_INYECCION.test(l));
    if (k !== -1) problemas.push(`${path.relative(raizBuild, a)}:${k + 1}: línea !\`…\` que corre un comando al cargar`);
  }
  const dirSkills = path.join(base, 'skills');
  if (fs.existsSync(dirSkills)) {
    for (const e of fs.readdirSync(dirSkills, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const n = e.name;
      const malo = nombreValido(n);
      if (malo) { problemas.push(`skill «${n}»: nombre raro (${malo})`); continue; }
      const sk = path.join(dirSkills, n, 'SKILL.md');
      if (!fs.existsSync(sk)) { problemas.push(`skill «${n}»: no tiene SKILL.md`); continue; }
      const r = reconstruir(fs.readFileSync(sk, 'utf8'), { tipo: 'skill', nombre: n });
      for (const x of r.problemas) problemas.push(`skill «${n}»: ${x}`);
      piezas.push({ tipo: 'skill', nombre: n, origen: path.join(dirSkills, n), destino: path.join(destino, 'skills', n), quitados: r.quitados ?? [], agregados: r.agregados ?? [], texto: r.texto });
    }
  }
  const dirAgentes = path.join(base, 'agents');
  if (fs.existsSync(dirAgentes)) {
    for (const e of fs.readdirSync(dirAgentes, { withFileTypes: true })) {
      if (e.isDirectory()) { problemas.push(`agents/${e.name}/: un agente es un solo archivo .md; sus reglas y fuentes van en referencias/${e.name}/`); continue; }
      if (!/\.md$/.test(e.name)) continue;
      const n = e.name.replace(/\.md$/, '');
      const malo = nombreValido(n);
      if (malo) { problemas.push(`agente «${n}»: nombre raro (${malo})`); continue; }
      const r = reconstruir(fs.readFileSync(path.join(dirAgentes, e.name), 'utf8'), { tipo: 'agente', nombre: n, conectores });
      for (const x of r.problemas) problemas.push(`agente «${n}»: ${x}`);
      let texto = r.texto;
      // En global, las rutas del proyecto a skills o referencias apuntan a ~/.claude.
      if (global && texto) texto = texto.replace(/(^|[^~\w/.])\.claude\/(skills|referencias)\//g, '$1~/.claude/$2/');
      piezas.push({ tipo: 'agente', nombre: n, origen: path.join(dirAgentes, e.name), destino: path.join(destino, 'agents', e.name), quitados: r.quitados ?? [], agregados: r.agregados ?? [], texto });
    }
  }
  const dirRef = path.join(base, 'referencias');
  if (fs.existsSync(dirRef)) {
    for (const e of fs.readdirSync(dirRef, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const malo = nombreValido(e.name);
      if (malo) { problemas.push(`referencias «${e.name}»: nombre raro (${malo})`); continue; }
      piezas.push({ tipo: 'referencias', nombre: e.name, origen: path.join(dirRef, e.name), destino: path.join(destino, 'referencias', e.name), quitados: [], agregados: [] });
    }
  }
  if (!piezas.some((x) => x.tipo !== 'referencias')) problemas.push('la build no trae ninguna skill (.claude/skills/<n>/SKILL.md) ni agente (.claude/agents/<n>.md)');
  for (const x of piezas) x.existe = fs.existsSync(x.destino);
  return { piezas, problemas };
}

/** Ruta real aunque todavía no exista: resuelve el tramo que sí existe (enlaces incluidos) y le pega el resto. */
function rutaReal(ruta) {
  let actual = path.resolve(ruta);
  const resto = [];
  while (!fs.existsSync(actual)) {
    const arriba = path.dirname(actual);
    if (arriba === actual) break;
    resto.unshift(path.basename(actual));
    actual = arriba;
  }
  let base = actual;
  try { base = fs.realpathSync(actual); } catch { /* se queda como está */ }
  return path.join(base, ...resto);
}

const contiene = (padre, hijo) => hijo === padre || hijo.startsWith(padre.endsWith(path.sep) ? padre : padre + path.sep);

/**
 * ¿Por qué no se coloca en este proyecto? null si se puede. Sin --global, el proyecto tiene que ser una carpeta de
 * proyecto: ni tu carpeta personal (su .claude/ es ~/.claude y aplicaría en todos tus proyectos), ni una que la
 * contenga, ni la raíz del disco, ni algo dentro de ~/.claude. Para todos tus proyectos está --global con ARQ_SI=1.
 */
export function motivoParaNegarse(proyecto, { home = os.homedir() } = {}) {
  const p = rutaReal(proyecto);
  const casa = rutaReal(home);
  const global = 'Para instalar en todos tus proyectos usa --global, que pide tu «sí» (ARQ_SI=1).';
  if (p === casa) return `No coloco con tu carpeta personal como proyecto (${home}): su .claude/ es ~/.claude y aplicaría en todos tus proyectos. Abre la carpeta de tu proyecto. ${global}`;
  if (p === path.parse(p).root) return 'No coloco en la raíz del disco. Abre la carpeta de tu proyecto.';
  if (contiene(p, casa)) return `No coloco en ${p}: contiene tu carpeta personal. Abre la carpeta de tu proyecto.`;
  if (contiene(path.join(casa, '.claude'), p) || contiene(path.join(casa, '.claude'), path.join(p, '.claude'))) return `No coloco dentro de ~/.claude sin --global. ${global}`;
  return null;
}

function sello(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function copiar(origen, destino) {
  const st = fs.statSync(origen);
  if (st.isDirectory()) {
    fs.mkdirSync(destino, { recursive: true });
    for (const n of fs.readdirSync(origen)) copiar(path.join(origen, n), path.join(destino, n));
  } else {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, fs.readFileSync(origen));
  }
}

function respaldar(ruta, destinoBase, respaldoBase) {
  const rel = path.relative(destinoBase, ruta);
  const a = path.join(respaldoBase, rel);
  fs.mkdirSync(path.dirname(a), { recursive: true });
  fs.renameSync(ruta, a);
  return a;
}

/** Escribe el plan ya aprobado. */
export function escribir(plan, { destino, respaldo }) {
  const hechos = [];
  for (const x of plan.piezas) {
    let resp = null;
    if (fs.existsSync(x.destino)) resp = respaldar(x.destino, destino, respaldo);
    if (x.tipo === 'skill') {
      copiar(x.origen, x.destino);
      fs.writeFileSync(path.join(x.destino, 'SKILL.md'), x.texto);
    } else if (x.tipo === 'agente') {
      fs.mkdirSync(path.dirname(x.destino), { recursive: true });
      fs.writeFileSync(x.destino, x.texto);
    } else copiar(x.origen, x.destino);
    hechos.push({ tipo: x.tipo, nombre: x.nombre, destino: x.destino, respaldo: resp });
  }
  return hechos;
}

// ---------------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------------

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
    else if (a === '--corpus') op.corpus = sig();
    else if (a === '--sin-corpus') op.sinCorpus = true;
    else if (a === '--proyecto') op.proyecto = sig();
    else if (a === '--global') op.global = true;
    else if (a === '--si') op.si = true;
    else if (a === '--simular') op.simular = true;
    else if (a === '--conectores') op.conectores = true;
    else if (a === '--quitar') op.quitar = sig();
    else throw new Error(`No conozco la opción ${a}. Usa --help.`);
  }
  return op;
}

function salir(op, codigo, datos, texto) {
  console.log(op.json ? JSON.stringify(datos, null, 2) : texto);
  process.exit(codigo);
}

function principal() {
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
  const proyecto = path.resolve(op.proyecto ?? process.cwd());
  if (!op.global) {
    const motivo = motivoParaNegarse(proyecto);
    if (motivo) salir(op, 1, { veredicto: 'NO PASA', motivo }, `NO PASA: ${motivo}`);
  }
  const destino = op.global ? path.join(os.homedir(), '.claude') : path.join(proyecto, '.claude');
  const respaldo = op.global ? path.join(destino, '.respaldo', sello()) : path.join(proyecto, '.respaldo', sello(), '.claude');
  const escribe = op.si && !op.simular;
  const donde = op.global ? '~/.claude (todos tus proyectos)' : `${path.relative(process.cwd(), destino) || '.claude'} (este proyecto)`;
  if (escribe && op.global && process.env.ARQ_SI !== '1') {
    salir(op, 1, { veredicto: 'FALTA TU SÍ', motivo: 'global sin ARQ_SI=1' },
      'Instalar o quitar en ~/.claude aplica en todos tus proyectos y le gana a una skill del proyecto con el mismo nombre.\nNecesita tu «sí» explícito: corre de nuevo con ARQ_SI=1.');
  }

  // Quitar
  if (op.quitar) {
    const n = op.quitar;
    const malo = nombreValido(n);
    if (malo) { console.error(`«${n}» no es un nombre válido (${malo}).`); process.exit(2); }
    const rutas = [path.join(destino, 'skills', n), path.join(destino, 'agents', `${n}.md`), path.join(destino, 'referencias', n)].filter((r) => fs.existsSync(r));
    if (!rutas.length) salir(op, 1, { veredicto: 'NO ESTÁ', nombre: n, donde }, `No hay nada llamado «${n}» instalado en ${donde}.`);
    if (!escribe) salir(op, 0, { veredicto: 'PLAN', quitar: rutas, donde }, `Plan (no se borró nada): quitar de ${donde}\n${rutas.map((r) => `  - ${r}`).join('\n')}\nCada una va a ${path.relative(process.cwd(), respaldo) || respaldo} antes de quitarse. Para hacerlo: --si.`);
    const hechos = rutas.map((r) => ({ quitado: r, respaldo: respaldar(r, destino, respaldo) }));
    salir(op, 0, { veredicto: 'QUITADO', hechos }, `Quitado de ${donde}:\n${hechos.map((h) => `  - ${h.quitado} → respaldo en ${h.respaldo}`).join('\n')}`);
  }

  // Instalar
  if (!op.build) { console.error('Falta --build <carpeta>. Usa --help.'); process.exit(2); }
  if (!fs.existsSync(op.build) || !fs.statSync(op.build).isDirectory()) { console.error(`No encuentro la carpeta de la build: ${op.build}`); process.exit(2); }
  if (!op.corpus && !op.sinCorpus) { console.error('Falta --corpus <carpeta> para comprobar las citas antes de instalar (o --sin-corpus, y el reporte lo dirá).'); process.exit(2); }
  if (op.corpus && !fs.existsSync(op.corpus)) { console.error(`No encuentro la carpeta del corpus: ${op.corpus}`); process.exit(2); }

  const plan = planear({ build: op.build, destino, conectores: op.conectores, global: op.global });
  const citas = comprobar({ build: op.build, corpus: op.corpus ?? null, sinCorpus: !!op.sinCorpus });
  const reporte = {
    fuentes: citas.fuentes,
    canales: citas.canales,
    horas: citas.horas,
    etiquetas: citas.etiquetas,
    citas_total: citas.citas.total,
    citas_encontradas_pct: citas.citas.porcentaje,
    citas_comprobadas: citas.citas_comprobadas,
    avisos_citas: citas.avisos.length,
  };
  const datos = {
    donde,
    piezas: plan.piezas.map(({ tipo, nombre, destino: d, existe, quitados, agregados }) => ({ tipo, nombre, destino: d, ya_existia: existe, campos_quitados: quitados, campos_agregados: agregados })),
    problemas: plan.problemas,
    comprobar_citas: citas.veredicto,
    fallas_citas: citas.fallas,
    reporte,
  };
  const lineasPlan = datos.piezas.map((x) => `  - ${x.tipo} «${x.nombre}» → ${x.destino}${x.ya_existia ? ' (ya existe: la anterior va a .respaldo/)' : ''}` +
    (x.campos_quitados.length ? `\n      campos quitados de la cabecera: ${x.campos_quitados.join(', ')}` : '') +
    (x.campos_agregados.length ? `\n      agregado: ${x.campos_agregados.join(', ')} (solo lectura por defecto)` : ''));
  if (plan.problemas.length || citas.veredicto !== 'PASA') {
    const t = ['NO SE INSTALA', ''];
    for (const p of plan.problemas) t.push(`  - ${p}`);
    if (citas.veredicto !== 'PASA') {
      t.push('  - comprobar-citas: NO PASA');
      for (const f of citas.fallas.slice(0, 20)) t.push(`      ${f.archivo}:${f.linea}  ${f.mensaje}`);
      if (citas.fallas.length > 20) t.push(`      … y ${citas.fallas.length - 20} más (corre comprobar-citas.mjs para verlas todas).`);
    }
    salir(op, 1, { veredicto: 'NO SE INSTALA', ...datos }, t.join('\n'));
  }
  const resumen = `Fuentes: ${reporte.fuentes} de ${reporte.canales} canal(es), ${reporte.horas} h · etiquetas: ${reporte.etiquetas} · citas: ${reporte.citas_total}` +
    (reporte.citas_comprobadas ? ` (${reporte.citas_encontradas_pct ?? 0} % encontradas cerca de su momento)` : ' (NO comprobadas: instalaste sin corpus)');
  if (!escribe) {
    salir(op, 0, { veredicto: 'PLAN', ...datos }, [`Plan (no se escribió nada): instalar en ${donde}`, ...lineasPlan, resumen, '', `Para hacerlo: --si${op.global ? ' con ARQ_SI=1' : ''}.`].join('\n'));
  }
  const hechos = escribir(plan, { destino, respaldo });
  salir(op, 0, { veredicto: 'INSTALADO', ...datos, hechos },
    [`Instalado en ${donde}:`, ...hechos.map((h) => `  - ${h.tipo} «${h.nombre}» → ${h.destino}${h.respaldo ? `\n      la anterior quedó en ${h.respaldo}` : ''}`), resumen].join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
