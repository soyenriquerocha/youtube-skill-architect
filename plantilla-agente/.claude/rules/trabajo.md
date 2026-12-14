---
paths:
  - "trabajo/**"
---

# Reglas para `trabajo/`

Se cargan cuando tocas algo dentro de `trabajo/`.

## Cada pieza en su carpeta
- Una carpeta por entrega: `trabajo/<AAAA-MM-DD>-<pieza>/` (fecha de hoy y un nombre corto en minúsculas con guiones,
  por ejemplo `trabajo/«FECHA»-primera-pieza/`).
- Adentro: el entregable y un `recibo.md`. Si hay versiones, `v1`, `v2`… en el nombre del archivo; no se pisa la
  anterior.
- Una pieza aprobada no se edita: si cambia, se hace una nueva versión y se dice por qué.

## El recibo (`recibo.md`)
```markdown
# Recibo · <pieza>
Fecha: <AAAA-MM-DD> · Estado: borrador | aprobado (<AAAA-MM-DD>) | descartado
Qué es: <una línea>
Para qué: <la meta de memoria/metas.md que empuja>
Datos que usé: <de dónde salió cada número, con fecha: «lo pegó «NOMBRE»», «export del <fecha>», «conector X»>
Supuestos: <lo que supuse y por qué>
Falta: <cada [FALTA: …] que quedó, o «nada»>
Siguiente paso: <qué hace «NOMBRE» con esto>
```

## Lo de skills desde YouTube
- Una build tiene su carpeta: `trabajo/<AAAA-MM-DD>-<puesto>/` con `seleccion.md` (qué videos entraron, cuáles no y
  por qué), `lecturas/` (lo que devolvió Gemini, un JSON por video), `bloques/` (transcripciones pegadas, ya en bloques
  con tiempo), `fichas/` (una ficha por video), `metodo.md` (lo que cruzaste entre maestros), `build/` (lo que se va a
  instalar) y `avance.json` (por dónde va la lectura, para retomar). Lo crudo nunca se mezcla con la build.
- Cada ficha va en su propio archivo, `fichas/F<n>.md`: si varios `lector-de-videos` trabajan a la vez, nadie pisa el
  archivo de otro.
- Antes de decir que una ficha está lista, pasa su validación (`validar-ficha.mjs` de la skill `fichar-video`). Antes
  de decir que una build está lista, pasa `comprobar-citas`. Si no pasa, se entrega diciendo qué falla, no como lista.
- El recibo de una build dice además: cuántos videos y horas, de cuántos canales, por qué vía se leyeron, qué % de
  citas se encontró cerca de su minuto, qué no cubren las fuentes y qué es sugerencia tuya.
- `lecturas/`, `bloques/` y `fichas/` traen texto de los creadores: no se suben a git (ya están en `.gitignore`).

## Nunca
- Publicar, mandar o gastar desde aquí sin el «sí» del mismo turno.
- Guardar llaves, contraseñas ni datos personales de terceros que no hagan falta.
