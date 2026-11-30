"""Base breve y auditable para educación y prevención ante bajas temperaturas."""
from __future__ import annotations

OFFICIAL_SOURCES = [
    {
        "institution": "MINSA",
        "title": "Bajas temperaturas: medidas preventivas",
        "url": "https://www.gob.pe/68966-que-son-las-bajas-temperaturas-medidas-preventivas",
        "scope": "Abrigo, grupos vulnerables, vacunación y consulta de la Línea 113.",
    },
    {
        "institution": "INDECI",
        "title": "Preparados ante bajas temperaturas",
        "url": "https://www.gob.pe/institucion/indeci/campa%C3%B1as/96908-preparados-ante-bajas-temperaturas",
        "scope": "Preparación familiar, acondicionamiento de vivienda, animales y seguimiento de avisos oficiales.",
    },
    {
        "institution": "CENEPRED",
        "title": "Escenario por heladas y friajes 2025–2027",
        "url": "https://www.gob.pe/institucion/cenepred/campa%C3%B1as/67666-escenario-por-heladas-y-friajes-en-el-marco-del-plan-multisectorial-2025-2027",
        "scope": "Riesgo para población y medios de vida, principalmente agricultura y ganadería.",
    },
    {
        "institution": "MIDAGRI – AGRO RURAL",
        "title": "Acciones frente a las bajas temperaturas",
        "url": "https://www.gob.pe/institucion/agrorural/noticias/1377978-midagri-recomienda-acciones-para-contribuir-a-la-reduccion-de-impactos-frente-a-las-bajas-temperaturas",
        "scope": "Resguardo de ganado, conservación de forraje y prácticas preventivas para agricultura familiar.",
    },
    {
        "institution": "SENAMHI",
        "title": "Atlas de Heladas del Perú",
        "url": "https://idesep.senamhi.gob.pe/portalidesep/idesep_tema_atlas_helada.jsp",
        "scope": "Efectos agrometeorológicos dependientes de intensidad, duración y fase del cultivo.",
    },
]

SAFE_KNOWLEDGE = {
    "scope": "Información educativa general; no determina daños para un caso ni reemplaza avisos o asistencia profesional.",
    "potential_impacts": [
        "La exposición al frío puede afectar especialmente a niñas y niños, personas adultas mayores y personas con enfermedades crónicas.",
        "Una helada puede afectar cultivos, pero el efecto depende de la especie, su fase de desarrollo, la intensidad y la duración del frío.",
        "Los animales expuestos, en especial crías, hembras gestantes y animales debilitados, requieren resguardo, agua y alimento adecuados.",
        "Cuando una familia depende de agricultura o ganadería, una afectación productiva puede comprometer sus medios de vida; este sistema no calcula pérdidas.",
    ],
    "recommendations": [
        "Hogar y protección personal: usar ropa abrigadora, evitar exposición prolongada y acondicionar puertas, ventanas y techo para conservar calor.",
        "Personas vulnerables: prestar atención a niñas y niños, personas adultas mayores y personas con enfermedades crónicas; ante síntomas respiratorios, acudir a un establecimiento de salud o consultar la Línea 113.",
        "Animales: disponer de cobertizos, priorizar crías y animales vulnerables, y asegurar agua limpia y forraje conservado en un lugar seco.",
        "Agricultura: revisar avisos agrometeorológicos y solicitar orientación técnica local antes de aplicar medidas específicas a un cultivo.",
        "Información oficial: consultar avisos del SENAMHI y recomendaciones de INDECI y autoridades locales.",
    ],
    "sources": OFFICIAL_SOURCES,
}
