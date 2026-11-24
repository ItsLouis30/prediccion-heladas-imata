"""Descarga y verifica el CSV oficial SENAMHI usado por el proyecto.

Uso desde la raíz:
    python scripts/data/descargar_datos.py
    python scripts/data/descargar_datos.py --verificar

La escritura es atómica. Un archivo existente con hash distinto nunca se
sobrescribe automáticamente.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import urllib.request
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
DESTINATION = PROJECT / "data" / "raw" / "senamhi_estaciones.csv"
MANIFEST = PROJECT / "data" / "raw" / "senamhi_estaciones.manifest.json"
URL = (
    "https://repositorio.senamhi.gob.pe/bitstream/handle/20.500.12542/3635/"
    "Variables-meteorologicas-estaciones-autom%C3%A1ticas-intercambio-internacional_2024.csv"
    "?sequence=3&isAllowed=y"
)
CATALOG = (
    "https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-"
    "autom%C3%A1ticas-de-intercambio-internacional-servicio"
)
EXPECTED_BYTES = 50_474_012
EXPECTED_MD5 = "4ccb872ae29d0d5da8bea5cdf6751b83"
EXPECTED_SHA256 = "3d3e8a0a75e070d0b8111faf921be17140c3a0f9db2b4c25d72d99a15a950eab"


def hashes(path: Path) -> tuple[str, str]:
    md5 = hashlib.md5()
    sha256 = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            md5.update(block)
            sha256.update(block)
    return md5.hexdigest(), sha256.hexdigest()


def verify(path: Path) -> dict:
    if not path.is_file():
        raise FileNotFoundError(f"Falta el dataset: {path}")
    size = path.stat().st_size
    md5, sha256 = hashes(path)
    if size != EXPECTED_BYTES or md5 != EXPECTED_MD5 or sha256 != EXPECTED_SHA256:
        raise ValueError(
            "El archivo no coincide con la versión auditada de SENAMHI: "
            f"bytes={size}, md5={md5}, sha256={sha256}"
        )
    return {"bytes": size, "md5": md5, "sha256": sha256}


def download() -> None:
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    if DESTINATION.exists():
        verify(DESTINATION)
        print(f"Dataset ya presente y verificado: {DESTINATION}")
        return
    temporary = DESTINATION.with_suffix(".csv.part")
    if temporary.exists():
        temporary.unlink()
    request = urllib.request.Request(URL, headers={"User-Agent": "heladas-imata-academic/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=90) as response, temporary.open("wb") as target:
            while block := response.read(1024 * 1024):
                target.write(block)
        verify(temporary)
        os.replace(temporary, DESTINATION)
    finally:
        if temporary.exists():
            temporary.unlink()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--verificar", action="store_true", help="No descarga; comprueba el archivo local")
    args = parser.parse_args()
    if not args.verificar:
        download()
    identity = verify(DESTINATION)
    report = {
        "manifest_version": 1,
        "publisher": "Servicio Nacional de Meteorología e Hidrología del Perú (SENAMHI)",
        "dataset": "Variables meteorológicas de las estaciones automáticas de intercambio internacional",
        "catalog_url": CATALOG,
        "download_url": URL,
        "license": "Open Data Commons Attribution License (ODC-By), según la ficha del catálogo",
        "local_file": DESTINATION.relative_to(PROJECT).as_posix(),
        **identity,
    }
    MANIFEST.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
