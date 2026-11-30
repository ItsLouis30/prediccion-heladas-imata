"""Prepara o verifica el recorte de Imata usado en el despliegue.

Render verifica el recorte versionado y no depende de la disponibilidad del
servidor SENAMHI durante cada build. La regeneración local sigue partiendo del
CSV oficial completo, cuya identidad se comprueba antes de extraer las filas.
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

from scripts.data.descargar_datos import (
    DESTINATION as SOURCE,
    EXPECTED_SHA256 as EXPECTED_SOURCE_SHA256,
    download,
    verify,
)

OUTPUT = PROJECT / "data" / "processed" / "imata_senamhi.csv"
MANIFEST = OUTPUT.with_suffix(".manifest.json")
COLUMNS = ["ESTACION", "FECHA", "HORA", "TEMP", "HR", "PP"]
EXPECTED_ROWS = 83_253
EXPECTED_FIRST_DATE = 20150101
EXPECTED_LAST_DATE = 20240630
EXPECTED_OUTPUT_VARIANTS = {
    # Git/Render: LF canónico.
    "bed5115a52817f3340766d95af1b65c72558b8c91931bff637433e107c5e7a93": 2_874_545,
    # Copia de trabajo generada por pandas en Windows: CRLF.
    "ec70ebca18822f2b067e1006e1dcca112c0050e03a1c78f1f41f81201171932a": 2_957_799,
}
EXPECTED_NORMALIZED_LF_SHA256 = "bed5115a52817f3340766d95af1b65c72558b8c91931bff637433e107c5e7a93"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def normalized_lf_sha256(path: Path) -> str:
    """Hash textual estable ante la conversión CRLF↔LF de Git."""
    digest = hashlib.sha256()
    with path.open("r", encoding="utf-8", newline=None) as handle:
        for line in handle:
            digest.update(line.encode("utf-8"))
    return digest.hexdigest()


def verify_output() -> dict:
    """Verifica identidad, manifiesto y estructura sin acceder a la red."""
    if not OUTPUT.is_file() or not MANIFEST.is_file():
        raise FileNotFoundError("Falta el recorte versionado o su manifiesto")
    report = json.loads(MANIFEST.read_text(encoding="utf-8"))
    actual_hash = sha256(OUTPUT)
    actual_bytes = OUTPUT.stat().st_size
    if EXPECTED_OUTPUT_VARIANTS.get(actual_hash) != actual_bytes:
        raise ValueError(
            "El recorte de despliegue no coincide con el artefacto auditado: "
            f"bytes={actual_bytes}, sha256={actual_hash}"
        )
    normalized_hash = normalized_lf_sha256(OUTPUT)
    if normalized_hash != EXPECTED_NORMALIZED_LF_SHA256:
        raise ValueError(f"El contenido normalizado del recorte cambió: sha256={normalized_hash}")
    expected_manifest = {
        "source_sha256": EXPECTED_SOURCE_SHA256,
        "normalized_lf_sha256": EXPECTED_NORMALIZED_LF_SHA256,
        "output_file": OUTPUT.relative_to(PROJECT).as_posix(),
        "columns": COLUMNS,
        "station": "IMATA",
        "rows": EXPECTED_ROWS,
        "first_date": str(EXPECTED_FIRST_DATE),
        "last_date": str(EXPECTED_LAST_DATE),
    }
    for key, expected in expected_manifest.items():
        if report.get(key) != expected:
            raise ValueError(f"Manifiesto incompatible en {key}: {report.get(key)!r} != {expected!r}")

    rows = 0
    minimum_date: int | None = None
    maximum_date: int | None = None
    for chunk in pd.read_csv(OUTPUT, chunksize=50_000, low_memory=False):
        if chunk.columns.tolist() != COLUMNS:
            raise ValueError(f"Columnas de despliegue incompatibles: {chunk.columns.tolist()}")
        if not chunk["ESTACION"].eq("IMATA").all():
            raise ValueError("El recorte contiene estaciones distintas de IMATA")
        rows += len(chunk)
        chunk_min, chunk_max = int(chunk["FECHA"].min()), int(chunk["FECHA"].max())
        minimum_date = chunk_min if minimum_date is None else min(minimum_date, chunk_min)
        maximum_date = chunk_max if maximum_date is None else max(maximum_date, chunk_max)
    if (rows, minimum_date, maximum_date) != (EXPECTED_ROWS, EXPECTED_FIRST_DATE, EXPECTED_LAST_DATE):
        raise ValueError(
            "Estructura del recorte incompatible: "
            f"rows={rows}, first={minimum_date}, last={maximum_date}"
        )
    return {
        **report,
        "checkout_output_sha256": actual_hash,
        "checkout_bytes": actual_bytes,
        "normalized_lf_sha256": normalized_hash,
    }


def prepare() -> dict:
    """Regenera el recorte a partir del CSV nacional verificado."""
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
        "normalized_lf_sha256": normalized_lf_sha256(OUTPUT),
        "newline_note": "El hash normalizado identifica el contenido independientemente de CRLF o LF.",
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
        "--solo-verificar",
        action="store_true",
        help="Valida el recorte versionado sin descargar ni regenerar datos.",
    )
    parser.add_argument(
        "--eliminar-fuente",
        action="store_true",
        help="Elimina del artefacto de build el CSV completo después de verificar y extraer Imata.",
    )
    args = parser.parse_args()
    report = verify_output() if args.solo_verificar else prepare()
    if args.eliminar_fuente and SOURCE.is_file():
        verify(SOURCE)
        SOURCE.unlink()
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
