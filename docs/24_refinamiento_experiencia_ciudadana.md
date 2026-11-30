# Refinamiento de experiencia y comunicación ciudadana

**Fecha:** 29-11-2026 (America/Lima). **Rama:** `experiment/imata-multimodel-v2`.

## Alcance implementado

- El inicio incorpora, bajo los dos bloques principales, una franja completa de cuatro bloques compactos sobre salud, agricultura, ganadería y economía familiar. Son consecuencias potenciales generales; el sistema no estima daños.
- El laboratorio agrupa las 21 entradas, explica sus unidades, calcula la estacionalidad desde una fecha y deja las nueve variables adicionales de Ridge en opciones avanzadas. Todos los sliders de las secciones abiertas son visibles; una variable nula conserva un marcador neutral sin asignar el valor hasta la interacción. Un formulario vacío no genera una predicción.
- Los resultados priorizan clase, probabilidad, mínima e intervalo. «Helada registrada» se reserva para observaciones; los colores no representan niveles oficiales de peligro.
- La escala Ridge conserva el rango visual −20 a +10 °C y ubica 0 °C en 66,67 %. Se señala cuando el intervalo atraviesa ese umbral.
- El asistente presenta dos tarjetas: significado con consecuencias posibles integradas y recomendaciones preventivas. El origen se identifica como `Gemini` o `Asistente local`. Ambos usan los resultados reales de la API; Gemini no modifica los modelos.
- El pulido final reemplaza el ámbar de campos vacíos por gris azulado, conserva el azul institucional para valores ingresados y añade microinteracciones breves a sliders, botones, desplegables, resultados, XAI y respuestas. El movimiento reducido sigue teniendo prioridad.
- El contexto textual conserva los identificadores internamente, pero proporciona etiquetas españolas y redondeos coherentes con las tarjetas para su presentación por el asistente.

## Base documental oficial

| Institución | Fuente | Uso acotado |
|---|---|---|
| MINSA | [Bajas temperaturas: medidas preventivas](https://www.gob.pe/68966-que-son-las-bajas-temperaturas-medidas-preventivas) | Abrigo, exposición y atención a población vulnerable. |
| INDECI | [Preparados ante bajas temperaturas](https://www.gob.pe/institucion/indeci/campa%C3%B1as/96908-preparados-ante-bajas-temperaturas) | Preparación familiar, vivienda, animales y consulta de avisos. |
| CENEPRED | [Escenario por heladas y friajes 2025–2027](https://www.gob.pe/institucion/cenepred/campa%C3%B1as/67666-escenario-por-heladas-y-friajes-en-el-marco-del-plan-multisectorial-2025-2027) | Riesgo general para población y medios de vida. |
| MIDAGRI / AGRO RURAL | [Acciones frente a las bajas temperaturas](https://www.gob.pe/institucion/agrorural/noticias/1377978-midagri-recomienda-acciones-para-contribuir-a-la-reduccion-de-impactos-frente-a-las-bajas-temperaturas) | Resguardo de animales, agua, forraje y prevención agropecuaria general. |
| SENAMHI | [Atlas de Heladas del Perú](https://idesep.senamhi.gob.pe/portalidesep/idesep_tema_atlas_helada.jsp) | Efectos agrometeorológicos condicionados por intensidad, duración y fase del cultivo. |

La base está codificada como contenido controlado en `backend/app/knowledge.py`, con institución, título, URL y alcance. No se infieren daños específicos para Imata ni se usan estas fuentes como características predictivas.

## Verificación focal

- TypeScript typecheck incluido en el build: correcto.
- Build de producción: correcto.
- Vitest focal: **10/10** pruebas.
- Contratos HTTP focales de V2/asistente: **7/7** pruebas.
- Gemini real: una salida aceptada y una salida sustituida por respaldo; respaldo forzado correcto.
- No se ejecutaron Playwright, capturas ni auditoría visual integral, de acuerdo con el alcance de esta fase.

No se reentrenaron modelos, no se modificaron datos, métricas, umbrales o artefactos y no se abrió el test histórico.
