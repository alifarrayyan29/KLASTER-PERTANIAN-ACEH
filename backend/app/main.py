"""Titik masuk FastAPI (skeleton Tahap 0).

Tahap ini hanya menyediakan pemeriksaan kesehatan dan konfigurasi pusat.
API data, skema database, dan seed dikerjakan pada tahapnya sendiri.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import config, load_config

app = FastAPI(title=config.app_title)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/config")
def get_config() -> dict:
    cfg = load_config()
    return {
        "appTitle": cfg.app_title,
        "namaPenyusun": cfg.nama_penyusun,
        "ambangGuremPangan": {
            "rendahMax": cfg.ambang_gurem_pangan.rendah_max,
            "sedangMax": cfg.ambang_gurem_pangan.sedang_max,
        },
        "basemap": {
            "url": cfg.basemap.url,
            "attribution": cfg.basemap.attribution,
        },
    }
