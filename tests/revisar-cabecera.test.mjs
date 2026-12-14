// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// escribir-skill/revisar-cabecera.mjs: la build de ejemplo de references/plantilla-skill.md pasa; fallan allowed-tools,
// campos raros, nombres malos, descripciones largas, comandos al cargar, rutas personales, llaves, archivos sin enlazar;
// en agentes: sin tools, permissionMode, bypassPermissions, inyección con «---» y escritura en modo revisa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { revisarSkill, revisarAgente, leerYaml, separarFrontmatter, TOPE_DESCRIPCION, AVISO_DESCRIPCION } from '../skills/escribir-skill/scripts/revisar-cabecera.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'escribir-skill', 'scripts', 'revisar-cabecera.mjs');
const PLANTILLA = fs.readFileSync(path.join(RAIZ, 'skills', 'escribir-skill', 'references', 'plantilla-skill.md'), 'utf8');
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

// Los cuatro bloques ```markdown de la plantilla, en orden: SKILL.md, reglas.md, fuentes.md, ejemplos.md.
const BLOQUES = [...PLANTILLA.matchAll(/```markdown\n([\s\S]*?)```/g)].map((m) => m[1]);
const LLAVE_FALSA = 'AI' + 'za' + 'x'.repeat(35);

function armarBuild({ skill = BLOQUES[0], extra = {} } = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'build-'));
  const dir = path.join(raiz, '.claude', 'skills', 'correo-en-frio');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), skill);
  fs.writeFileSync(path.join(dir, 'reglas.md'), BLOQUES[1]);
  fs.writeFileSync(path.join(dir, 'fuentes.md'), BLOQUES[2]);
  fs.writeFileSync(path.join(dir, 'ejemplos.md'), BLOQUES[3]);
  for (const [n, t] of Object.entries(extra)) fs.writeFileSync(path.join(dir, n), t);
  return { raiz, dir };
}
const conSkill = (de, a) => { assert.ok(BLOQUES[0].includes(de), de); return BLOQUES[0].replace(de, a); };

const AGENTE = `---
name: revisor-de-correos
description: Revisa correos en frío con las reglas citadas de la skill correo-en-frio y da un semáforo por regla.
tools: Read, Grep, Glob
model: sonnet
---

Revisas. No escribes archivos.
`;
function agente(texto) {
  const r = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'agente-')), 'revisor-de-correos.md');
  fs.writeFileSync(r, texto);
  return r;
}

test('la build de ejemplo de la plantilla pasa', () => {
  assert.equal(BLOQUES.length, 4);
  const r = revisarSkill(armarBuild().dir);
  assert.deepEqual(r.errores, []);
  assert.equal(r.pasa, true);
  assert.equal(r.nombre, 'correo-en-frio');
});

test('lector de frontmatter: bloques plegados y mapas', () => {
  const fm = separarFrontmatter(BLOQUES[0]);
  const { datos } = leerYaml(fm.crudo);
  assert.match(datos.description, /^Revisa y reescribe/);
  assert.ok(!datos.description.includes('\n'));
  assert.equal(datos.metadata.version, '1.0.0');
  assert.equal(separarFrontmatter('sin frontmatter').ok, false);
});

test('allowed-tools y campos fuera de la lista portable fallan', () => {
  const r = revisarSkill(armarBuild({ skill: conSkill('license: MIT', 'license: MIT\nallowed-tools: Bash\nwhen_to_use: siempre') }).dir);
  assert.equal(r.pasa, false);
  assert.match(r.errores.join(' '), /allowed-tools/);
  assert.match(r.errores.join(' '), /when_to_use/);
});

test('nombre: kebab-case, sin «claude», igual a la carpeta', () => {
  assert.match(revisarSkill(armarBuild({ skill: conSkill('name: correo-en-frio', 'name: Correo_Frio') }).dir).errores.join(' '), /kebab-case/);
  assert.match(revisarSkill(armarBuild({ skill: conSkill('name: correo-en-frio', 'name: claude-correo') }).dir).errores.join(' '), /claude/);
  assert.match(revisarSkill(armarBuild({ skill: conSkill('name: correo-en-frio', 'name: otro-nombre') }).dir).errores.join(' '), /igual a la carpeta/);
});

test(`descripción: aviso desde ${AVISO_DESCRIPCION}, falla desde ${TOPE_DESCRIPCION}`, () => {
  const media = 'x'.repeat(AVISO_DESCRIPCION + 10);
  const r1 = revisarSkill(armarBuild({ skill: conSkill('Revisa y reescribe correos', `${media} Revisa y reescribe correos`) }).dir);
  assert.equal(r1.pasa, true);
  assert.match(r1.avisos.join(' '), /larga/);
  const larga = 'x'.repeat(TOPE_DESCRIPCION + 1);
  assert.match(revisarSkill(armarBuild({ skill: conSkill('Revisa y reescribe correos', `${larga} Revisa`) }).dir).errores.join(' '), /máximo 1024/);
});

test('cuerpo de 500 líneas falla; sin «Listo cuando» avisa', () => {
  const largo = BLOQUES[0] + '\nrelleno\n'.repeat(500);
  assert.match(revisarSkill(armarBuild({ skill: largo }).dir).errores.join(' '), /líneas/);
  const sinListo = BLOQUES[0].replaceAll('Listo cuando', 'Termina cuando');
  assert.match(revisarSkill(armarBuild({ skill: sinListo }).dir).avisos.join(' '), /Listo cuando/);
});

test('comandos al cargar, rutas personales y llaves fallan en cualquier archivo', () => {
  const r = revisarSkill(armarBuild({ extra: {} , skill: BLOQUES[0] + '\n!' + '`date`\n' }).dir);
  assert.match(r.errores.join(' '), /se ejecuta antes/);
  const b = armarBuild();
  fs.appendFileSync(path.join(b.dir, 'reglas.md'), '\nVer /Users/fulano/notas.md\n');
  fs.appendFileSync(path.join(b.dir, 'fuentes.md'), `\nllave ${LLAVE_FALSA}\n`);
  const r2 = revisarSkill(b.dir);
  assert.match(r2.errores.join(' '), /carpeta personal/);
  assert.match(r2.errores.join(' '), /llave de Google/);
});

test('un archivo que SKILL.md no enlaza falla', () => {
  const r = revisarSkill(armarBuild({ extra: { 'metodo.md': '# método' } }).dir);
  assert.match(r.errores.join(' '), /metodo\.md: SKILL\.md no enlaza/);
});

test('agente: el ejemplo pasa en modo revisa', () => {
  const r = revisarAgente(agente(AGENTE), { modo: 'revisa' });
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.tools, ['Read', 'Grep', 'Glob']);
});

test('agente: sin tools, permissionMode, hooks o bypassPermissions falla', () => {
  assert.match(revisarAgente(agente(AGENTE.replace('tools: Read, Grep, Glob\n', ''))).errores.join(' '), /falta «tools»/);
  assert.match(revisarAgente(agente(AGENTE.replace('model: sonnet', 'model: sonnet\npermissionMode: acceptEdits'))).errores.join(' '), /permissionMode/);
  assert.match(revisarAgente(agente(AGENTE.replace('model: sonnet', 'model: sonnet\nhooks:\n  PreToolUse: x'))).errores.join(' '), /hooks/);
  assert.match(revisarAgente(agente(AGENTE + '\nUsa bypassPermissions.\n')).errores.join(' '), /bypassPermissions/);
});

test('agente: inyección con «---» en el nombre o la descripción falla', () => {
  assert.match(revisarAgente(agente(AGENTE.replace('description: Revisa', 'description: --- Revisa'))).errores.join(' '), /«---»/);
});

test('agente que revisa con Write o Bash falla, salvo que la persona lo pidiera', () => {
  const conEscritura = agente(AGENTE.replace('tools: Read, Grep, Glob', 'tools: Read, Write, Bash'));
  assert.match(revisarAgente(conEscritura, { modo: 'revisa' }).errores.join(' '), /Write, Bash/);
  assert.equal(revisarAgente(conEscritura, { modo: 'revisa', pidioEscritura: true }).pasa, true);
  assert.equal(revisarAgente(conEscritura, { modo: 'produce' }).pasa, true);
});

test('CLI: --build revisa skills y agentes; códigos de salida', () => {
  const { raiz } = armarBuild();
  fs.mkdirSync(path.join(raiz, '.claude', 'agents'));
  fs.writeFileSync(path.join(raiz, '.claude', 'agents', 'revisor-de-correos.md'), AGENTE);
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--modo', 'jefe', '--build', path.join(raiz, '.claude')]).status, 2);
  assert.equal(correr([path.join(raiz, 'no-existe')]).status, 2);
  const ok = correr(['--build', path.join(raiz, '.claude'), '--modo', 'revisa', '--json']);
  assert.equal(ok.status, 0, ok.stdout);
  assert.equal(JSON.parse(ok.stdout).resultados.length, 2);
  const mal = agente(AGENTE.replace('tools: Read, Grep, Glob\n', ''));
  assert.equal(correr(['--agente', mal]).status, 1);
  assert.equal(correr([mal]).status, 2, 'un archivo sin --agente es error de uso');
});
