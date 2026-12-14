// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Pruebas de skills/comprobar-citas/scripts/comprobar-citas.mjs con una build y un corpus ficticios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  comprobar, aSegundos, aMarca, palabras, leerFuentes, citasDe, etiquetasDe, ventanaPara, adivinarIdioma, leerCorpus,
  VENTANA_MIN_S, VENTANA_MAX_S,
} from '../skills/comprobar-citas/scripts/comprobar-citas.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(AQUI, '..', 'skills', 'comprobar-citas', 'scripts', 'comprobar-citas.mjs');

const FUENTES = `# Fuentes

| F | Video | Título | Canal | Duración | Idioma | Licencia | Vía | Confianza |
|---|---|---|---|---|---|---|---|---|
| F1 | https://www.youtube.com/watch?v=zzAAAAAAAA1 | Correos que sí se contestan | Canal Fulano | 20:00 | es | youtube | gemini | alta |
| F2 | https://youtu.be/zzBBBBBBBB2 | Seguimiento sin pena | Canal Mengana | 10:00 | es-419 | creativeCommon | pegada | media |
`;

// Bloques de 30 s, texto propio de prueba.
const BLOQUES_F1 = {
  fuente: 'F1',
  idioma: 'es',
  duracion_s: 1200,
  bloques: [
    { inicio: 0, texto: 'hoy vamos a ver cómo escribir un correo en frío que alguien quiera contestar' },
    { inicio: 30, texto: 'lo primero es que el asunto tenga menos de seis palabras y nombre algo concreto del cliente' },
    { inicio: 60, texto: 'después abres con una observación sobre su negocio y nunca con tu nombre' },
    { inicio: 750, texto: 'la pregunta final tiene que poder contestarse con un sí o con un no sin pensar mucho' },
    { inicio: 780, texto: 'si haces dos preguntas en el mismo correo la tasa de respuesta se cae' },
  ],
};
const TXT_F2 = `0:00
bienvenidos a esta clase sobre seguimiento
0:30
el segundo correo se manda a los tres días hábiles y es más corto que el primero
1:00
nunca pidas perdón por escribir de nuevo porque le restas valor a tu propuesta
`;

function armar({ reglas, fuentes = FUENTES, extra = {} } = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ys-citas-'));
  const build = path.join(raiz, 'build', '.claude', 'skills', 'correo-en-frio');
  fs.mkdirSync(build, { recursive: true });
  fs.writeFileSync(path.join(build, 'fuentes.md'), fuentes);
  fs.writeFileSync(path.join(build, 'reglas.md'), reglas);
  for (const [n, t] of Object.entries(extra)) fs.writeFileSync(path.join(build, n), t);
  fs.mkdirSync(path.join(raiz, 'bloques'));
  fs.writeFileSync(path.join(raiz, 'bloques', 'F1.json'), JSON.stringify(BLOQUES_F1));
  fs.writeFileSync(path.join(raiz, 'bloques', 'zzBBBBBBBB2.txt'), TXT_F2);
  return { raiz, build: path.join(raiz, 'build') };
}

const BUENAS = `# Reglas

## Asunto
1. El asunto nombra algo concreto del cliente y va corto: «el asunto tenga menos de seis palabras» [F1 · 0:35].
   Porqué: un asunto genérico parece masivo.

## Cierre
2. Cierra con una sola pregunta de sí o no [F1 · 12:40]. «si haces dos preguntas en el mismo correo» [F1 · 13:05].

## Seguimiento
3. El segundo correo va a los tres días hábiles y es más corto [F2 · 0:30].
`;

test('aSegundos y aMarca entienden las cuatro formas de marca', () => {
  assert.equal(aSegundos('12:40'), 760);
  assert.equal(aSegundos('1:02:03'), 3723);
  assert.equal(aSegundos('75:10'), 4510);
  assert.equal(aSegundos(42), 42);
  assert.equal(aSegundos('12:75'), null);
  assert.equal(aSegundos('1:75:00'), null);
  assert.equal(aSegundos('hola'), null);
  assert.equal(aMarca(760), '12:40');
  assert.equal(aMarca(3723), '1:02:03');
});

test('palabras normaliza sin acentos, mayúsculas ni puntuación', () => {
  assert.deepEqual(palabras('¡Está BIEN, señor!'), ['esta', 'bien', 'senor']);
});

test('la ventana crece con la duración y tiene piso y techo', () => {
  assert.equal(ventanaPara(600), VENTANA_MIN_S);
  assert.equal(ventanaPara(3600), 72);
  assert.equal(ventanaPara(5 * 3600), VENTANA_MAX_S);
  assert.equal(ventanaPara(null), VENTANA_MIN_S);
  assert.equal(ventanaPara(3600, 5), 5);
});

test('leerFuentes lee tabla y lista', () => {
  const t = leerFuentes(FUENTES);
  assert.equal(t.size, 2);
  assert.equal(t.get('F1').video, 'zzAAAAAAAA1');
  assert.equal(t.get('F1').duracion_s, 1200);
  assert.equal(t.get('F2').idioma, 'es');
  assert.equal(t.get('F2').canal, 'Canal Mengana');
  const l = leerFuentes('- **F7** · [Título](https://youtu.be/zzCCCCCCCC3) · canal: Zutano · duración: 1:05:00 · idioma: en');
  assert.equal(l.get('F7').duracion_s, 3900);
  assert.equal(l.get('F7').idioma, 'en');
  assert.equal(l.get('F7').canal, 'Zutano');
});

test('citasDe y etiquetasDe encuentran etiquetas y comillas', () => {
  const t = 'Uno «a b c d» [F1 · 0:10]. Dos "e f g h" ([F2 · 1:00:00]). Tres [F3 · 9:59].';
  assert.equal(citasDe(t).length, 2);
  assert.equal(etiquetasDe(t).length, 3);
  assert.equal(etiquetasDe(t)[1].segundo, 3600);
});

test('adivinarIdioma distingue español de inglés y se abstiene con poco texto', () => {
  assert.equal(adivinarIdioma('the first thing you have to do is send it'), 'en');
  assert.equal(adivinarIdioma('lo primero es que el asunto sea corto y tenga tu nombre'), 'es');
  assert.equal(adivinarIdioma('hola'), null);
});

test('leerCorpus lee JSON y TXT, y se salta la carpeta build', () => {
  const { raiz } = armar({ reglas: BUENAS });
  const docs = leerCorpus(raiz);
  assert.equal(docs.length, 2);
  assert.ok(docs.some((d) => d.fuente === 'F1'));
  assert.ok(docs.some((d) => d.video === 'zzBBBBBBBB2'));
});

test('una build bien citada PASA y reporta 100 % de citas', () => {
  const { raiz, build } = armar({ reglas: BUENAS });
  const inf = comprobar({ build, corpus: raiz });
  assert.equal(inf.veredicto, 'PASA', JSON.stringify(inf.fallas));
  assert.equal(inf.citas.total, 2);
  assert.equal(inf.citas.porcentaje, 100);
  assert.equal(inf.fuentes, 2);
  assert.equal(inf.canales, 2);
  assert.match(inf.limite, /no confirma que ese momento respalde/);
});

test('cita en otro momento de la misma fuente: dice dónde está', () => {
  const { raiz, build } = armar({ reglas: BUENAS.replace('[F1 · 0:35]', '[F1 · 10:00]') });
  const inf = comprobar({ build, corpus: raiz });
  assert.equal(inf.veredicto, 'NO PASA');
  const f = inf.fallas.find((x) => x.tipo === 'cita-otro-momento');
  assert.ok(f);
  assert.match(f.mensaje, /cerca de 0:30/);
  assert.equal(f.linea, 4);
});

test('cita de otra fuente y cita inexistente se distinguen', () => {
  const r = BUENAS + '\n4. «nunca pidas perdón por escribir de nuevo» [F1 · 0:10].\n5. «esto nadie lo dijo jamás en ningún video» [F1 · 0:10].\n';
  const { raiz, build } = armar({ reglas: r });
  const inf = comprobar({ build, corpus: raiz });
  assert.ok(inf.fallas.some((x) => x.tipo === 'cita-otra-fuente' && /F2 · 1:00/.test(x.mensaje)));
  assert.ok(inf.fallas.some((x) => x.tipo === 'cita-inexistente'));
});

test('cortes con puntos suspensivos (…): trozos en orden pasan, trozos cortos fallan', () => {
  const ok = '1. «lo primero es que el asunto … nombre algo concreto del cliente» [F1 · 0:40].\n';
  const corto = '1. «lo primero … del cliente» [F1 · 0:40].\n';
  const a = armar({ reglas: ok + '2. Regla [F2 · 0:30].\n' });
  assert.equal(comprobar({ build: a.build, corpus: a.raiz }).veredicto, 'PASA');
  const b = armar({ reglas: corto + '2. Regla [F2 · 0:30].\n' });
  assert.ok(comprobar({ build: b.build, corpus: b.raiz }).fallas.some((x) => x.tipo === 'trozo-corto'));
});

test('cita de más de 25 palabras falla', () => {
  const larga = Array.from({ length: 26 }, (_, i) => `p${i}`).join(' ');
  const { raiz, build } = armar({ reglas: `1. «${larga}» [F1 · 0:10].\n2. Regla [F2 · 0:30].\n` });
  assert.ok(comprobar({ build, corpus: raiz }).fallas.some((x) => x.tipo === 'cita-larga'));
});

test('copia sin comillas de 14 palabras falla; 13 no', () => {
  const catorce = 'el segundo correo se manda a los tres días hábiles y es más corto';
  assert.equal(palabras(catorce).length, 14);
  const a = armar({ reglas: `1. Regla: ${catorce} [F2 · 0:30].\n2. Otra [F1 · 0:30].\n` });
  const inf = comprobar({ build: a.build, corpus: a.raiz });
  assert.ok(inf.fallas.some((x) => x.tipo === 'copia-larga'));
  assert.equal(inf.copia.tramo_mas_largo, 14);
  const trece = 'el segundo correo se manda a los tres días hábiles y es más';
  const b = armar({ reglas: `1. Regla: ${trece} [F2 · 0:30].\n2. Otra [F1 · 0:30].\n` });
  assert.ok(!comprobar({ build: b.build, corpus: b.raiz }).fallas.some((x) => x.tipo === 'copia-larga'));
});

test('cita en otro idioma que su fuente falla', () => {
  const fuentes = FUENTES.replace('| 20:00 | es |', '| 20:00 | en |');
  const { raiz, build } = armar({ reglas: '1. «lo primero es que el asunto tenga menos de seis palabras» [F1 · 0:30].\n2. Otra [F2 · 0:30].\n', fuentes });
  assert.ok(comprobar({ build, corpus: raiz }).fallas.some((x) => x.tipo === 'cita-otro-idioma'));
});

test('etiquetas: huérfana, con rango, fuera de la duración y build sin ninguna', () => {
  const r = '1. Uno [F9 · 1:00].\n2. Dos [F1 · 1:00-2:00].\n3. Tres [F2 · 11:00].\n4. Cuatro [F1 · 12:75].\n';
  const { raiz, build } = armar({ reglas: r });
  const tipos = comprobar({ build, corpus: raiz }).fallas.map((x) => x.tipo);
  assert.ok(tipos.includes('etiqueta-huerfana'));
  assert.ok(tipos.includes('etiqueta-mal-formada'));
  assert.ok(tipos.includes('fuera-de-duracion'));
  const b = armar({ reglas: 'Sin etiquetas.\n' });
  assert.ok(comprobar({ build: b.build, corpus: b.raiz }).fallas.some((x) => x.tipo === 'sin-etiquetas'));
});

test('fuente sin usar y comillas sin etiqueta son avisos, no fallas', () => {
  const r = '1. Regla [F1 · 0:30]. Como dice: «la tasa de respuesta se cae si haces dos preguntas».\n' +
    '2. Otra: «después abres con una observación sobre su negocio y nunca con tu nombre».\n';
  const { raiz, build } = armar({ reglas: r });
  const inf = comprobar({ build, corpus: raiz });
  assert.ok(inf.avisos.some((x) => x.tipo === 'fuente-sin-usar' && /F2/.test(x.mensaje)));
  assert.ok(inf.avisos.some((x) => x.tipo === 'cita-sin-etiqueta'));
});

test('restos de plantilla, rutas personales y llaves fallan; dentro de código no cuenta el resto', () => {
  const llave = 'AIza' + 'x'.repeat(35);
  const r = `1. Regla [F1 · 0:30] para «NOMBRE_BUILD» y [[hueco]].\nVer /Users/fulano/x.\n${llave}\n\n\`\`\`\nejemplo «CODIGO_DEL_VIDEO»\n\`\`\`\n`;
  const { raiz, build } = armar({ reglas: r });
  const fallas = comprobar({ build, corpus: raiz }).fallas;
  assert.equal(fallas.filter((x) => x.tipo === 'resto-plantilla').length, 2);
  assert.ok(fallas.some((x) => x.tipo === 'ruta-personal'));
  assert.ok(fallas.some((x) => x.tipo === 'llave'));
});

test('revisa todos los archivos de la build, no solo reglas.md', () => {
  const { raiz, build } = armar({ reglas: BUENAS, extra: { 'ejemplos.md': '«esto nadie lo dijo jamás en ningún video» [F1 · 0:10]\n' } });
  const inf = comprobar({ build, corpus: raiz });
  assert.ok(inf.fallas.some((x) => x.archivo.endsWith('ejemplos.md') && x.tipo === 'cita-inexistente'));
});

test('--solo reporta solo el archivo pedido', () => {
  const { raiz, build } = armar({ reglas: BUENAS, extra: { 'ejemplos.md': '«esto nadie lo dijo jamás en ningún video» [F1 · 0:10]\n' } });
  const inf = comprobar({ build, corpus: raiz, solo: ['.claude/skills/correo-en-frio/reglas.md'] });
  assert.equal(inf.veredicto, 'PASA');
});

test('sin corpus: no comprueba citas y lo dice', () => {
  const { build } = armar({ reglas: BUENAS });
  const inf = comprobar({ build, sinCorpus: true });
  assert.equal(inf.veredicto, 'PASA');
  assert.equal(inf.citas_comprobadas, false);
  assert.equal(inf.citas.porcentaje, null);
});

test('cita de una fuente sin transcripción en el corpus falla', () => {
  const { raiz, build } = armar({ reglas: BUENAS });
  fs.rmSync(path.join(raiz, 'bloques', 'zzBBBBBBBB2.txt'));
  const r = BUENAS + '4. «el segundo correo se manda» [F2 · 0:30].\n';
  fs.writeFileSync(path.join(build, '.claude', 'skills', 'correo-en-frio', 'reglas.md'), r);
  assert.ok(comprobar({ build, corpus: raiz }).fallas.some((x) => x.tipo === 'sin-transcripcion'));
});

test('fuente repetida con otro video falla', () => {
  const f = FUENTES + '| F1 | https://youtu.be/zzDDDDDDDD4 | Otro | Otro canal | 5:00 | es | youtube | pegada | baja |\n';
  const { raiz, build } = armar({ reglas: BUENAS, fuentes: f });
  assert.ok(comprobar({ build, corpus: raiz }).fallas.some((x) => x.tipo === 'fuente-repetida'));
});

test('CLI: 0 con PASA, 1 con NO PASA, 2 por uso, --json y --help', () => {
  const a = armar({ reglas: BUENAS });
  let r = spawnSync(process.execPath, [SCRIPT, '--build', a.build, '--corpus', a.raiz], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^PASA/);
  r = spawnSync(process.execPath, [SCRIPT, '--build', a.build, '--corpus', a.raiz, '--json'], { encoding: 'utf8' });
  assert.equal(JSON.parse(r.stdout).veredicto, 'PASA');
  const b = armar({ reglas: 'Nada.\n' });
  r = spawnSync(process.execPath, [SCRIPT, '--build', b.build, '--corpus', b.raiz], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /NO PASA/);
  r = spawnSync(process.execPath, [SCRIPT, '--build', a.build], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--build', '/no/existe/zz', '--sin-corpus'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--ventana', 'x'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--rara'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Salida: 0 = PASA/);
});

test('lectura de Gemini con bloques e ideas: usa los bloques y encuentra la cita que cruza dos bloques', () => {
  const { raiz, build } = armar({ reglas: '1. «nombre algo concreto del cliente después abres con una observación» [F1 · 0:55].\n2. Otra [F2 · 0:30].\n' });
  const lectura = {
    fuente: 'F1', url: 'https://www.youtube.com/watch?v=zzAAAAAAAA1', idioma: 'es', duracion_s: 1200,
    bloques: BLOQUES_F1.bloques.map((b) => ({ inicio: b.inicio, texto: b.texto })),
    ideas: [{ segundo: 45, cita: 'nombre algo concreto', tipo: 'paso', idea: 'asunto concreto' }],
  };
  fs.rmSync(path.join(raiz, 'bloques', 'F1.json'));
  fs.mkdirSync(path.join(raiz, 'lecturas'));
  fs.writeFileSync(path.join(raiz, 'lecturas', 'F1.json'), JSON.stringify(lectura));
  const inf = comprobar({ build, corpus: raiz });
  assert.equal(inf.veredicto, 'PASA', JSON.stringify(inf.fallas));
});

test('JSON del corpus roto o vacío no truena', () => {
  const { raiz, build } = armar({ reglas: BUENAS });
  fs.writeFileSync(path.join(raiz, 'bloques', 'roto.json'), '{no es json');
  fs.writeFileSync(path.join(raiz, 'bloques', 'nulo.json'), 'null');
  fs.writeFileSync(path.join(raiz, 'avance.json'), '[]');
  assert.equal(comprobar({ build, corpus: raiz }).veredicto, 'PASA');
});
