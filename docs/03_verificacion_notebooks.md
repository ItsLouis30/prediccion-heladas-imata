# Verificación final de notebooks antes de fase 2

> **Registro histórico pretest:** este documento conserva el estado anterior a la primera apertura. Los resultados de la fase 2 están en [04_evaluacion_final.md](04_evaluacion_final.md).

Fecha: 2026-11-23 (America/Lima). **Alcance:** notebooks 01–06 y 08, validación hasta 2022. El notebook 07 y las etiquetas de test 2023–2024-06 no se ejecutaron ni analizaron.

## Entorno y kernel

- Python 3.12.4. Se creó `.venv/` dentro del proyecto y se registró el kernelspec local `heladas-imata`, con ejecutable `.venv/Scripts/python.exe`. Los ocho notebooks declaran ese kernel en metadatos.
- Versiones comprobadas en el entorno usado: NumPy 1.26.4, pandas 3.0.1, scikit-learn 1.9.1, Matplotlib 3.10.9, ipykernel 7.2.0, nbclient 0.10.4.
- **Limitación de portabilidad del entorno actual:** `pip install -r requirements.txt` no pudo consultar PyPI por falta de resolución DNS. Para poder verificar aquí se habilitaron paquetes globales en `.venv` y se añadió un `.pth` **local e ignorado por Git** que apunta a la copia ya existente de scikit-learn en el workspace. No se copiaron datos ni se alteró el piloto. Una instalación limpia desde `requirements.txt` queda pendiente de comprobar cuando haya conexión; el README contiene los comandos normales para hacerlo.
- La instalación editable local falló inicialmente porque el nombre temporal del aislamiento contenía llaves que `setuptools` interpretó como variables; se resolvió estableciendo `TEMP` y `TMP` en `.venv/tmp` y se completó `pip install --no-deps --no-build-isolation -e .`. El paquete ya se importa desde las pruebas sin modificar `PYTHONPATH`.
- En el aislamiento de comandos, `KernelManager.start_kernel()` quedó esperando conexiones locales. El mismo diagnóstico fuera de ese aislamiento lanzó el kernel y recibió `ready`. La verificación real de Jupyter se ejecutó en ese contexto autorizado. Apareció una advertencia no fatal de ZMQ/Tornado sobre el event loop de Windows; ninguna celda falló.

## Ejecución real con Jupyter

El [script de verificación](../scripts/notebooks/verificar_jupyter.py) excluye `07_` mediante una lista explícita. Ejecutó cada notebook permitido con un **kernel nuevo** en dos recorridos: primero en orden inverso para comprobar independencia y luego 01–06, 08 en orden curricular. Guardó las salidas del segundo recorrido en los notebooks originales. [Registro estructurado](../reports/metrics/verificacion_jupyter.json): 14 recorridos, cero errores, todos los bloques de código con `execution_count` asignado.

| Notebook | Individual | Ordenado | Salidas visibles del pase ordenado |
|---|---|---|---|
| 01 Definición | Correcto | Correcto | Texto |
| 02 Recolección | Correcto | Correcto | Texto y 3 PNG |
| 03 Preparación | Correcto | Correcto | Texto y 1 PNG |
| 04 División | Correcto | Correcto | Conteos por fold |
| 05 Modelos | Correcto | Correcto | Probabilidades y baselines |
| 06 Validación | Correcto | Correcto | 24 filas, medias y 4 PNG |
| 08 Interpretabilidad | Correcto | Correcto | Coeficientes, ejemplos históricos y 1 PNG |

La inspección de gráficos confirmó distribución/faltantes y balance de clases, balanced accuracy por año, Brier, calibración, coeficientes y matriz de confusión. Se corrigió **solo el contraste del número** de la celda oscura de la matriz; no cambió ningún dato, modelo, característica, parámetro, umbral o división. Los PNG están en `reports/figures/` y embebidos como salidas visibles en los notebooks.

## Validación, pruebas y protección del test

- `scripts/verification/comparar_piloto.py` confirmó que las **24 filas** de `reports/metrics/validacion_por_fold.csv` coinciden exactamente con el CSV del piloto, diferencia máxima **0** bajo tolerancia `1e-10`. Logística: balanced accuracy media 0,847681; persistencia 0,788100; Brier logística 0,074005; climatología mensual 0,104201.
- `python -m unittest discover -s tests -v` dentro del `.venv` pasó **4/4** pruebas: orden y rezagos de las 12 X, ausencia de futura información en X, exclusión por cobertura y rechazo de fechas del test en la preparación pretest.
- `07_evaluacion_final_PENDIENTE.ipynb` conserva una sola celda de código que lanza `RuntimeError("TEST FINAL SELLADO...")`. Su `execution_count` es `null` y `outputs` está vacío. El script Jupyter no incluye ese archivo en ninguna secuencia.
- Los cargadores de fase 1 filtran `FECHA < 2023-01-01` antes de las agregaciones y verifican que toda fecha objetivo sea anterior al test. No se calcularon métricas ni distribuciones del periodo reservado.

## Decisión

**Listo para iniciar la fase 2 de evaluación retrospectiva cuando se autorice explícitamente**, con notebook pretest, métricas y pruebas reproducidos. Antes de afirmar pronóstico del día civil peruano o servicio operativo siguen pendientes la confirmación oficial de zona horaria y latencia de publicación; la etiqueta continúa definida como helada detectada en lecturas horarias. La instalación limpia de dependencias desde PyPI también debe comprobarse cuando exista conectividad, aunque el entorno local actual ejecuta correctamente toda la fase 1.

## Comprobación en otra computadora

Con Python 3.12 y conexión a internet, seguir `README.md` para crear `.venv`, instalar dependencias y ejecutar `python scripts/data/descargar_datos.py`. La ruta predeterminada es `data/raw/senamhi_estaciones.csv`; no se necesita otra carpeta del workspace. Abrir JupyterLab con `.venv/Scripts/python.exe -m jupyter lab`, seleccionar **Python (heladas Imata)** y ejecutar 01–06 y 08. El notebook 07 conserva la evidencia de la evaluación única ya realizada y no debe repetirse. `scripts/notebooks/verificar_jupyter.py` automatiza la verificación permitida si el entorno admite conexiones locales del kernel.
