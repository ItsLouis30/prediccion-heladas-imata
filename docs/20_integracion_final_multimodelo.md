# Integración final de Imata Multimodelo V2

Este documento actualiza la decisión de la propuesta exploratoria `18_propuesta_asistente_gemini.md`: el usuario autorizó posteriormente un chat contextual opcional. La propuesta histórica se conserva como evidencia de la secuencia de decisiones.

## Alcance científico

La regresión logística oficial conserva sus 12 entradas, umbral 0,5, pipeline y único test final. Ridge experimental conserva 21 entradas, pipeline e intervalos empíricos calibrados exclusivamente antes de 2023. Esta fase cambia presentación, consulta y explicación; no ajusta modelos ni recalcula el test. El clasificador tiene test final independiente (545 pares, balanced accuracy 0,878070, Brier 0,085563). Ridge solo tiene cuatro folds pretest 2019–2022 (MAE media 1,296 °C frente a 1,540 °C de persistencia; cobertura media 89,55 %). Las métricas no son intercambiables.

## Arquitectura funcional

`SENAMHI CSV → src/heladas_imata → pipelines .joblib verificados → FastAPI V1/V2 → React`. En V2, `/multimodel/historical` reconstruye X desde observaciones hasta la emisión, `/multimodel/features` acepta exactamente 21 claves y `/ridge/global` lee coeficientes del pipeline. `/assistant` recalcula el contexto confiable desde fecha o entradas; ignora resultados predictivos enviados por el navegador. La interfaz presenta ambos modelos en consultas históricas, laboratorio y corridas, con gráficos XAI completos. El comparador A/B se retiró del Laboratorio; su endpoint V1 permanece compatible. `/multimodelo` continúa accesible como ruta de compatibilidad pero sale de la navegación principal.

Desde la consolidación arquitectónica, los dos pipelines y sus JSON de metadatos residen en `models/`. Los resultados y manifiestos experimentales permanecen en `reports/experiments/`; [el registro de consolidación](22_consolidacion_arquitectonica_v2.md) documenta hashes, rutas y pruebas. La denominación científica de Ridge sigue siendo **experimental** por carecer de test final independiente.

El laboratorio ofrece controles numéricos y deslizadores sincronizados. Los extremos de los deslizadores proceden de percentiles 1 y 99 de 2 715 pares pretest, generados por `scripts/verification/build_ui_ranges.py`; el campo numérico permite otros valores y avisa al salir de la distribución. Se bloquean humedades fuera de 0–100 %, componentes estacionales fuera de −1 a 1, precipitación y desviaciones negativas. El seno/coseno usa día del año y periodo 365,25, como `features.py`. A partir de mínimas de t, t−1 y t−2 se derivan media, desviación muestral y diferencias; de mínima y máxima de t se deriva amplitud. Las sumas de lluvia y la dispersión horaria no se inventan: se introducen si se conocen o quedan nulas para que el pipeline impute. La fecha y sus derivados no generan solicitudes hasta pulsar el botón de análisis.

La API mantiene contratos de comparación de escenarios por compatibilidad y pruebas de sensibilidad, pero esa función ya no se expone en el Laboratorio actual. Si se consume externamente, una modificación de entradas describe sensibilidad del modelo, no causalidad meteorológica.

## Cuatro corridas elegidas

Las cuatro fechas proceden de `ridge_oof_predictions.csv`, solo de 2019–2022. `scripts/verification/build_demo_runs.py` verifica fechas y unicidad y produce `frontend/src/lib/demo-runs.json`. Se eligieron por la temperatura observada, siguiendo las cuatro categorías solicitadas, sin consultar 2023–2024.

| Corrida | Emisión → objetivo | Mínima observada | Ridge OOF | P(helada) OOF | Nota |
|---|---|---:|---:|---:|---|
| Mínima muy baja | 2022-06-11 → 2022-06-12 | −15,9 °C | −14,01 °C | >99,9 % | Ambos modelos indican helada. |
| Ligeramente bajo cero | 2019-01-05 → 2019-01-06 | −0,6 °C | −0,91 °C | 62,0 % | Ambos indican helada. |
| Ligeramente superior a 0 °C | 2022-01-24 → 2022-01-25 | +0,9 °C | +0,92 °C | 25,9 % | Ambos modelos OOF identifican correctamente la ausencia de helada cerca del umbral. |
| Sin helada | 2020-02-22 → 2020-02-23 | +3,5 °C | +2,71 °C | 9,0 % | Ambos indican ausencia. |

La selección prioriza las cuatro temperaturas solicitadas y no incluye intencionalmente ambas clases de discordancia entre modelos. Cada corrida carga características desde la fecha histórica real. La tabla OOF muestra predicciones del fold, mientras el botón Ejecutar presenta la inferencia del pipeline serializado entrenado con 2015–2022; los valores pueden diferir. Al editar entradas se transforma en simulación y se oculta la comparación con la observación.

## Asistente explicativo

La API de Gemini es **opcional**. Sin `GEMINI_API_KEY`, ante error, cuota agotada o respuesta no sustentada, FastAPI devuelve una lectura determinista basada en las salidas reales. El asistente no predice ni cambia el pipeline. El servidor acepta una fecha histórica o 21 entradas, recalcula los modelos y construye un contexto con probabilidad, clase, temperatura, intervalo, concordancia, valores meteorológicos usados, aportes XAI direccionales, imputaciones, observación histórica si corresponde y limitaciones. Envía solo ese resumen, la pregunta de hasta 500 caracteres y hasta tres preguntas anteriores del usuario; no envía CSV, coordenadas personales, archivos ni artefactos. La interfaz recomienda no escribir datos personales. El proveedor devuelve JSON estructurado validado; el informe inicial debe citar cifras cerradas, el modo del análisis y XAI de ambos modelos. Cifras nuevas, «cresta», causalidad, daños, niveles de peligro o afirmaciones operativas provocan respaldo local. Se solicita timeout HTTP de 8 s al SDK, sin reintentos automáticos; la latencia total puede superarlo. Hay 20 solicitudes/minuto por cliente, caché temporal de 5 min y límite de 6 turnos de historial. El límite en memoria se aplica por proceso y debe sustituirse por control centralizado si se despliega con múltiples procesos.

Configuración: definir `GEMINI_API_KEY` **solo en el entorno del backend** o en el `.env` local ignorado por Git, opcionalmente `IMATA_GEMINI_MODEL`; instalar `backend/requirements.txt`. Las variables del entorno tienen prioridad sobre `.env`. `.env.example` contiene nombres comentados, nunca una clave real. Se usa el SDK oficial `google-genai` y salida JSON estructurada. Consultar la [guía oficial](https://ai.google.dev/gemini-api/docs/structured-output), [referencia del SDK](https://googleapis.github.io/python-genai/genai.html) y [condiciones de uso](https://ai.google.dev/gemini-api/terms). En un nivel gratuito, revisar las condiciones de tratamiento de contenido antes de habilitar el proveedor. La [verificación auténtica](23_verificacion_real_gemini.md) registró respuestas Gemini con Flash-Lite y fallos de disponibilidad del 3.8 configurado; el timeout configurado no es un límite garantizado de extremo a extremo.

## Límites

El día civil y la latencia de publicación del producto SENAMHI no están confirmados. No se ofrece pronóstico operativo ni alerta oficial. Ridge no tiene evaluación final independiente ni garantía de cobertura futura de los intervalos. Los aportes XAI describen el cálculo: logística en log-odds y Ridge en °C, sin interpretación causal. Las corridas OOF son casos de validación, no nuevos tests externos.
