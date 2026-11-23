"""Ejecuta solo notebooks pretest con un kernel nuevo por notebook.

Pase individual en orden inverso y pase en orden curricular. El 07 se excluye
por una lista explícita y jamás se abre con nbclient. Guarda salidas del pase
ordenado en los notebooks para revisión visual.
"""
from __future__ import annotations

import json
from pathlib import Path

import nbformat
from nbclient import NotebookClient

project = Path(__file__).resolve().parents[1]
names = ["01_definicion_problema.ipynb", "02_recoleccion_datos.ipynb",
         "03_preparacion_datos.ipynb", "04_division_cronologica.ipynb",
         "05_seleccion_entrenamiento.ipynb", "06_validacion_comparacion.ipynb",
         "08_interpretabilidad_pretest.ipynb"]
assert len(names) == 7 and all(not name.startswith("07_") for name in names)
records = []
for pass_name, sequence in (("individual_inverso", list(reversed(names))),
                            ("ordenado", names)):
    for name in sequence:
        path = project / "notebooks" / name
        notebook = nbformat.read(path, as_version=4)
        print(f"{pass_name}: {name} iniciando", flush=True)
        NotebookClient(notebook, timeout=180, startup_timeout=45,
                       kernel_name="heladas-imata",
                       resources={"metadata": {"path": str(project)}}).execute()
        code = [c for c in notebook.cells if c.cell_type == "code"]
        if any(c.execution_count is None for c in code):
            raise AssertionError(f"Celdas sin ejecutar: {name}")
        outputs = [o for c in code for o in c.outputs]
        if any(o.output_type == "error" for o in outputs):
            raise AssertionError(f"Salida de error: {name}")
        images = sum("image/png" in o.get("data", {}) for o in outputs)
        text = sum(bool(o.get("text", "")) or "text/plain" in o.get("data", {}) for o in outputs)
        record = {"pass": pass_name, "notebook": name, "code_cells": len(code),
                  "output_blocks": len(outputs), "image_png_outputs": images,
                  "text_outputs": text, "errors": 0}
        records.append(record)
        if pass_name == "ordenado":
            nbformat.write(notebook, path)
        print(f"{pass_name}: {name} OK; imágenes {images}, texto {text}", flush=True)

report = {"kernel": "heladas-imata", "records": records,
          "final_test_notebook_executed": False}
target = project / "reports" / "metrics" / "verificacion_jupyter.json"
target.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"Verificados {len(records)} recorridos de notebooks; 07 no ejecutado.", flush=True)
