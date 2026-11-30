# Verificación real del Asistente Imata con Gemini

**Fecha:** 29-11-2026 (America/Lima). **Rama:** `experiment/imata-multimodel-v2`.

## Configuración y alcance

El backend carga `GEMINI_API_KEY` e `IMATA_GEMINI_MODEL` del `.env` de la raíz mediante `python-dotenv`, sin sobrescribir valores ya definidos en el entorno del proceso. Se comprobó que la clave está presente **sin imprimirla ni registrar su longitud o prefijo**. `.env` está excluido por `.gitignore` y no está versionado. El modelo local configurado era `gemini-3.8-flash`.

Las pruebas utilizaron `/api/v2/assistant` con 21 características **manuales sintéticas**, sin consultar el CSV SENAMHI ni el test histórico. El endpoint calculó primero las salidas de los dos pipelines locales. Solo un resumen acotado de sus resultados, limitaciones, XAI y la pregunta se envió al proveedor. El script reproducible es `python -m scripts.verification.verificar_gemini_real`; imprime respuestas y tiempos, nunca credenciales. Ejecutarlo implica llamadas externas y puede consumir cuota.

## Resultados observados

| Comprobación | Resultado | Latencia observada |
|---|---|---:|
| Carga de `.env` | Clave detectada; modelo `gemini-3.8-flash` | Local |
| API de metadatos de `gemini-3.8-flash` | HTTP 200: clave y nombre de modelo aceptados | 1,39 s |
| Generación mínima con `gemini-3.8-flash` | HTTP 503 `UNAVAILABLE` en un intento; otros intentos agotaron 8 s | 1,98 s; hasta 8,66 s |
| `/api/v2/assistant` con 3.8, interpretación | HTTP 200, `provider_status=fallback` | 36,840 s |
| `/api/v2/assistant` con 3.8, pregunta de chat | HTTP 200, `provider_status=fallback` | 8,816 s |
| Generación mínima con `gemini-3.5-flash-lite` | HTTP 200, una respuesta | 1,97 s |
| `/api/v2/assistant` con Flash-Lite, interpretación y recomendaciones | HTTP 200, `provider_status=gemini` | 5,401 s |
| `/api/v2/assistant` con Flash-Lite, segundo turno con historial | HTTP 200, `provider_status=gemini` | 3,589 s |
| Respaldo con clave vacía solo durante la prueba | HTTP 200, `provider_status=fallback` | 0,012 s |

La primera prueba Flash-Lite se realizó con una **sobreescritura temporal del proceso** (`IMATA_GEMINI_MODEL=gemini-3.5-flash-lite`). Tras comprobarla, se cambió **solo la línea del modelo** en el `.env` local; la línea de la clave quedó intacta. Una nueva prueba sin sobreescritura obtuvo `provider_status=gemini` en dos turnos: **5,507 s** para interpretación y recomendaciones, y **3,937 s** para la pregunta de chat con historial. El respaldo respondió en **0,011 s**. La primera respuesta real interpretó la alta probabilidad de helada y la concordancia entre modelos. Recomendó revisar probabilidad, contribuciones XAI, intervalo y límites. El segundo turno trató intervalo y valores imputados y devolvió tres recomendaciones. El historial aceptado se transmite como preguntas recientes del usuario; las respuestas anteriores del asistente no se envían al proveedor, por lo que la continuidad conversacional es limitada. Las respuestas se validaron contra el esquema `answer`, `recommendations` y `evidence_fields`; las cifras científicas permanecieron en la API de modelos.

El respaldo produjo una interpretación contextual de la simulación manual y, ante una pregunta sobre incertidumbre, explicó el intervalo empírico y que su cobertura futura no está garantizada. El fallback por fallo del proveedor también se observó con 3.8. El modelo configurado localmente, `gemini-3.5-flash-lite`, sí produjo respuestas aceptadas; la integración conserva el respaldo local cuando el proveedor no está disponible o su salida incumple el contrato.

### Reverificación tras la restauración XAI

Se amplió el contexto seguro con los valores meteorológicos usados, aportes favorables y desfavorables de logística y aportes de calentamiento y enfriamiento de Ridge. El informe inicial generado solo se acepta si incluye: modo histórico o simulación manual, probabilidad en porcentaje, estimación Ridge, extremos del intervalo, al menos un aporte logístico en log-odds y uno de Ridge en °C. Las cifras ajenas al contexto y las expresiones prohibidas activan el respaldo determinista. Los campos de evidencia incompatibles con el caso, como `observation` en una simulación manual, se eliminan antes de responder.

La llamada auténtica final con 21 entradas manuales obtuvo `provider_status=gemini` en dos turnos, con latencias de **5,349 s** y **3,666 s**. La primera respuesta identificó explícitamente la simulación manual, comunicó **99,86 %**, una estimación Ridge de **−6,196 °C**, intervalo **[−8,814; −3,578] °C**, valores meteorológicos concretos y aportes reales de ambos modelos. Una ejecución forzada sin clave confirmó el respaldo determinista en **0,011 s**. Ninguna llamada consultó el CSV ni el test histórico.

## Hallazgos técnicos

1. Antes de esta corrección, el backend solo leía variables del proceso; no cargaba `.env`.
2. El SDK instalado (`google-genai==2.11.0`) rechaza `automatic_continuation` en `interactions.create`. Ese argumento se retiró. El SDK queda configurado sin reintentos automáticos (`attempts=1`) y con 8 000 ms de timeout HTTP.
3. El límite solicitado al SDK **no garantizó un tiempo máximo de extremo a extremo**: una solicitud con 3.8 tardó 36,840 s antes del fallback. Puede incluir establecimiento de conexión u otras operaciones internas. No se debe anunciar un SLA de 8 s.
4. La respuesta Gemini es explicativa, no cambia probabilidad, temperatura, intervalo ni XAI. El prompt y la validación exigen evidencia concreta, mantienen el nombre Ridge y rechazan cifras no sustentadas, causalidad, daños, niveles de peligro y afirmaciones operativas. La salida generativa no sustituye las tarjetas ni la XAI determinista.

## Estado y reproducción

El `.env` local quedó configurado con `IMATA_GEMINI_MODEL=gemini-3.5-flash-lite`; reiniciar cualquier proceso de backend que estuviera abierto antes del cambio. En despliegue, configurar esa variable **solo en el backend**. La clave permanece en `.env` local o en las variables secretas del despliegue; nunca en `VITE_*`, Git, capturas ni documentación. La disponibilidad, cuota y latencia pueden cambiar. El modelo `gemini-3.8-flash` figura en la [lista oficial de modelos](https://ai.google.dev/gemini-api/docs/models), pero su presencia en la lista y un GET 200 no garantizan generación disponible para esta clave en cada momento.

Después de los cambios, las pruebas científicas y HTTP pasaron **32/32**; las pruebas frontend pasaron **35/35** y Playwright pasó **8/8** en escritorio y móvil contra FastAPI real. Se conservaron capturas nuevas del laboratorio con ambos gráficos XAI completos. La clave no aparece en el diff y `.env` no está seguido por Git. No se reentrenó ni evaluó ningún modelo científico.

### Verificación focal del refinamiento ciudadano

Tras ampliar el contrato a `answer`, `potential_consequences`, `recommendations`, `sources` y `evidence_fields`, se ejecutó nuevamente el script con las mismas entradas sintéticas. El modelo configurado fue `gemini-3.5-flash-lite`:

| Caso | Estado | Latencia |
|---|---|---:|
| Interpretación inicial | HTTP 200, `fallback` por no superar todas las validaciones de salida | 6,030 s |
| Pregunta contextual sobre intervalo e imputación | HTTP 200, `gemini` | 4,159 s |
| Proveedor deshabilitado durante la prueba | HTTP 200, `fallback` | 0,011 s |

La respuesta aceptada de Gemini incluyó la probabilidad, la estimación y el intervalo reales, valores meteorológicos concretos, aportes de ambos modelos, consecuencias expresadas como posibilidades y recomendaciones por categoría. El primer caso demuestra que una respuesta del proveedor puede ser rechazada aun cuando el servicio externo responda; el respaldo preservó las cifras calculadas y utilizó la base oficial. Esta mezcla es el comportamiento de seguridad esperado, no una disponibilidad garantizada del proveedor. Ningún caso leyó el CSV ni el test histórico.

### Diagnóstico focal de la orientación ciudadana

No había un backend escuchando en el puerto 8000 al iniciar el diagnóstico, por lo que no fue posible recuperar los logs del proceso utilizado en la revisión manual. El `.env` sí contenía una clave y `gemini-3.5-flash-lite`, comprobado sin mostrar el secreto. El frontend mantenía el informe automático cinco minutos por contexto y el cliente abandonaba a los quince segundos, mientras ejecuciones anteriores demostraron que el SDK podía exceder ese límite. Esas condiciones explican una respuesta anterior en caché o el mensaje de conexión, pero no permiten afirmar retrospectivamente cuál de ambas ocurrió.

Se añadió registro seguro del motivo de fallback (`provider_timeout`, `provider_quota`, `provider_auth_or_permission`, `provider_unavailable`, `response_validation` o `provider_error`) y una espera máxima de diez segundos alrededor de la llamada externa. El frontend invalida la clave de caché anterior, evita refetch por foco/reconexión y muestra `Gemini` únicamente para `provider_status=gemini`.

Una única consulta real controlada preguntó «¿Cómo podrían protegerse las familias del frío?». Respondió HTTP 200 con `provider_status=gemini`, modelo `gemini-3.5-flash-lite` y latencia de **5,208 s**. Utilizó la base oficial y propuso medidas concretas de hogar y población vulnerable. No hubo evidencia de cuota 429, autenticación, permisos, sobrecarga o timeout en esa llamada. Las recomendaciones de preguntas educativas se filtran por tema mediante la base controlada para evitar categorías irrelevantes. No se consultó el CSV ni el test histórico.
