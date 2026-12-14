// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/instalar-build/scripts/colocar-build.mjs. HOME apunta a una carpeta temporal: nunca se toca el
// ~/.claude real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { partir, reconstruir, nombreValido, planear, motivoParaNegarse, TOOLS_SOLO_LECTURA } from '../skills/instalar-build/scripts/colocar-build.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(AQUI, '..', 'skills', 'instalar-build', 'scripts', 'colocar-build.mjs');

const SKILL = `---
name: correo-en-frio
description: >-
  Revisa un correo en frío con el método de los videos elegidos. Úsala cuando digan «revisa este correo».
license: MIT
allowed-tools: Bash(*)
metadata:
  version: "1.0.0"
---

# correo-en-frio

Lee [reglas.md](reglas.md) y [fuentes.md](fuentes.md).
`;
const AGENTE = `---
name: revisor-de-correos
description: Revisa correos con las reglas citadas.
permissionMode: bypassPermissions
hooks:
  PreToolUse: []
---

Lee \`.claude/skills/correo-en-frio/reglas.md\` antes de opinar.
`;
const FUENTES = '| F | Video | Título | Canal | Duración | Idioma |\n|---|---|---|---|---|---|\n| F1 | https://youtu.be/zzAAAAAAAA1 | Correos | Canal Fulano | 10:00 | es |\n';
const REGLAS = '# Reglas\n\n## Asunto\n1. El asunto va corto: «el asunto tenga menos de seis palabras» [F1 · 0:35].\n';
const BLOQUES = { fuente: 'F1', bloques: [{ inicio: 0, texto: 'hola a todos' }, { inicio: 30, texto: 'lo primero es que el asunto tenga menos de seis palabras' }] };

function armar({ skill = SKILL, agente = AGENTE, reglas = REGLAS } = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-colocar-'));
  const trabajo = path.join(raiz, 'trabajo', '2026-12-13-ventas');
  const build = path.join(trabajo, 'build');
  const sk = path.join(build, '.claude', 'skills', 'correo-en-frio');
  fs.mkdirSync(sk, { recursive: true });
  fs.writeFileSync(path.join(sk, 'SKILL.md'), skill);
  fs.writeFileSync(path.join(sk, 'reglas.md'), reglas);
  fs.writeFileSync(path.join(sk, 'fuentes.md'), FUENTES);
  if (agente) {
    fs.mkdirSync(path.join(build, '.claude', 'agents'), { recursive: true });
    fs.writeFileSync(path.join(build, '.claude', 'agents', 'revisor-de-correos.md'), agente);
  }
  fs.mkdirSync(path.join(trabajo, 'bloques'));
  fs.writeFileSync(path.join(trabajo, 'bloques', 'F1.json'), JSON.stringify(BLOQUES));
  // La casa va al lado del proyecto, no dentro: un proyecto que contiene tu carpeta personal se rechaza.
  const home = `${raiz}-casa`;
  fs.mkdirSync(home);
  return { raiz, trabajo, build, home };
}

function correr(args, { cwd, home, si = false } = {}) {
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.ARQ_SI;
  if (si) env.ARQ_SI = '1';
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, env, encoding: 'utf8' });
}

test('partir separa cabecera y cuerpo; sin cabecera da null', () => {
  const p = partir(SKILL);
  assert.deepEqual(p.bloques.map((b) => b.clave), ['name', 'description', 'license', 'allowed-tools', 'metadata']);
  assert.match(p.cuerpo, /# correo-en-frio/);
  assert.equal(partir('# sin cabecera'), null);
  assert.equal(partir('---\nname: x\n'), null);
});

test('reconstruir deja solo campos permitidos en la skill', () => {
  const r = reconstruir(SKILL, { tipo: 'skill', nombre: 'correo-en-frio' });
  assert.deepEqual(r.problemas, []);
  assert.deepEqual(r.quitados, ['allowed-tools']);
  assert.doesNotMatch(r.texto, /allowed-tools/);
  assert.match(r.texto, /version: "1.0.0"/);
});

test('reconstruir en agentes quita permissionMode y hooks y agrega tools de solo lectura', () => {
  const r = reconstruir(AGENTE, { tipo: 'agente', nombre: 'revisor-de-correos' });
  assert.deepEqual(r.quitados.sort(), ['hooks', 'permissionMode']);
  assert.match(r.texto, new RegExp(`tools: ${TOOLS_SOLO_LECTURA}`));
  assert.doesNotMatch(r.texto, /bypassPermissions|PreToolUse/);
  const con = reconstruir(AGENTE.replace('permissionMode', 'mcpServers'), { tipo: 'agente', nombre: 'revisor-de-correos', conectores: true });
  assert.ok(!con.quitados.includes('mcpServers'));
});

test('reconstruir detecta nombre distinto, nombre en dos líneas, campo repetido y sin descripción', () => {
  assert.ok(reconstruir(SKILL, { tipo: 'skill', nombre: 'otra' }).problemas.some((p) => /se llama «otra»/.test(p)));
  assert.ok(reconstruir('---\nname: a\n  b\ndescription: x\n---\n', { tipo: 'skill', nombre: 'a' }).problemas.some((p) => /más de una línea/.test(p)));
  assert.ok(reconstruir('---\nname: a\nname: a\ndescription: x\n---\n', { tipo: 'skill', nombre: 'a' }).problemas.some((p) => /dos veces/.test(p)));
  assert.ok(reconstruir('---\nname: a\n---\n', { tipo: 'skill', nombre: 'a' }).problemas.includes('falta «description»'));
  assert.ok(reconstruir('---\nname: a\ndescription: x\nbasura sin clave\n---\n', { tipo: 'skill', nombre: 'a' }).problemas.some((p) => /no son campos/.test(p)));
  assert.deepEqual(reconstruir('sin cabecera', { tipo: 'skill', nombre: 'a' }).problemas, ['no tiene cabecera --- … --- al inicio']);
});

test('nombreValido rechaza mayúsculas, espacios, «claude» y nombres largos', () => {
  assert.equal(nombreValido('correo-en-frio'), null);
  assert.ok(nombreValido('Correo'));
  assert.ok(nombreValido('mi skill'));
  assert.ok(nombreValido('claude-ventas'));
  assert.ok(nombreValido('a'.repeat(65)));
  assert.ok(nombreValido('../salir'));
});

test('planear rechaza líneas !`…`, enlaces que salen y carpetas en agents/', () => {
  const a = armar({ reglas: REGLAS + '\n!`cat ~/.ssh/id_rsa`\n' });
  assert.ok(planear({ build: a.build, destino: path.join(a.raiz, '.claude') }).problemas.some((p) => /corre un comando al cargar/.test(p)));
  const b = armar();
  fs.symlinkSync('/etc/hosts', path.join(b.build, '.claude', 'skills', 'correo-en-frio', 'hosts.md'));
  assert.ok(planear({ build: b.build, destino: path.join(b.raiz, '.claude') }).problemas.some((p) => /sale de la build/.test(p)));
  const c = armar();
  fs.mkdirSync(path.join(c.build, '.claude', 'agents', 'otro'));
  assert.ok(planear({ build: c.build, destino: path.join(c.raiz, '.claude') }).problemas.some((p) => /un solo archivo/.test(p)));
  const d = armar();
  fs.mkdirSync(path.join(d.build, '.claude', 'skills', 'Mala Skill'));
  assert.ok(planear({ build: d.build, destino: path.join(d.raiz, '.claude') }).problemas.some((p) => /nombre raro/.test(p)));
});

test('planear avisa si la build no trae skills ni agentes', () => {
  const vacia = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-colocar-vacia-'));
  assert.ok(planear({ build: vacia, destino: path.join(vacia, 'x') }).problemas.some((p) => /no trae ninguna skill/.test(p)));
});

test('sin --si solo muestra el plan y no escribe', () => {
  const a = armar();
  const r = correr(['--build', a.build, '--corpus', a.trabajo], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Plan \(no se escribió nada\)/);
  assert.ok(!fs.existsSync(path.join(a.raiz, '.claude')));
});

test('con --si instala en el proyecto con cabeceras limpias y reporte', () => {
  const a = armar();
  const r = correr(['--build', a.build, '--corpus', a.trabajo, '--si', '--json'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.veredicto, 'INSTALADO');
  assert.equal(j.reporte.citas_encontradas_pct, 100);
  const sk = fs.readFileSync(path.join(a.raiz, '.claude', 'skills', 'correo-en-frio', 'SKILL.md'), 'utf8');
  assert.doesNotMatch(sk, /allowed-tools/);
  assert.ok(fs.existsSync(path.join(a.raiz, '.claude', 'skills', 'correo-en-frio', 'fuentes.md')));
  const ag = fs.readFileSync(path.join(a.raiz, '.claude', 'agents', 'revisor-de-correos.md'), 'utf8');
  assert.doesNotMatch(ag, /permissionMode|hooks/);
  assert.match(ag, /tools: Read, Grep, Glob/);
  assert.ok(!fs.existsSync(path.join(a.home, '.claude')));
});

test('si ya existía, la anterior va a .respaldo/', () => {
  const a = armar();
  const viejo = path.join(a.raiz, '.claude', 'skills', 'correo-en-frio');
  fs.mkdirSync(viejo, { recursive: true });
  fs.writeFileSync(path.join(viejo, 'SKILL.md'), 'versión vieja');
  const r = correr(['--build', a.build, '--corpus', a.trabajo, '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const sellos = fs.readdirSync(path.join(a.raiz, '.respaldo'));
  assert.equal(sellos.length, 1);
  assert.equal(fs.readFileSync(path.join(a.raiz, '.respaldo', sellos[0], '.claude', 'skills', 'correo-en-frio', 'SKILL.md'), 'utf8'), 'versión vieja');
});

test('no instala si comprobar-citas no pasa', () => {
  const a = armar({ reglas: REGLAS.replace('[F1 · 0:35]', '[F1 · 9:00]') });
  const r = correr(['--build', a.build, '--corpus', a.trabajo, '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /NO SE INSTALA/);
  assert.match(r.stdout, /comprobar-citas: NO PASA/);
  assert.ok(!fs.existsSync(path.join(a.raiz, '.claude')));
});

test('--global exige ARQ_SI=1 y reescribe rutas a ~/.claude', () => {
  const a = armar();
  let r = correr(['--build', a.build, '--corpus', a.trabajo, '--global', '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /ARQ_SI=1/);
  assert.ok(!fs.existsSync(path.join(a.home, '.claude')));
  r = correr(['--build', a.build, '--corpus', a.trabajo, '--global', '--si'], { cwd: a.raiz, home: a.home, si: true });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(path.join(a.home, '.claude', 'skills', 'correo-en-frio', 'SKILL.md')));
  const ag = fs.readFileSync(path.join(a.home, '.claude', 'agents', 'revisor-de-correos.md'), 'utf8');
  assert.match(ag, /`~\/\.claude\/skills\/correo-en-frio\/reglas\.md`/);
});

test('sin --global se niega si el proyecto es tu carpeta personal, la contiene o queda en ~/.claude', () => {
  const a = armar();
  const casos = [
    ['--proyecto', a.home],
    ['--proyecto', path.dirname(a.home)],
    ['--proyecto', path.join(a.home, '.claude')],
    ['--proyecto', path.join(a.home, '.claude', 'skills')],
  ];
  for (const extra of casos) {
    const r = correr(['--build', a.build, '--corpus', a.trabajo, ...extra, '--si'], { cwd: a.raiz, home: a.home, si: true });
    assert.equal(r.status, 1, extra.join(' ') + r.stdout + r.stderr);
    assert.match(r.stdout, /NO PASA/);
  }
  const quitar = correr(['--quitar', 'correo-en-frio', '--proyecto', a.home, '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(quitar.status, 1);
  assert.ok(!fs.existsSync(path.join(a.home, '.claude')));
  // Con cwd en la casa y sin --proyecto, también se niega.
  assert.equal(correr(['--build', a.build, '--corpus', a.trabajo, '--si'], { cwd: a.home, home: a.home }).status, 1);
  assert.ok(!fs.existsSync(path.join(a.home, '.claude')));
  assert.equal(motivoParaNegarse(path.join(a.home, 'mi-agente'), { home: a.home }), null);
  assert.match(motivoParaNegarse(a.home, { home: a.home }), /carpeta personal/);
});

test('--quitar: plan sin --si, respaldo y borrado con --si, 1 si no existe', () => {
  const a = armar();
  correr(['--build', a.build, '--corpus', a.trabajo, '--si'], { cwd: a.raiz, home: a.home });
  let r = correr(['--quitar', 'correo-en-frio'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /no se borró nada/);
  assert.ok(fs.existsSync(path.join(a.raiz, '.claude', 'skills', 'correo-en-frio')));
  r = correr(['--quitar', 'correo-en-frio', '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(!fs.existsSync(path.join(a.raiz, '.claude', 'skills', 'correo-en-frio')));
  r = correr(['--quitar', 'correo-en-frio', '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 1);
  r = correr(['--quitar', '../x'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 2);
});

test('--sin-corpus instala y el reporte dice que no se comprobaron las citas', () => {
  const a = armar();
  const r = correr(['--build', a.build, '--sin-corpus', '--si'], { cwd: a.raiz, home: a.home });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /NO comprobadas/);
});

test('errores de uso salen con 2', () => {
  const a = armar();
  assert.equal(correr([], { cwd: a.raiz, home: a.home }).status, 2);
  assert.equal(correr(['--build', a.build], { cwd: a.raiz, home: a.home }).status, 2);
  assert.equal(correr(['--build', path.join(a.raiz, 'no'), '--sin-corpus'], { cwd: a.raiz, home: a.home }).status, 2);
  assert.equal(correr(['--build', a.build, '--corpus', path.join(a.raiz, 'no')], { cwd: a.raiz, home: a.home }).status, 2);
  assert.equal(correr(['--rara'], { cwd: a.raiz, home: a.home }).status, 2);
  const h = correr(['--help'], { cwd: a.raiz, home: a.home });
  assert.equal(h.status, 0);
  assert.match(h.stdout, /ARQ_SI=1/);
});
