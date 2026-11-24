"""Comprueba celdas Python pretest sin depender de un kernel Jupyter.

No sustituye la revisión visual interactiva. El notebook 07 se omite siempre.
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import nbformat

root = Path(__file__).resolve().parents[2]
verified = []
for path in sorted((root / "notebooks").glob("*.ipynb")):
    if path.name.startswith("07_"):
        print(f"{path.name}: TEST SELLADO, NO EJECUTADO", flush=True)
        continue
    print(f"{path.name}: iniciando", flush=True)
    namespace = {"__name__": "__main__"}
    notebook = nbformat.read(path, as_version=4)
    for number, cell in enumerate(notebook.cells, 1):
        if cell.cell_type == "code":
            exec(compile(cell.source, f"{path.name}:celda{number}", "exec"), namespace)
    verified.append(path.name)
    print(f"{path.name}: OK", flush=True)

result = {"verified_pretest_notebooks": verified,
          "final_test_notebook_executed": False,
          "method": "sequential code cells in one Python process per notebook; no Jupyter kernel"}
(root / "reports" / "metrics" / "verificacion_notebooks.json").write_text(
    json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
