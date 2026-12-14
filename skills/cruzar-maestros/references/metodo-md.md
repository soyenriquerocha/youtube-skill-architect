<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo se escribe metodo.md

`trabajo/<AAAA-MM-DD>-<puesto>/metodo.md` es el documento neutral entre las fichas y la build. Se queda en `trabajo/`:
la build solo enlaza reglas y fuentes.

## Contenido
1. [Estructura](#estructura)
2. [Cómo se escribe un conteo](#cómo-se-escribe-un-conteo)
3. [Cómo se escribe un desacuerdo](#cómo-se-escribe-un-desacuerdo)
4. [Fuentes que se repiten entre sí](#fuentes-que-se-repiten-entre-sí)
5. [Recomendar la forma](#recomendar-la-forma)

## Estructura

```markdown
# Método · <puesto>
Fecha: <AAAA-MM-DD> · Fuentes: <n> videos de <m> canales · Horas leídas: <h>
Puesto: <le paso X y me regresa Y>

## Idea rectora
<una o dos frases con tus palabras, con las etiquetas que la sostienen>

## Pasos (en el orden de las fuentes)
1. <paso> [F1 · 0:31] [F3 · 4:10]

## Lo que repiten varios canales
- <idea> · <k> canales (comprobado con buscar-frase) · [F1 · 0:31] [F3 · 10:05]

## Desacuerdos
- <tema>: A) <postura> [F2 · 3:00] · B) <postura> [F4 · 7:45] → decisión tuya: <A|B> | abierto

## De una sola fuente
- <idea> (solo <canal>) [F2 · 9:12]

## Lo que ninguna fuente cubre
- <tema que el puesto necesita>

## Propuestas de Claude (no salen de los videos)
- <sugerencia> · por qué: <razón>

## Fuera
- Pagado o venta propia: <F y minuto> · Fuentes que repiten a otra: <F> repite a <F>
```

## Cómo se escribe un conteo

1. Toma las palabras más concretas que se dicen (no tu paráfrasis): «una sola petición».
2. Corre `buscar-frase.mjs --corpus trabajo/<…> --frase "una sola petición"`.
3. Copia el número de **canales** distintos que imprime, no el de apariciones ni el de videos.
4. Si dos fuentes dicen la misma idea con palabras distintas, el buscador no las une: cuenta las fichas por canal a
   mano y escribe «(conteo por fichas)».
5. Con una sola fuente, la idea va en «De una sola fuente», atribuida, aunque suene obvia.

## Cómo se escribe un desacuerdo

- Las dos posturas, cada una en una línea, con su etiqueta y, si ayuda, una cita corta.
- Si una postura es más reciente o tiene más evidencia (`pantalla` o `ejemplo` contra `dicho`), se dice como dato,
  no como veredicto.
- Elige la persona. Si no elige, queda «abierto» y la build mostrará las dos posturas cuando aplique.
- Nunca un punto medio inventado («ni tres ni una: dos»).

## Fuentes que se repiten entre sí

`buscar-frase.mjs --repetidas` lista pasajes de 6 palabras o más que aparecen en dos o más fuentes. Muchos pasajes
compartidos entre dos videos de canales distintos suelen decir que uno resume o copia al otro: cuentan como una sola
voz en los conteos. Frases hechas del oficio pueden salir también; revísalas antes de concluir.

## Recomendar la forma

| Lo que enseñan los videos | Recomienda | Por qué |
|---|---|---|
| Un procedimiento con pasos | **skill** | Se ejecuta cuando la situación aparece |
| Un criterio para revisar, decidir o calificar | **agente** | Un puesto con una sola misión y contexto propio |
| Las dos cosas | **ambos** | La skill hace el trabajo y el agente lo revisa |
| Se tiene que usar siempre | **+ línea en CLAUDE.md** | Una skill que depende de su descripción a veces no se dispara |

Dilo así: «Yo haría <forma> porque <razón con el método a la vista>». Una opción, no un menú. La persona decide.
