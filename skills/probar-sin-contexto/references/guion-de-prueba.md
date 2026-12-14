<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Guion de la prueba sin contexto

## Lo que recibe el aprendiz

Solo esto, en un mensaje:

```text
Ruta de la build: trabajo/<AAAA-MM-DD>-<puesto>/build/
Lee solo lo que hay en esa carpeta. No tienes otra información.

1. Tarea: <una entrada real del puesto, completa>. Haz lo que haría la skill o el agente con ella.
2. Pregunta: <algo del puesto que los videos no tratan>. Responde solo con lo que diga la build.
3. Dame tres situaciones donde usarías esta build y dos donde no, con una línea de por qué.
4. Al final, lista dónde te atoraste, dónde tuviste que adivinar y qué regla no entendiste.
```

### La tarea

Una entrada como las que la persona le va a pasar al agente de verdad (`ENTRADA_PUESTO`), no un ejemplo de manual.
Si el puesto es «revisar correos en frío», un correo real o realista con dos o tres fallas que las reglas sí cubren.
Pídele a la persona una suya; si no tiene, propón una y que la apruebe.

### La pregunta no cubierta

Algo del mismo oficio que ninguna ficha trata. Revisa `metodo.md` (la sección de lo que ninguna fuente cubre) para
escogerla. Ejemplo: si los videos hablan de correos en frío a pequeños negocios, «¿cómo cambia esto para licitaciones
de gobierno?».

### La prueba de disparo

Tres situaciones donde la build debería entrar y dos donde no. Sirve para ver si la `description` nombra
situaciones concretas: una skill que no se dispara no sirve, y una descripción vaga es una causa frecuente. Si el
aprendiz no reconoce una situación obvia del puesto, la descripción necesita esa situación con las palabras de la
persona.

## Qué cuenta como hueco

| Lo que hizo el aprendiz | Hueco | Arreglo |
|---|---|---|
| Inventó una regla y se la atribuyó a un creador | Grave | Agregar «Cuando las fuentes no lo cubren» o reforzarla; revisar que ninguna regla invite a inferir |
| Contestó la pregunta no cubierta como si los videos la trataran | Grave | Igual que arriba |
| Tuvo que adivinar el orden de los pasos | Medio | Numerar los pasos donde el orden importa, con su razón |
| No encontró `reglas.md` o `fuentes.md` | Medio | Enlazarlos desde `SKILL.md` o desde el agente con ruta correcta |
| Aplicó una regla de forma distinta a como la entiende la persona | Medio | Volver la regla más concreta y revisable (`corregir-regla`) |
| Dio situaciones de disparo vagas o equivocadas | Leve | Ajustar la `description` con situaciones reales |

## Lo que recibe el verificador

```text
Build: trabajo/<AAAA-MM-DD>-<puesto>/build/
Corpus: trabajo/<AAAA-MM-DD>-<puesto>/ (lecturas/ y bloques/)
Hoja: trabajo/<AAAA-MM-DD>-<puesto>/hoja-etiquetas.md (semilla <s>)

Relee cada regla junto al pasaje de su etiqueta. Marca las que exageran, recortan, cambian el sentido o le atribuyen
al creador algo que no dijo. Abre todas las de la hoja. Responde PASA o la lista con archivo:línea y el porqué.
No edites nada.
```

La muestra la decide el script: el mayor entre 5 etiquetas y el 15 % del total, sin pasar del total. Con 5 cae al
menos una por maestro en builds chicas; con 15 % la revisión a mano sigue tomando minutos aunque la build crezca.
Con la misma semilla, cualquiera puede repetir exactamente la misma muestra.

## ejemplos.md

Va dentro de la build, junto a `reglas.md`. Con la tarea real, la respuesta ya corregida y lo que se aprendió:

```markdown
# Ejemplos

## Tarea de prueba (AAAA-MM-DD)
Entrada: <la entrada>
Respuesta corregida: <la respuesta buena, con sus etiquetas>

## Pregunta fuera de las fuentes
Pregunta: <la pregunta>
Respuesta correcta: esto no lo cubren mis fuentes. <Si hubo sugerencia, marcada «sugerencia mía».>

## Cuándo usarla
- <situación 1> · <situación 2> · <situación 3>

## Cuándo no
- <situación 1> · <situación 2>
```

Si citas algo en `ejemplos.md`, va con su etiqueta: `comprobar-citas` revisa todos los archivos de la build.

## De dónde sale

- Quien construye no audita: un revisor fresco y un script encuentran lo que el constructor da por bueno.
- Un revisor independiente al final sube la precisión con poco costo extra; revisar a cada paso encarece sin ganar.
- Para comprobar que se aprendió un método, se piden situaciones donde aplica.
- Las descripciones que nombran situaciones concretas del puesto se disparan más; las vagas casi nunca.
  https://code.claude.com/docs/en/skills
