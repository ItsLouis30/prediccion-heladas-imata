"""Prepara un recorte verificable de Imata para el artefacto de despliegue.

Primero obtiene y verifica byte a byte el CSV oficial auditado. Después conserva
solo las columnas que usa la API y las filas de la estación IMATA. El recorte no
reemplaza al original científico: es una optimización de lectura para producción.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from pathlib import Path

import pandas as pd

PROJECT = Path(__file__).resolve().parents[2]
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from scripts.data.descargar_datos import DESTINATION as SOURCE, download, verify

OUTPUT = PROJECT / "data" / "processed" / "imata_senamhi.csv"
MANIFEST = OUTPUT.with_suffix(".manifest.json")
COLUMNS = ["ESTACION", "FECHA", "HORA", "TEMP", "HR", "PP"]
EXPECTED_ROWS = 83_253
EXPECTED_FIRST_DATE = 20150101
EXPECTED_LAST_DATE = 20240630


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def prepare() -> dict:
    download()
    source_identity = verify(SOURCE)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUTPUT.with_suffix(".csv.part")
    if temporary.exists():
        temporary.unlink()

    first_write = True
    rows = 0
    minimum_date: int | None = None
    maximum_date: int | None = None
    try:
        for chunk in pd.read_csv(SOURCE, usecols=COLUMNS, chunksize=50_000, low_memory=False):
            selected = chunk.loc[chunk["ESTACION"].eq("IMATA"), COLUMNS]
            if selected.empty:
                continue
            selected.to_csv(temporary, mode="w" if first_write else "a", header=first_write, index=False)
            first_write = False
            rows += len(selected)
            chunk_min, chunk_max = int(selected["FECHA"].min()), int(selected["FECHA"].max())
            minimum_date = chunk_min if minimum_date is None else min(minimum_date, chunk_min)
            maximum_date = chunk_max if maximum_date is None else max(maximum_date, chunk_max)

        if first_write or rows != EXPECTED_ROWS or minimum_date != EXPECTED_FIRST_DATE or maximum_date != EXPECTED_LAST_DATE:
            raise ValueError(
                "El recorte de Imata no coincide con la versión auditada: "
                f"rows={rows}, first={minimum_date}, last={maximum_date}"
            )
        os.replace(temporary, OUTPUT)
    finally:
        if temporary.exists():
            temporary.unlink()

    report = {
        "manifest_version": 1,
        "purpose": "Recorte de despliegue; no sustituye al CSV científico original",
        "source_file": SOURCE.relative_to(PROJECT).as_posix(),
        "source_sha256": source_identity["sha256"],
        "output_file": OUTPUT.relative_to(PROJECT).as_posix(),
        "output_sha256": sha256(OUTPUT),
        "columns": COLUMNS,
        "station": "IMATA",
        "rows": rows,
        "first_date": str(minimum_date),
        "last_date": str(maximum_date),
        "bytes": OUTPUT.stat().st_size,
    }
    MANIFEST.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--eliminar-fuente",
        action="store_true",
        help="Elimina del artefacto de build el CSV completo después de verificar y extraer Imata.",
    )
    args = parser.parse_args()
    report = prepare()
    if args.eliminar_fuente:
        verify(SOURCE)
        SOURCE.unlink()
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
