"""Smoke test no destructivo para un despliegue de Imata en Render.

No llama a Gemini, no entrena y usa únicamente una fecha histórica pretest.
"""
from __future__ import annotations

import argparse
import json
import urllib.error
import urllib.request
from urllib.parse import urlparse


def base_url(value: str) -> str:
    normalized = value.rstrip("/")
    parsed = urlparse(normalized)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path:
        raise argparse.ArgumentTypeError("Se exige una URL base HTTP(S), sin ruta ni barra final")
    return normalized


def request(url: str, *, method: str = "GET", payload: dict | None = None,
            headers: dict[str, str] | None = None) -> tuple[int, bytes, dict[str, str]]:
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    merged = {"User-Agent": "imata-render-verification/1.0", **(headers or {})}
    if body is not None:
        merged["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=body, headers=merged, method=method)
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            return response.status, response.read(), dict(response.headers)
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read(), dict(exc.headers)


def expect(condition: bool, message: str) -> None:
    if not condition:
        raise RuntimeError(message)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api", required=True, type=base_url, help="URL pública del backend")
    parser.add_argument("--web", required=True, type=base_url, help="URL pública del frontend")
    args = parser.parse_args()

    status, body, _ = request(f"{args.api}/api/v1/readiness")
    expect(status == 200 and json.loads(body)["status"] == "ready", "Readiness no disponible")

    status, body, _ = request(f"{args.api}/api/v1/health")
    health = json.loads(body)
    expect(status == 200 and health["model_loaded"] and health["historical_data_available"],
           "Health incompleto")

    status, body, _ = request(
        f"{args.api}/api/v2/multimodel/historical",
        method="POST",
        payload={"station": "IMATA", "emission_date": "2022-08-15"},
    )
    historical = json.loads(body)
    expect(status == 200 and historical["target_date"] == "2022-08-16",
           "Consulta histórica pretest falló")

    status, _, cors_headers = request(
        f"{args.api}/api/v1/health",
        method="OPTIONS",
        headers={
            "Origin": args.web,
            "Access-Control-Request-Method": "GET",
        },
    )
    allow_origin = next((value for key, value in cors_headers.items()
                         if key.lower() == "access-control-allow-origin"), None)
    expect(status == 200 and allow_origin == args.web, "CORS no autoriza el frontend público")

    for path in ("/", "/historica", "/laboratorio", "/evaluacion", "/dataset"):
        status, page, _ = request(f"{args.web}{path}")
        expect(status == 200 and b'<div id="root">' in page,
               f"La ruta SPA {path} no devolvió index.html")

    print(json.dumps({
        "status": "ok",
        "api": args.api,
        "web": args.web,
        "model_version": health["model_version"],
        "historical_target": historical["target_date"],
        "gemini_called": False,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
