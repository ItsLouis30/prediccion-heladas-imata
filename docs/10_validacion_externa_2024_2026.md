# Viabilidad de validación externa posterior a junio de 2024

**Revisión:** 2026-11-24. **Estado:** no se construyó un conjunto externo compatible; no hay métricas nuevas ni casos demostrativos posteriores al test. Esta decisión no afecta la evaluación final congelada de 2023–junio de 2024 ni impide desarrollar el frontend retrospectivo.

## Fuentes oficiales examinadas

1. [Ficha nacional de variables horarias GBON/RBON de SENAMHI](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio): describe temperatura, humedad relativa y precipitación horarias validadas, con estación, fecha y hora; licencia Open Data Commons Attribution. La ficha muestra modificación administrativa de 2025-09-08, pero ello **no demuestra** que el CSV contenga observaciones de 2025.
2. [Historial oficial de revisiones del catálogo](https://www.datosabiertos.gob.pe/node/18076/revisions): la revisión de 2024-07-05 dice explícitamente «Se actualizo a Junio 2024». No se encontró una revisión posterior que documente ampliación temporal de las observaciones. El CSV auditado y conservado en este proyecto llega a 2024-06-30.
3. [Descarga de datos hidrometeorológicos SENAMHI](https://www.senamhi.gob.pe/?p=descarga-datos-hidrometeorologicos) y [mapa de estaciones](https://www.senamhi.gob.pe/site/descarga-datos/map_hist_data.php): el índice público incluye **IMATA** en Arequipa, pero en esta investigación no se verificó una exportación descargable posterior a 2024-06-30 con las tres variables horarias y el mismo contrato del CSV GBON/RBON. Las páginas de consulta no bastan como evidencia de disponibilidad del archivo compatible.
4. [Manual técnico de control de calidad SENAMHI](https://www.senamhi.gob.pe/load/file/00711SENA-54.pdf): distingue temperatura horaria (°C), humedad relativa horaria (%) y precipitación horaria (mm/h). Ayuda a evaluar compatibilidad, pero no aporta una serie reciente de Imata.

Boletines de heladas, mínimos diarios y pronósticos no sustituyen la etiqueta del proyecto: mínima de **lecturas horarias observadas** en la fecha siguiente, con al menos 20 lecturas válidas tanto en `t` como en `t+1`. No se usaron noticias ni pronósticos como etiquetas.

## Compatibilidad pendiente

Se necesita un archivo oficial verificable con identidad de la misma estación (nombre e idealmente identificador/coordenadas), fecha y hora, TEMP, HR, PP, unidades, indicación de zona horaria y versión o fecha de publicación. Para cada fecha deben poder reconstruirse los rezagos de 1, 2 y 7 días y verificarse el mínimo de 20 temperaturas válidas en entrada y objetivo. Hay que auditar duplicados, nulos y continuidad antes de inferencia. La presencia de IMATA en el mapa no demuestra por sí sola identidad instrumental, frecuencia horaria ni cobertura reciente equivalentes.

**Decisión:** no descargar otros archivos grandes ni generar `data/external/` sin identificar primero una fuente compatible. No se ejecutó inferencia externa ni se calcularon matriz de confusión, balanced accuracy, recall, especificidad o Brier; cualquier cifra aquí sería inventada. Tampoco se escogieron casos de acierto para exposición.

**Ruta para retomarlo:** localizar en el catálogo o solicitar a SENAMHI un recorte horario de IMATA desde 2024-07-01 con TEMP, HR y PP, metadatos de estación, horario y publicación. Preservar originales con SHA-256 y licencia; construir un conjunto externo separado con la lógica congelada, inferir una vez con el `.joblib` y comparar contra persistencia y climatología calculadas sin información futura. Los resultados deberán publicarse como **validación externa posterior**, separados de las métricas finales históricas.
