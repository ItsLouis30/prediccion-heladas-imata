"""Genera el artefacto académico ligero de la pestaña Dataset.

Las estadísticas exploratorias y etiquetas se limitan a 2015–2022. El periodo
reservado no se evalúa ni participa en distribuciones, correlaciones o selección.
La lectura posterior a 2022 se usa solo para describir cobertura y volumen bruto.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

PROJECT = Path(__file__).resolve().parents[2]
if str(PROJECT) not in sys.path:
    sys.path.insert(0, str(PROJECT))

from heladas_imata.config import FEATURES
from heladas_imata.features import aggregate_daily, build_examples
from heladas_imata.ridge_v2 import RIDGE_FEATURES
from scripts.data.descargar_datos import CATALOG, DESTINATION, URL, verify

OUTPUT = PROJECT / "frontend" / "src" / "lib" / "dataset-metadata.json"
PRETEST_END = 20221231

COLUMN_DICTIONARY = [
    ("ID", "Identificador del registro", "Identificador único publicado para la observación.", "entero", "—", "no_utilizada", "No aporta señal meteorológica."),
    ("ESTACION", "Estación", "Nombre de la estación meteorológica automática.", "texto", "—", "identificador", "Permite seleccionar IMATA."),
    ("FECHA", "Fecha", "Fecha civil de la observación en formato AAAAMMDD.", "entero", "fecha", "temporal", "Ordenamiento, agregación diaria y rezagos."),
    ("HORA", "Hora", "Hora de la lectura en formato HHMMSS.", "entero", "hora", "temporal", "Verifica cobertura y duplicados horarios."),
    ("LONGITUD", "Longitud", "Coordenada geográfica este-oeste de la estación.", "decimal", "grados", "referencia", "Describe la ubicación; no entra al modelo de una sola estación."),
    ("LATITUD", "Latitud", "Coordenada geográfica norte-sur de la estación.", "decimal", "grados", "referencia", "Describe la ubicación; no entra al modelo de una sola estación."),
    ("ALTITUD", "Altitud", "Elevación de la estación sobre el nivel del mar.", "decimal", "m s. n. m.", "referencia", "Es constante en Imata; no aporta variación predictiva."),
    ("TEMP", "Temperatura", "Temperatura del aire validada en la observación horaria.", "decimal", "°C", "construccion", "Construye mínimas, máxima, media, objetivo y variables derivadas."),
    ("HR", "Humedad relativa", "Humedad relativa del aire en la observación horaria.", "decimal", "%", "construccion", "Construye humedad media y variabilidad."),
    ("PP", "Precipitación", "Precipitación registrada para la observación.", "decimal", "mm", "construccion", "Construye acumulados diarios y móviles."),
    ("RED", "Red de observación", "Red básica internacional a la que pertenece la estación.", "texto", "—", "referencia", "Metadato; Imata pertenece a RBON."),
    ("DEPARTAMENTO", "Departamento", "Departamento donde se ubica la estación.", "texto", "—", "referencia", "Contexto geográfico, no predictor."),
    ("PROVINCIA", "Provincia", "Provincia donde se ubica la estación.", "texto", "—", "referencia", "Contexto geográfico, no predictor."),
    ("DISTRITO", "Distrito", "Distrito donde se ubica la estación.", "texto", "—", "referencia", "Contexto geográfico, no predictor."),
    ("UBIGEO", "Código UBIGEO", "Código oficial de la ubicación administrativa.", "decimal", "código", "referencia", "Identificador geográfico, no predictor."),
    ("FECHA_CORTE", "Fecha de corte", "Fecha de actualización del archivo publicado.", "entero", "fecha", "referencia", "Control de versión; nunca se usa como predictor."),
]


def histogram(series: pd.Series, edges: list[float]) -> list[dict]:
    values = series.dropna().to_numpy(dtype=float)
    counts, bins = np.histogram(values, bins=np.asarray(edges, dtype=float))
    return [
        {"from": float(bins[i]), "to": float(bins[i + 1]), "count": int(counts[i]),
         "label": f"{bins[i]:g} a {bins[i + 1]:g}"}
        for i in range(len(counts))
    ]


def clean_records(frame: pd.DataFrame) -> list[dict]:
    normalized = frame.astype(object).where(pd.notna(frame), None)
    return [{key: (value.item() if isinstance(value, np.generic) else value)
             for key, value in row.items()} for row in normalized.to_dict("records")]


def main() -> None:
    identity = verify(DESTINATION)
    raw = pd.read_csv(DESTINATION, low_memory=False)
    imata = raw.loc[raw["ESTACION"].eq("IMATA")].copy()
    pretest = imata.loc[imata["FECHA"].le(PRETEST_END)].copy()
    examples = build_examples(pretest)
    daily = aggregate_daily(pretest)

    target_month = (examples.index + pd.Timedelta(days=1)).month
    monthly = (
        pd.DataFrame({"month": target_month, "frost": examples["y"].to_numpy()})
        .groupby("month")["frost"].agg(["sum", "count"]).reindex(range(1, 13))
    )
    month_names = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
    frost_month = [
        {"month": month_names[i - 1], "frost": int(row["sum"]), "total": int(row["count"]),
         "rate": round(float(row["sum"] / row["count"]), 4)}
        for i, row in monthly.iterrows()
    ]

    valid_daily = daily.loc[daily["valid"]]
    seasonal = valid_daily.assign(month=valid_daily.index.month).groupby("month")["tmin_t"].agg(
        median="median", q25=lambda x: x.quantile(.25), q75=lambda x: x.quantile(.75), count="count")
    seasonal_rows = [
        {"month": month_names[i - 1], "median": round(float(row["median"]), 3),
         "q25": round(float(row["q25"]), 3), "q75": round(float(row["q75"]), 3), "count": int(row["count"])}
        for i, row in seasonal.iterrows()
    ]

    correlations = examples[FEATURES].corr().round(4)
    missing = []
    for column in raw.columns:
        count = int(pretest[column].isna().sum())
        missing.append({"name": column, "missing": count, "percent": round(100 * count / len(pretest), 4)})

    rain = pretest["PP"].dropna()
    rain_categories = [
        {"label": "0 mm", "count": int(rain.eq(0).sum())},
        {"label": ">0 a 1 mm", "count": int(((rain > 0) & (rain <= 1)).sum())},
        {"label": ">1 a 5 mm", "count": int(((rain > 1) & (rain <= 5)).sum())},
        {"label": ">5 a 20 mm", "count": int(((rain > 5) & (rain <= 20)).sum())},
        {"label": ">20 mm", "count": int((rain > 20).sum())},
    ]

    sample = imata.loc[imata["FECHA"].eq(20150101)].head(12)
    station = imata.iloc[0]
    output = {
        "artifact": {
            "version": 1,
            "generatedFrom": "Fuente auditada; EDA y etiquetas limitados a 2015–2022",
            "sourceSha256": identity["sha256"],
            "reservedTestUsedForEda": False,
        },
        "source": {
            "name": "Variables meteorológicas de las estaciones automáticas de intercambio internacional",
            "publisher": "Servicio Nacional de Meteorología e Hidrología del Perú (SENAMHI)",
            "platform": "Plataforma Nacional de Datos Abiertos del Estado Peruano",
            "catalogUrl": CATALOG,
            "downloadUrl": URL,
            "senamhiUrl": "https://www.senamhi.gob.pe/?p=senamhi",
            "format": "CSV",
            "license": "Open Data Commons Attribution License (ODC-By)",
            "frequency": "Horaria",
            "coverage": ["2015-01-01", "2024-06-30"],
            "fileCutoff": "2024-06-30",
            "stations": sorted(raw["ESTACION"].unique().tolist()),
            "station": {
                "name": "Imata", "network": str(station["RED"]),
                "longitude": float(station["LONGITUD"]), "latitude": float(station["LATITUD"]),
                "altitudeM": int(station["ALTITUD"]), "department": str(station["DEPARTAMENTO"]).title(),
                "province": str(station["PROVINCIA"]).title(),
                "district": str(station["DISTRITO"]).replace("_", " ").title(),
                "ubigeo": str(int(station["UBIGEO"])).zfill(6),
            },
        },
        "counts": {
            "originalRows": int(len(raw)), "originalColumns": int(len(raw.columns)),
            "originalStations": int(raw["ESTACION"].nunique()), "imataRows": int(len(imata)),
            "pretestHourlyRows": int(len(pretest)), "pretestObservedDays": int(pretest["FECHA"].nunique()),
            "pretestCalendarDays": int(len(daily)), "pretestValidDays": int(daily["valid"].sum()),
            "supervisedExamples": int(len(examples)), "totalEligibleExamples": 3260,
            "trainExamples": 2715, "testExamples": 545,
            "logisticFeatures": len(FEATURES), "ridgeFeatures": len(RIDGE_FEATURES),
            "trainingFrost": int(examples["y"].sum()), "trainingNoFrost": int((1 - examples["y"]).sum()),
            "pretestDuplicateStationHours": int(pretest.duplicated(["FECHA", "HORA"]).sum()),
        },
        "dictionary": [
            {"name": name, "label": label, "description": description, "type": dtype, "unit": unit,
             "role": role, "projectUse": use}
            for name, label, description, dtype, unit, role, use in COLUMN_DICTIONARY
        ],
        "sample": clean_records(sample),
        "eda": {
            "temperatureHistogram": histogram(pretest["TEMP"], [-25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30]),
            "humidityHistogram": histogram(pretest["HR"], list(range(0, 111, 10))),
            "rainCategories": rain_categories,
            "frostByTargetMonth": frost_month,
            "seasonalDailyMinimum": seasonal_rows,
            "missingPretest": missing,
            "correlationFeatures": FEATURES,
            "correlationMatrix": [[None if pd.isna(v) else float(v) for v in correlations.loc[row, FEATURES]] for row in FEATURES],
        },
        "periods": {
            "pretest": ["2015-01-01", "2022-12-31"],
            "validationYears": [2019, 2020, 2021, 2022],
            "finalTestTarget": ["2023-01-01", "2024-06-30"],
            "folds": [
                {"year": 2019, "train": 1304, "validation": 331},
                {"year": 2020, "train": 1635, "validation": 360},
                {"year": 2021, "train": 1995, "validation": 356},
                {"year": 2022, "train": 2351, "validation": 364},
            ],
        },
    }
    OUTPUT.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": OUTPUT.relative_to(PROJECT).as_posix(), "counts": output["counts"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
