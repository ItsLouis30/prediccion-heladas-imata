# Despliegue reproducible en Render

## Alcance

El repositorio queda preparado para desplegar Imata Multimodelo V2 como dos servicios administrados por un único Blueprint `render.yaml`:

- `imata-api`: servicio web Python/FastAPI.
- `prediccion-heladas-imata`: sitio estático Vite/React.

El despliegue no entrena modelos ni recalcula el test. Los dos `.joblib` y sus metadatos se cargan desde `models/`. Ridge conserva su denominación y nivel de evidencia experimental.

## Decisiones de arquitectura

Render ejecuta el backend con Python 3.12.4 y un único proceso Uvicorn que escucha en `0.0.0.0:$PORT`. El frontend se compila con Node 22.23.5 y se publica desde `frontend/dist`. La regla `/* -> /index.html` permite recargar directamente las rutas de React Router.

El Blueprint enlaza automáticamente:

- `VITE_API_BASE_URL` con la URL pública del backend mediante `RENDER_EXTERNAL_URL`.
- `IMATA_CORS_ORIGINS` con la URL pública del frontend.
- `GEMINI_API_KEY` como secreto solicitado durante la creación, nunca como valor del repositorio.

La comprobación `GET /api/v1/readiness` solo responde 200 cuando están cargados los dos modelos y existe la fuente histórica preparada. Render la usa como health check. `GET /api/v1/health` continúa disponible para el diagnóstico público detallado.

## Preparación verificable de los datos

El CSV nacional de 50,47 MB no se versiona ni se redistribuye dentro de Git. El repositorio sí contiene `data/processed/imata_senamhi.csv`, un derivado mínimo de 2 957 799 bytes con solo seis columnas y las 83 253 filas de IMATA, junto con su manifiesto de procedencia.

Durante el build, `scripts/data/preparar_render.py --solo-verificar` trabaja sin red y exige:

1. SHA-256 normalizado LF exacto `bed5115a…7a93`, estable entre Windows y Linux;
2. manifiesto enlazado al SHA-256 de la fuente nacional auditada;
3. columnas `ESTACION`, `FECHA`, `HORA`, `TEMP`, `HR` y `PP` en ese orden;
4. exclusivamente la estación `IMATA`;
5. 83 253 filas y cobertura 2015-01-01 a 2024-06-30.

Git almacena el CSV con saltos `LF` mediante `.gitattributes`. La verificación también reconoce la copia de trabajo `CRLF` generada en Windows, pero ambas deben producir el mismo hash normalizado y la misma estructura. Esto evita confundir una conversión de saltos de línea con una modificación de datos.

Se comprobó que el recorte produce exactamente las mismas 21 características, observación objetivo y predicciones logística/Ridge que la fuente completa para una consulta histórica pretest. La regeneración solo se realiza localmente desde el CSV nacional previamente verificado; Render no depende de la disponibilidad o velocidad del servidor SENAMHI.

## Procedimiento en Render

1. Publicar la rama `main` en un repositorio privado o público accesible desde Render.
2. En el Dashboard de Render, seleccionar **New > Blueprint** y conectar el repositorio.
3. Confirmar que Render detecta `render.yaml` en la raíz de `prediccion_heladas_imata`.
4. Introducir `GEMINI_API_KEY` cuando el Blueprint lo solicite. Si no se desea Gemini, crear el servicio y dejar la integración externa deshabilitada; el asistente determinista seguirá disponible.
5. Aplicar el Blueprint y esperar el build de ambos servicios.
6. No copiar la clave a variables `VITE_*`: todo valor Vite queda incorporado al JavaScript público durante el build.

No se requiere disco persistente. El recorte auditado sí debe permanecer en Git; el CSV nacional y `.env` deben continuar excluidos.

## Verificación posterior

Sustituir `<api>` y `<web>` por las URLs asignadas por Render:

1. `<api>/api/v1/readiness` responde `{"status":"ready"}`.
2. `<api>/api/v1/health` indica que la logística oficial está cargada y que los datos históricos están disponibles; `readiness` añade la comprobación de Ridge.
3. `<api>/docs` carga OpenAPI.
4. `<web>` carga el inicio sin errores CORS.
5. Una recarga directa en `<web>/laboratorio`, `<web>/historica`, `<web>/evaluacion` y `<web>/dataset` devuelve la SPA, no un 404.
6. Una simulación manual devuelve logística, Ridge, intervalo y XAI.
7. Una fecha histórica pretest devuelve las mismas salidas científicas que localmente.
8. Con Gemini habilitado, verificar una única consulta; sin él o ante fallo externo, confirmar el respaldo determinista.

Los controles principales de disponibilidad, CORS, consulta pretest y rutas SPA pueden automatizarse sin invocar Gemini:

```powershell
python scripts/verification/verificar_render.py `
  --api https://URL-API.onrender.com `
  --web https://URL-WEB.onrender.com
```

El plan gratuito puede suspender el servicio web por inactividad. La primera consulta posterior puede tener mayor latencia; esto es una limitación del alojamiento, no del pipeline científico.

## Verificación local previa al despliegue

El 29-11-2026 se comprobó en `main`:

- sintaxis YAML válida y campos de Blueprint compatibles con la especificación oficial;
- 12/12 pruebas científicas;
- 20/20 pruebas HTTP del backend, incluida la nueva disponibilidad estricta;
- 36/36 pruebas unitarias del frontend;
- typecheck y build de producción de Vite;
- dependencias Python consistentes mediante `pip check`;
- carga real de ambos modelos y una consulta histórica pretest usando el recorte de despliegue;
- smoke test completo contra Uvicorn y el build Vite locales: disponibilidad, CORS y rutas SPA correctas;
- probabilidad logística `0.9998097041200142` y estimación Ridge `-8.614838936718884 °C` para emisión 2022-08-15, iguales a las obtenidas con la fuente completa;
- hashes de los dos modelos sin cambios.

Estas comprobaciones no abrieron el test, no reentrenaron modelos y no realizaron llamadas a Gemini.

## Diagnóstico y reversión

- `readiness` 503: revisar en los logs la carga de modelos, hashes y preparación del CSV.
- Error de CORS: comprobar que `IMATA_CORS_ORIGINS` contiene la URL pública exacta del sitio, sin rutas ni barra final.
- Frontend sin conexión: confirmar que `VITE_API_BASE_URL` se resolvió a la URL pública HTTPS del backend y volver a desplegar el sitio si cambió.
- Fallo al verificar el recorte: confirmar que Git incluyó el CSV derivado y su manifiesto. No relajar hashes ni conteos ni sustituir el archivo durante el build.
- Fallo de Gemini: revisar únicamente el secreto y la cuota. La predicción y el asistente local no dependen de Gemini.

La reversión debe realizarse desde el historial de despliegues de Render o desplegando un commit anterior conocido. Nunca se reemplazan modelos ni datos para hacer pasar el health check.

## Referencias de plataforma

- [Despliegue de FastAPI en Render](https://render.com/docs/deploy-fastapi)
- [Especificación de Blueprints](https://render.com/docs/blueprint-spec)
- [Patrón híbrido: servicio web y sitio estático](https://render.com/tutorials/web-service-vs-static-site/the-hybrid-pattern)
- [Variables de entorno predeterminadas](https://render.com/docs/environment-variables)
- [Versión de Python](https://render.com/docs/python-version)
- [Variables y secretos](https://render.com/docs/configure-environment-variables)
