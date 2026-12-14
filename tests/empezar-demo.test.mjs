// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// La demo de empezar (paso 6) funciona sin red ni gasto: la transcripción ficticia de references/demo-transcripcion.md
// pasa por parsear-transcripcion.mjs, y una build piloto de 3 reglas etiquetadas escrita con ella pasa
// comprobar-citas.mjs y revisar-cabecera.mjs. Si la demo que promete la skill no pasara sus propios scripts, la
// primera impresión de la persona sería un NO PASA.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS = path.join(RAIZ, "skills");
const PARSEAR = path.join(SKILLS, "pegar-transcripcion", "scripts", "parsear-transcripcion.mjs");
const COMPROBAR = path.join(SKILLS, "comprobar-citas", "scripts", "comprobar-citas.mjs");
const CABECERA = path.join(SKILLS, "escribir-skill", "scripts", "revisar-cabecera.mjs");
const DEMO = path.join(SKILLS, "empezar", "references", "demo-transcripcion.md");

const correr = (script, args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

const SKILL = `---
name: revisor-de-correos
description: >-
  Revisa el borrador de un correo en frío y regresa tres cambios concretos, cada uno con la regla y el minuto del
  video de donde sale. Úsala cuando pegues un correo en frío antes de mandarlo o pidas «revisa este correo».
license: MIT
---

# Revisor de correos en frío (demo)

Lee el borrador, aplica las reglas de [reglas.md](reglas.md) en orden y regresa tres cambios, cada uno con su
etiqueta. Las fuentes están en [fuentes.md](fuentes.md).

1. Lee el correo completo. Listo cuando sabes a quién va y qué pide.
2. Compara contra cada regla. Listo cuando tienes los tres cambios con su etiqueta.
`;

const REGLAS = `# Reglas

Cada cita va en un solo renglón para que el comprobador la encuentre entera.

1. La primera línea habla del problema de quien lee, no de tu empresa.
   «la primera línea nombra un problema concreto de esa persona» [F1 · 0:19]
   Por qué: a quien lee le importa su semana, no tu logo. Nivel: dicho.
2. El primer correo pide una sola cosa fácil de contestar.
   «Pide una sola cosa y que sea fácil de contestar con un sí o con un no» [F1 · 0:50]
   Por qué: menos opciones, menos esfuerzo para responder. Nivel: ejemplo.
3. Cada seguimiento suma algo nuevo.
   «mando un seguimiento de dos líneas que agrega algo nuevo» [F1 · 1:59]
   Por qué: reenviar lo mismo no le da razón a nadie para contestar. Nivel: dicho.
`;

const FUENTES = `# Fuentes

| F | Video | Título | Canal | Duración | Idioma | Licencia | Vía | Confianza |
|---|---|---|---|---|---|---|---|---|
| F1 | sin link (ejemplo ficticio) | Correos en frío que sí se contestan | ejemplo de la demo | 3:10 | es | no aplica | pegada | demo |
`;

test("la transcripción de la demo existe, es ficticia y lo dice", () => {
  const t = fs.readFileSync(DEMO, "utf8");
  assert.match(t, /ficticia/i);
  assert.match(t, /```text\n0:00 /);
  assert.doesNotMatch(t, /youtube\.com\/watch|youtu\.be\//, "la demo no apunta a un video real");
});

test("la demo pasa parsear-transcripcion, comprobar-citas y revisar-cabecera", (t) => {
  for (const s of [PARSEAR, COMPROBAR, CABECERA]) if (!fs.existsSync(s)) { t.skip(`falta ${path.relative(RAIZ, s)}`); return; }
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "demo-"));
  const trabajo = path.join(raiz, "trabajo", "2026-12-13-demo");
  const texto = fs.readFileSync(DEMO, "utf8").match(/```text\n([\s\S]*?)```/)[1];
  const pegado = path.join(raiz, "pegado.txt");
  fs.writeFileSync(pegado, texto);
  fs.mkdirSync(path.join(trabajo, "bloques"), { recursive: true });
  const p = correr(PARSEAR, ["--archivo", pegado, "--fuente", "F1", "--idioma", "es", "--duracion", "3:10", "--salida", path.join(trabajo, "bloques", "F1.json")]);
  assert.equal(p.status, 0, p.stdout + p.stderr);

  const skill = path.join(trabajo, "build", ".claude", "skills", "revisor-de-correos");
  fs.mkdirSync(skill, { recursive: true });
  fs.writeFileSync(path.join(skill, "SKILL.md"), SKILL);
  fs.writeFileSync(path.join(skill, "reglas.md"), REGLAS);
  fs.writeFileSync(path.join(skill, "fuentes.md"), FUENTES);

  const c = correr(COMPROBAR, ["--build", path.join(trabajo, "build"), "--corpus", trabajo]);
  assert.equal(c.status, 0, c.stdout + c.stderr);
  const h = correr(CABECERA, [skill]);
  assert.equal(h.status, 0, h.stdout + h.stderr);

  // El tramo pagado de la demo (1:35) no puede volverse regla: si alguien lo cita, comprobar-citas sigue pasando (la
  // cita existe), así que esa revisión es del verificador; aquí solo se comprueba que la demo no lo usa.
  assert.doesNotMatch(REGLAS, /\[F1 · 1:(?:3[5-9]|4[01])\]/);
});
