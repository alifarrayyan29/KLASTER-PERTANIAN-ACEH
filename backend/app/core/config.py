"""Pembaca satu berkas konfigurasi pusat di ``config/app_config.json``.

Judul aplikasi, ambang kategori gurem, dan URL basemap hanya didefinisikan
di berkas itu (aturan 10 AGENTS.md); modul lain membaca lewat sini.
"""

import json
from dataclasses import dataclass
from pathlib import Path

# backend/app/core/config.py -> repo root = tiga tingkat ke atas
REPO_ROOT = Path(__file__).resolve().parents[3]
CONFIG_PATH = REPO_ROOT / "config" / "app_config.json"


@dataclass(frozen=True)
class AmbangGuremPangan:
    rendah_max: float  # Rendah bila persen <= nilai ini
    sedang_max: float  # Sedang bila di atas rendah_max sampai nilai ini


@dataclass(frozen=True)
class Basemap:
    url: str
    attribution: str


@dataclass(frozen=True)
class AppConfig:
    app_title: str
    nama_penyusun: str
    ambang_gurem_pangan: AmbangGuremPangan
    basemap: Basemap


def load_config(path: Path = CONFIG_PATH) -> AppConfig:
    data = json.loads(path.read_text(encoding="utf-8"))
    return AppConfig(
        app_title=data["appTitle"],
        nama_penyusun=data["namaPenyusun"],
        ambang_gurem_pangan=AmbangGuremPangan(
            rendah_max=float(data["ambangGuremPangan"]["rendahMax"]),
            sedang_max=float(data["ambangGuremPangan"]["sedangMax"]),
        ),
        basemap=Basemap(
            url=data["basemap"]["url"],
            attribution=data["basemap"]["attribution"],
        ),
    )


config = load_config()
