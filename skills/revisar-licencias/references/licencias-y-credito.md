<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Licencias y crédito

Esto no es consejo legal. Es lo que dicen las páginas oficiales de YouTube y la ley mexicana, puesto en llano para
decidir qué hacer con una build.

## Qué permite cada estado

| Estado del script | Usarla tú, en tu computadora | Compartirla con tu equipo | Publicarla o venderla |
|---|---|---|---|
| `reuso-con-credito` (CC BY, sin reclamo) | Sí | Sí, con el crédito | Sí, con el crédito |
| `pide-si` (licencia estándar) | Sí | Pendiente de tu «sí»: el crédito no da permiso | Pendiente de tu «sí»: riesgo de infringir derechos del creador |
| `pide-si` (contenido reclamado) | Sí | Pendiente de tu «sí» | Pendiente de tu «sí»: un socio de contenido reclamó el video |
| `sin-dato` | Sí | Igual que pendiente | Igual que pendiente |
| `propio` (archivo tuyo) | Sí | Lo decides tú | Lo decides tú (revisa que no traiga datos de clientes o alumnos) |

Casi todo YouTube está con licencia estándar. Que el video sea público no quiere decir que se pueda reusar.

## Qué ayuda, sin ser permiso

- La build guarda el método redactado con palabras propias, citas cortas (25 palabras como máximo) y links de
  vuelta; las transcripciones completas se quedan en `trabajo/`. `comprobar-citas` lo revisa.
- Cada regla lleva su etiqueta: atribuye, pero no da derechos.
- Lo patrocinado no entra como regla.

Nada de eso vuelve legal una copia que no transforma nada, ni hay frases que protejan («sin intención de
infringir»). Por eso, con fuentes pendientes, la decisión es de la persona.

## Opciones para una fuente pendiente

1. **Quitarla** de la build y volver a pasar `comprobar-citas` (las reglas que solo salían de ella se quitan o se
   marcan «sugerencia mía»).
2. **Cambiarla** por un video CC BY que enseñe lo mismo (en `elegir-videos` la tabla muestra la licencia).
3. **Pedir permiso** al creador por escrito, con lo que quieres hacer.
4. **Usarla solo en tu computadora**, que no necesita permiso.

## Cómo se da el crédito (CC BY)

Título, autor (canal), link y licencia:

```markdown
## Créditos
- «Título del video», de Canal Fulano. https://www.youtube.com/watch?v=… · Licencia Creative Commons Atribución (CC BY).
```

Va en el README de lo que publiques y en `fuentes.md`. El script lo arma con lo que hay en `fuentes.md`.

## Si publicas contenido hecho con IA

Si lo que publiques muestra de forma realista a una persona real diciendo o haciendo algo que no hizo, YouTube pide
marcar «Uso de IA». Usar IA para guiones, títulos o ideas no lo pide. El agente generado nunca habla como el creador
ni lo imita.

## De dónde sale

- `status.license` (`youtube` o `creativeCommon`) y `contentDetails.licensedContent` en el recurso de video:
  https://developers.google.com/youtube/v3/docs/videos
- Solo CC BY permite reuso, con crédito de título, autor, URL y licencia: https://support.google.com/youtube/answer/2797449
- Dar crédito no vuelve legítima una copia: https://support.google.com/youtube/answer/9783148
- Cita de fragmentos con su fuente, sin reproducción sustancial (artículo 148):
  https://www.diputados.gob.mx/LeyesBiblio/ref/lfda.htm
- Los datos de la API se guardan 30 días como máximo; la llave no se comparte ni va en código abierto:
  https://developers.google.com/youtube/terms/developer-policies
- Etiqueta de contenido realista hecho con IA: https://support.google.com/youtube/answer/14328491
- Leer 50 videos cuesta 1 unidad de las 10,000 diarias: https://developers.google.com/youtube/v3/determine_quota_cost
