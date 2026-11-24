"""Ejecuta el notebook final una sola vez mediante el kernel Jupyter local."""
from __future__ import annotations

import os
from pathlib import Path

import nbformat
from nbclient import NotebookClient

project = Path(__file__).resolve().parents[1]
path = project / "notebooks" / "07_evaluacion_final_PENDIENTE.ipynb"
opening = project / "reports" / "metrics" / "test_apertura.json"
if opening.exists():
    raise RuntimeError("Test ya abierto: prohibida una segunda ejecución")
if not os.environ.get("IMATA_SOURCE_CSV") and not (project / "data" / "raw" / "senamhi_estaciones.csv").exists():
    raise RuntimeError("Falta data/raw/senamhi_estaciones.csv; ejecutar scripts/data/descargar_datos.py")
notebook = nbformat.read(path, as_version=4)
codes = [cell for cell in notebook.cells if cell.cell_type == "code"]
if len(codes) != 4 or any(cell.execution_count is not None or cell.outputs for cell in codes):
    raise RuntimeError("Notebook 07 ya fue ejecutado o alterado")
print("Iniciando la única evaluación final con Jupyter", flush=True)
try:
    NotebookClient(notebook, timeout=300, startup_timeout=45,
                   kernel_name="heladas-imata",
                   resources={"metadata": {"path": str(project)}}).execute()
finally:
    # Preserva evidencia aun si aparece un error después de abrir el test.
    nbformat.write(notebook, path)
print("Notebook 07 ejecutado y guardado", flush=True)
