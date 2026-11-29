"""Sondea metadatos HTTP de fuentes oficiales sin descargar observaciones."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from urllib.parse import urlparse

import httpx

from scripts.data.descargar_datos import URL as REPOSITORY_CSV
from heladas_imata.config import PROJECT


SOURCES = {
    "repositorio_csv_2024": REPOSITORY_CSV,
    "catalogo_csv": "https://www.datosabiertos.gob.pe/sites/default/files/Variables%20Meteorologicas%20de%20las%20Estaciones%20autom%C3%A1ticas%20de%20intercambio%20internacional%20-%20%5BServicio%20Nacional%20de%20Meteorolog%C3%ADa%20e%20Hidrolog%C3%ADa%20del%20Per%C3%BA%20-%20SENAMHI%5D_0.csv",
    "catalogo_ficha": "https://www.datosabiertos.gob.pe/dataset/variables-meteorologicas-de-las-estaciones-autom%C3%A1ticas-de-intercambio-internacional-servicio",
}


def main() -> None:
    rows = []
    with httpx.Client(timeout=12.0, follow_redirects=True,
                      headers={"User-Agent": "imata-v3-academic-source-probe/1.0"}) as client:
        for name, url in SOURCES.items():
            row = {"name": name, "url": url, "method": "HEAD", "data_body_read": False}
            try:
                response = client.head(url)
                row.update({"http_status": response.status_code,
                            "final_host": urlparse(str(response.url)).hostname,
                            "content_length": response.headers.get("content-length"),
                            "last_modified": response.headers.get("last-modified"),
                            "etag": response.headers.get("etag")})
            except httpx.HTTPError as exc:
                row["error_type"] = type(exc).__name__
            rows.append(row)
    report = {"checked_at_utc": datetime.now(timezone.utc).isoformat(),
              "scope": "HTTP metadata only; no rows or labels downloaded", "sources": rows}
    destination = PROJECT / "reports" / "experiments" / "multimodel_v3" / "source_probe.json"
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
