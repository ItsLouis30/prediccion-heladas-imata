# Datos locales

# Datos del proyecto

La ruta normal es `data/raw/senamhi_estaciones.csv`. El archivo completo ocupa 50.474.012 bytes y se excluye de Git por tamaño, pero se obtiene sin depender de otras carpetas:

```powershell
python scripts/data/descargar_datos.py
```

El script descarga desde el repositorio institucional de SENAMHI, escribe primero un archivo temporal, comprueba tamaño, MD5 y SHA-256 y solo después lo mueve a `data/raw/`. `--verificar` comprueba la copia local sin descargar. El manifiesto local registra fecha, URLs, licencia e identidad del archivo.

Fuente: Servicio Nacional de Meteorología e Hidrología del Perú, *Variables meteorológicas de las estaciones automáticas de intercambio internacional*, licencia Open Data Commons Attribution según la [ficha oficial](https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio).

`interim/` y `processed/` quedan reservadas para transformaciones futuras. El pipeline actual agrega el CSV en memoria y no necesita materializar tablas intermedias. `IMATA_SOURCE_CSV` se conserva únicamente como sobreescritura opcional para pruebas; la reproducción normal usa la ruta local anterior.
