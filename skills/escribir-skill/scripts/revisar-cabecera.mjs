#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-cabecera.mjs: revisa la forma de una skill o un agente generado antes de comprobar citas o instalar.
// Skill: solo campos portables, nombre válido, descripción y cuerpo dentro de sus topes, nada que se ejecute al cargar,
// sin rutas personales ni llaves, y cada archivo de la carpeta enlazado desde SKILL.md. Agente (--agente): name,
// description y tools presentes, sin permisos de más ni campos que cambien permisos. No usa la red. Solo librería
// estándar de Node >= 20.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------
// Campos que aceptan Claude Code y también claude.ai y la Skills API. Cualquier otro rompe la skill fuera de Claude
// Code. allowed-tools queda fuera a propósito: deja correr herramientas sin preguntar.
export const CAMPOS_SKILL = ['name', 'description', 'license', 'compatibility', 'metadata'];
// Campos permitidos en un agente generado. tools siempre (sin tools hereda todas); mcpServers solo si el puesto
// necesita un conector, declarado aquí y no en prosa.
export const CAMPOS_AGENTE = ['name', 'description', 'tools', 'model', 'mcpServers', 'skills'];
// Campos que nunca van en un agente generado: cambian permisos o corren código por su cuenta.
export const CAMPOS_PROHIBIDOS_AGENTE = ['permissionMode', 'hooks'];
// Herramientas que un agente que solo «revisa» no debería tener si la persona no las pidió.
export const ESCRITURA = ['Write', 'Edit', 'Bash', 'NotebookEdit'];
// Largo del nombre: el que admite Claude Code para skills y agentes.
export const NOMBRE_MAX = 64;
// Desde aquí se avisa que la descripción es larga: una auditoría pública marca más de 500 caracteres como exceso.
export const AVISO_DESCRIPCION = 500;
// Desde aquí falla: es el contrato de la serie, por debajo del corte de 1,536 caracteres de Claude Code.
export const TOPE_DESCRIPCION = 1024;
// Líneas del cuerpo de SKILL.md: aviso para empezar a mover detalle a archivos enlazados, y tope recomendado por la
// documentación de Claude Code.
export const AVISO_LINEAS = 300;
export const TOPE_LINEAS = 500;

const AYUDA = `revisar-cabecera.mjs: revisa la forma de una skill o un agente generado

Uso:
  node revisar-cabecera.mjs <carpeta de la skill> [más…] [--json]
  node revisar-cabecera.mjs --agente <agente.md> [más…] [--modo revisa|produce|decide] [--pidio-escritura] [--json]
  node revisar-cabecera.mjs --build <carpeta build/.claude> [--json]   (revisa todas sus skills y agentes)

Skill (falla):
  · campos fuera de ${CAMPOS_SKILL.join(', ')} (allowed-tools incluido);
  · name que no es kebab-case, pasa de ${NOMBRE_MAX}, lleva «claude» o no es igual a la carpeta;
  · description vacía o de más de ${TOPE_DESCRIPCION} caracteres (aviso desde ${AVISO_DESCRIPCION});
  · cuerpo de ${TOPE_LINEAS} líneas o más (aviso desde ${AVISO_LINEAS});
  · líneas que corren comandos al cargar, rutas /Users/ o /home/, llaves de Google (AIza…);
  · archivos de la carpeta que SKILL.md no enlaza.
Agente (falla):
  · falta name, description o tools; campos ${CAMPOS_PROHIBIDOS_AGENTE.join(' o ')}; la palabra bypassPermissions;
  · name o description con saltos de línea o «---»;
  · con --modo revisa, tools con ${ESCRITURA.join(', ')} sin --pidio-escritura.

Salida: 0 = pasa · 1 = no pasa · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Frontmatter: lector chico de YAML (claves de primer nivel, escalares, bloques > y |, mapas y listas simples)
// ---------------------------------------------------------------------------------------------------------------
export function separarFrontmatter(texto) {
  const t = String(texto ?? '').replace(/^﻿/, '');
  const lineas = t.split(/\r?\n/);
  if (lineas[0]?.trim() !== '---') return { ok: false, motivo: 'no empieza con «---»' };
  const fin = lineas.indexOf('---', 1);
  const finAlt = lineas.findIndex((l, i) => i > 0 && l.trim() === '---');
  const cierre = fin > 0 ? fin : finAlt;
  if (cierre < 0) return { ok: false, motivo: 'el frontmatter no cierra con «---»' };
  return { ok: true, crudo: lineas.slice(1, cierre), cuerpo: lineas.slice(cierre + 1) };
}

const quitarComillas = (v) => {
  const s = v.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
  return s;
};

export function leerYaml(lineas) {
  const datos = {};
  const crudos = {};
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (!l.trim() || l.trim().startsWith('#')) continue;
    const m = l.match(/^([A-Za-z_][\w-]*):(?:\s+(.*)|\s*)$/);
    if (!m) continue; // líneas con sangría las consume la clave anterior
    const clave = m[1];
    const valor = m[2] ?? '';
    const hijas = [];
    let j = i + 1;
    while (j < lineas.length && (lineas[j].trim() === '' || /^\s+/.test(lineas[j]))) hijas.push(lineas[j++]);
    i = j - 1;
    crudos[clave] = [valor, ...hijas].join('\n');
    if (/^[>|][-+]?$/.test(valor.trim())) {
      const plegar = valor.trim().startsWith('>');
      const partes = hijas.map((h) => h.trim());
      datos[clave] = (plegar ? partes.filter(Boolean).join(' ') : partes.join('\n')).trim();
    } else if (valor.trim() === '' && hijas.some((h) => h.trim())) {
      const items = hijas.filter((h) => h.trim());
      if (items.every((h) => /^\s+-\s+/.test(h))) datos[clave] = items.map((h) => quitarComillas(h.replace(/^\s+-\s+/, '')));
      else {
        const mapa = {};
        for (const h of items) {
          const mm = h.match(/^\s+([\w-]+):\s*(.*)$/);
          if (mm) mapa[mm[1]] = quitarComillas(mm[2]);
        }
        datos[clave] = mapa;
      }
    } else datos[clave] = quitarComillas(valor);
  }
  return { datos, crudos };
}

// ---------------------------------------------------------------------------------------------------------------
// Revisiones comunes
// ---------------------------------------------------------------------------------------------------------------
const RE_COMANDO_AL_CARGAR = /!`[^`]*`/;
const RE_RUTA_PERSONAL = /(?:\/Users\/[^\s/]+|\/home\/[^\s/]+|[A-Za-z]:\\Users\\[^\s\\]+)/;
const RE_LLAVE_GOOGLE = /AIza[0-9A-Za-z_-]{35}/;

function revisarTextoPeligroso(texto, rel, err) {
  texto.split(/\r?\n/).forEach((l, k) => {
    if (RE_COMANDO_AL_CARGAR.test(l)) err(`${rel}:${k + 1}`, 'línea con !`…`: se ejecuta antes de que Claude lea el archivo');
    if (RE_RUTA_PERSONAL.test(l)) err(`${rel}:${k + 1}`, 'ruta de una carpeta personal: no sirve en otra computadora y delata tu usuario');
    if (RE_LLAVE_GOOGLE.test(l)) err(`${rel}:${k + 1}`, 'cadena con forma de llave de Google: bórrala y cámbiala en la consola');
  });
}

function revisarNombre(nombre, rel, err) {
  if (typeof nombre !== 'string' || !nombre) { err(rel, 'falta «name»'); return; }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nombre)) err(rel, `«name» (${nombre}) debe ser kebab-case en minúsculas`);
  if (nombre.length > NOMBRE_MAX) err(rel, `«name» pasa de ${NOMBRE_MAX} caracteres`);
  if (/claude/i.test(nombre)) err(rel, '«name» no puede llevar «claude»');
}

function revisarInyeccion(clave, crudo, rel, err) {
  const v = String(crudo ?? '');
  if (v.includes('---')) err(rel, `«${clave}» lleva «---»: podría abrir otro frontmatter`);
}

// ---------------------------------------------------------------------------------------------------------------
// Skill
// ---------------------------------------------------------------------------------------------------------------
function listarArchivos(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const r = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listarArchivos(r));
    else out.push(r);
  }
  return out;
}

export function revisarSkill(dir) {
  const errores = [];
  const avisos = [];
  const err = (d, m) => errores.push(`${d}: ${m}`);
  const avi = (d, m) => avisos.push(`${d}: ${m}`);
  const carpeta = path.basename(path.resolve(dir));
  const rel = `${carpeta}/SKILL.md`;
  const ruta = path.join(dir, 'SKILL.md');
  if (!fs.existsSync(ruta)) return { tipo: 'skill', ruta: dir, pasa: false, errores: [`${carpeta}: no tiene SKILL.md (el archivo debe llamarse así)`], avisos };
  const texto = fs.readFileSync(ruta, 'utf8');
  const fm = separarFrontmatter(texto);
  if (!fm.ok) return { tipo: 'skill', ruta: dir, pasa: false, errores: [`${rel}: ${fm.motivo}`], avisos };
  const { datos, crudos } = leerYaml(fm.crudo);

  for (const k of Object.keys(datos)) {
    if (k === 'allowed-tools') err(rel, '«allowed-tools» no va en la build: deja correr herramientas sin preguntar');
    else if (!CAMPOS_SKILL.includes(k)) err(rel, `campo «${k}» fuera de los portables (${CAMPOS_SKILL.join(', ')})`);
  }
  revisarNombre(datos.name, rel, err);
  if (typeof datos.name === 'string' && datos.name && datos.name !== carpeta) err(rel, `«name» (${datos.name}) debe ser igual a la carpeta (${carpeta})`);
  revisarInyeccion('name', crudos.name, rel, err);
  const desc = typeof datos.description === 'string' ? datos.description : '';
  if (!desc) err(rel, 'falta «description»');
  else {
    if (desc.length > TOPE_DESCRIPCION) err(rel, `«description» tiene ${desc.length} caracteres (máximo ${TOPE_DESCRIPCION})`);
    else if (desc.length > AVISO_DESCRIPCION) avi(rel, `«description» tiene ${desc.length} caracteres: desde ${AVISO_DESCRIPCION} ya se considera larga; deja el caso de uso primero`);
    revisarInyeccion('description', crudos.description, rel, err);
  }

  const cuerpo = [...fm.cuerpo];
  while (cuerpo.length && !cuerpo[cuerpo.length - 1].trim()) cuerpo.pop();
  if (cuerpo.length >= TOPE_LINEAS) err(rel, `el cuerpo tiene ${cuerpo.length} líneas (debe quedar por debajo de ${TOPE_LINEAS})`);
  else if (cuerpo.length >= AVISO_LINEAS) avi(rel, `el cuerpo tiene ${cuerpo.length} líneas: mueve detalle a archivos enlazados`);
  if (!/Listo cuando/i.test(cuerpo.join('\n'))) avi(rel, 'ningún paso cierra con «Listo cuando…»');

  // Todos los archivos de la carpeta: nada peligroso y cada uno enlazado desde SKILL.md.
  for (const a of listarArchivos(dir)) {
    const r = path.relative(dir, a).split(path.sep).join('/');
    let t = '';
    try { t = fs.readFileSync(a, 'utf8'); } catch { continue; }
    revisarTextoPeligroso(t, `${carpeta}/${r}`, err);
    if (r === 'SKILL.md') continue;
    if (!texto.includes(r)) err(`${carpeta}/${r}`, 'SKILL.md no enlaza este archivo: enlázalo o bórralo');
  }
  return { tipo: 'skill', ruta: dir, nombre: datos.name ?? null, descripcion: desc.length, lineas: cuerpo.length, pasa: errores.length === 0, errores, avisos };
}

// ---------------------------------------------------------------------------------------------------------------
// Agente
// ---------------------------------------------------------------------------------------------------------------
export function listaTools(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  return String(v ?? '').split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
}

export function revisarAgente(ruta, { modo = null, pidioEscritura = false } = {}) {
  const errores = [];
  const avisos = [];
  const err = (d, m) => errores.push(`${d}: ${m}`);
  const avi = (d, m) => avisos.push(`${d}: ${m}`);
  const rel = path.basename(ruta);
  const texto = fs.readFileSync(ruta, 'utf8');
  const fm = separarFrontmatter(texto);
  if (!fm.ok) return { tipo: 'agente', ruta, pasa: false, errores: [`${rel}: ${fm.motivo}`], avisos };
  const { datos, crudos } = leerYaml(fm.crudo);

  revisarNombre(datos.name, rel, err);
  revisarInyeccion('name', crudos.name, rel, err);
  if (typeof datos.description !== 'string' || !datos.description) err(rel, 'falta «description»');
  else {
    revisarInyeccion('description', crudos.description, rel, err);
    if (/\n/.test(datos.description)) err(rel, '«description» con saltos de línea: escríbela en una sola línea o con «>-»');
  }
  if (String(crudos.name ?? '').split('\n').slice(1).some((x) => x.trim())) err(rel, '«name» con saltos de línea');
  if (!('tools' in datos) || !listaTools(datos.tools).length) err(rel, 'falta «tools»: sin esa línea el agente hereda todas las herramientas');
  for (const k of CAMPOS_PROHIBIDOS_AGENTE) if (k in datos) err(rel, `«${k}» no va en un agente generado: cambia permisos o corre código por su cuenta`);
  for (const k of Object.keys(datos)) if (!CAMPOS_AGENTE.includes(k) && !CAMPOS_PROHIBIDOS_AGENTE.includes(k)) avi(rel, `campo «${k}» fuera de los esperados (${CAMPOS_AGENTE.join(', ')})`);
  if (/bypassPermissions/i.test(texto)) err(rel, '«bypassPermissions» no aparece en un agente generado');
  if (modo && !['revisa', 'produce', 'decide'].includes(modo)) err(rel, '--modo debe ser revisa, produce o decide');
  if (modo === 'revisa' && !pidioEscritura) {
    const de_mas = listaTools(datos.tools).filter((t) => ESCRITURA.some((w) => t === w || t.startsWith(`${w}(`)));
    if (de_mas.length) err(rel, `un agente que revisa no lleva ${de_mas.join(', ')} si la persona no lo pidió (usa Read, Grep, Glob)`);
  }
  revisarTextoPeligroso(texto, rel, err);
  return { tipo: 'agente', ruta, nombre: datos.name ?? null, tools: listaTools(datos.tools), pasa: errores.length === 0, errores, avisos };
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
  const o = { rutas: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (a === '--agente') o.agente = true;
    else if (a === '--pidio-escritura') o.pidioEscritura = true;
    else if (a === '--modo' || a === '--build') {
      if (i + 1 >= argv.length) salirUso(`a ${a} le falta su valor`);
      o[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) salirUso(`no conozco la opción «${a}»`);
    else o.rutas.push(a);
  }
  if (o.ayuda) { process.stdout.write(AYUDA + '\n'); return 0; }
  if (o.modo && !['revisa', 'produce', 'decide'].includes(o.modo)) salirUso('--modo debe ser revisa, produce o decide');

  const resultados = [];
  if (o.build) {
    if (!fs.existsSync(o.build)) salirUso(`no encuentro ${o.build}`);
    const dSkills = path.join(o.build, 'skills');
    const dAgentes = path.join(o.build, 'agents');
    if (fs.existsSync(dSkills)) for (const n of fs.readdirSync(dSkills).sort()) {
      const r = path.join(dSkills, n);
      if (fs.statSync(r).isDirectory()) resultados.push(revisarSkill(r));
    }
    if (fs.existsSync(dAgentes)) for (const n of fs.readdirSync(dAgentes).filter((x) => x.endsWith('.md')).sort()) {
      resultados.push(revisarAgente(path.join(dAgentes, n), { modo: o.modo ?? null, pidioEscritura: o.pidioEscritura }));
    }
    if (!resultados.length) salirUso(`no hay skills/ ni agents/ dentro de ${o.build}`);
  }
  for (const r of o.rutas) {
    if (!fs.existsSync(r)) salirUso(`no encuentro ${r}`);
    if (o.agente) {
      if (fs.statSync(r).isDirectory()) salirUso(`${r} es una carpeta; con --agente pásame el archivo .md`);
      resultados.push(revisarAgente(r, { modo: o.modo ?? null, pidioEscritura: o.pidioEscritura }));
    } else {
      if (!fs.statSync(r).isDirectory()) salirUso(`${r} no es una carpeta de skill (para un agente usa --agente)`);
      resultados.push(revisarSkill(r));
    }
  }
  if (!resultados.length) salirUso('pásame una carpeta de skill, --agente <archivo.md> o --build <carpeta>');

  const pasa = resultados.every((r) => r.pasa);
  if (o.json) process.stdout.write(JSON.stringify({ pasa, resultados }, null, 2) + '\n');
  else {
    const l = [];
    for (const r of resultados) {
      l.push(`${r.pasa ? 'PASA' : 'NO PASA'} · ${r.tipo} · ${r.nombre ?? r.ruta}`);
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
