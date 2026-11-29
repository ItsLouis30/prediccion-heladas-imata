# Propuesta opcional: asistente explicativo con Gemini

**Estado:** investigación y diseño; Gemini no está implementado ni es necesario para el funcionamiento de V2.

## Objetivo y alcance

El asistente explicaría en lenguaje sencillo una respuesta ya calculada por la API de Imata. No estimaría una nueva probabilidad, no modificaría la clase, la temperatura o el intervalo, y no daría alertas oficiales ni recomendaciones sobre daños agrícolas o salud. El módulo determinista implementado en `frontend/src/features/multimodel/interpretation.ts` es el punto de referencia y la respuesta de respaldo.

Preguntas guiadas propuestas:

1. «¿Qué significan la probabilidad y la temperatura estimada?»
2. «¿Por qué coinciden o discrepan los modelos?»
3. «¿Cómo se interpreta el intervalo empírico?»
4. «¿Qué aportes del cálculo explican más cada salida?»
5. «¿Qué limitaciones tiene esta consulta histórica?»

## Arquitectura propuesta, pendiente de autorización

`React → FastAPI /api/v2/assistant/explain → respuesta V2 existente + contexto documental aprobado → Gemini → validación Pydantic → React`.

El backend generaría primero la respuesta V2 normal. Enviaría al proveedor únicamente campos numéricos y textos técnicos necesarios: fecha histórica, probabilidad, clase, mínima e intervalo, estado de concordancia, aportes XAI seleccionados y limitaciones. No enviaría CSV completo, datos de usuarios, historial de chat libre ni métricas del test fila por fila. El frontend nunca recibiría la clave; el secreto residiría en una variable de entorno del backend. Desactivar el módulo no afectaría ninguna ruta V1/V2 actual.

Contrato tentativo de entrada: `question_id` de una enumeración cerrada y el identificador de una respuesta V2 recién calculada o sus campos validados. Contrato de salida: `answer`, `evidence_fields`, `limitations`, `provider_status` (`gemini` o `fallback`) y `model_version`. Se pediría JSON estructurado y FastAPI verificaría que las cifras citadas coincidan con la respuesta original, que no aparezcan afirmaciones de operación en tiempo real ni nuevos valores de riesgo. Una respuesta que falle validación se descartaría y se usaría el texto determinista.

## Seguridad, límites y disponibilidad

- Clave exclusivamente en backend/secret manager; no en `VITE_*`, Git, respuestas HTTP ni logs.
- Preguntas guiadas y contexto acotado; ninguna instrucción llegada de fuentes externas debe poder cambiar los resultados ni la política de respuesta.
- Límite de solicitudes por usuario/IP, timeout corto, límite de tokens, reintento limitado para 429/503 y control de gasto. Si Gemini no responde, FastAPI devuelve la interpretación determinista.
- No almacenar conversaciones por defecto. Registrar solo estado, latencia y versión del proveedor, sin prompts completos ni clave.
- La disponibilidad gratuita depende del modelo, proyecto, región y cuota activa; comprobarla en AI Studio antes de implementar o desplegar. No se asume cuota gratuita estable.
- La modalidad gratuita permite a Google usar entradas y salidas para mejorar sus servicios y puede implicar revisión humana. Por ello, si se usa, no se le enviarán datos personales, sensibles o confidenciales. Debe informarse al usuario cuando una explicación se procese externamente.

## Evaluación antes de incorporarlo

Preparar casos de concordancia, discrepancia, ausencia de observación, valores imputados, intervalos que cruzan 0 °C, respuesta 429/503 y texto mal formado. Exigir que no cambie ningún número ni predicción, que cada afirmación cite campos de la respuesta y que el respaldo funcione sin credencial. El chatbot abierto se descarta para esta entrega: aporta poca evidencia científica adicional y multiplica preguntas fuera del alcance del modelo.

**Decisión recomendada:** conservar la versión determinista como función principal. Un asistente Gemini puede añadirse después, solo si una prueba con preguntas guiadas demuestra mejor comprensión sin introducir errores. Requiere autorización expresa antes de implementarse.

## Fuentes consultadas (29-11-2026)

- [Precios y nivel gratuito de Gemini API](https://ai.google.dev/gemini-api/docs/pricing).
- [Límites de frecuencia; consultar cuota activa por proyecto](https://ai.google.dev/gemini-api/docs/rate-limits).
- [Salidas estructuradas y necesidad de validar valores en la aplicación](https://ai.google.dev/gemini-api/docs/structured-output).
- [Gestión de claves API](https://ai.google.dev/gemini-api/docs/api-key).
- [Condiciones de uso de servicios gratuitos y datos enviados](https://ai.google.dev/gemini-api/terms).
