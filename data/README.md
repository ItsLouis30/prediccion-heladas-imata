# Datos del proyecto

La ruta normal es `data/raw/senamhi_estaciones.csv`. El archivo completo ocupa 50.474.012 bytes y se excluye de Git por tamaño, pero se obtiene sin depender de otras carpetas:

```powershell
python scripts/data/descargar_datos.py
```

El script descarga desde el repositorio institucional de SENAMHI, escribe primero un archivo temporal, comprueba tamaño, MD5 y SHA-256 y solo después lo mueve a `data/raw/`. `--verificar` comprueba la copia local sin descargar. El manifiesto local registra fecha, URLs, licencia e identidad del archivo.

Fuente: Servicio Nacional de Meteorología e Hidrología del Perú, *Variables meteorológicas de las estaciones automáticas de intercambio internacional*, licencia Open Data Commons Attribution según la [ficha oficial](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio).

La reproducción científica normal agrega el CSV completo en memoria. Para despliegue, `scripts/data/preparar_render.py` verifica primero esa misma fuente y materializa en `data/processed/imata_senamhi.csv` únicamente las 83 253 filas de IMATA y seis columnas requeridas por la API. También genera un manifiesto con los hashes de entrada y salida. Ambos archivos procesados se ignoran en Git y pueden reconstruirse; no sustituyen al original científico.

`IMATA_SOURCE_CSV` permite que el backend lea el recorte de despliegue o una fuente explícita durante pruebas. El Blueprint de Render establece `data/processed/imata_senamhi.csv`; la reproducción local conserva por defecto `data/raw/senamhi_estaciones.csv`. `interim/` continúa reservado para transformaciones temporales.
