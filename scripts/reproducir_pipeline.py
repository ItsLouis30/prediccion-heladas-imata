"""Orquesta la reproducción segura hasta el modelo entrenado.

No ejecuta el notebook 07, no lee etiquetas del test para recalcular métricas y
no reemplaza el modelo definitivo. Verifica los resultados finales ya guardados.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]


def run(*arguments: str) -> None:
    command = [sys.executable, *arguments]
    print(f"\n> {' '.join(command)}", flush=True)
    subprocess.run(command, cwd=PROJECT, check=True)


def main() -> None:
    run("scripts/data/descargar_datos.py")
    run("-m", "unittest", "discover", "-s", "tests", "-v")
    run("scripts/training/reproducir_validacion.py")
    run("scripts/verification/comparar_piloto.py")
    run("scripts/training/reproducir_modelo.py")
    run("scripts/verification/verificar_final_guardado.py")
    print(
        "\nReproducción completada sin reabrir el test. "
        "Modelo reproducido: models/reproduccion/logistica_imata_v1_reproducida.joblib"
    )


if __name__ == "__main__":
    main()
