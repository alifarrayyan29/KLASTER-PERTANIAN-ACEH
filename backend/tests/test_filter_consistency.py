"""Konsistensi lintas endpoint untuk berbagai kombinasi filter (Tahap 7).

Hanya berkas pengujian: memverifikasi bahwa untuk kombinasi filter yang
sama, jumlah kecamatan dari ringkasan, titik, batas, komposisi kabupaten,
dan subsektor dominan selalu sama; profil klaster dibandingkan dengan
ringkasan tanpa filter klaster.
"""

import importlib.util
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.main import app
from app.models import Base

REPO_ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "seed", REPO_ROOT / "scripts" / "seed.py"
)
seed_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed_module)


@pytest.fixture(scope="module")
def client(test_engine):
    session = Session(test_engine)
    with test_engine.begin() as conn:
        tables = ", ".join(Base.metadata.tables)
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    seed_module.seed_database(session)
    session.commit()
    app.dependency_overrides[get_db] = lambda: session
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.close()


def _get(client, path, **params):
    response = client.get(path, params=params)
    assert response.status_code == 200, response.text
    return response.json()


KOMBINASI = [
    pytest.param({}, id="tanpa-filter"),
    pytest.param({"kabupaten": "Aceh Utara"}, id="kabupaten-aceh-utara"),
    pytest.param({"klaster": 3}, id="klaster-3"),
    pytest.param({"kategori_gurem": "Tinggi"}, id="kategori-tinggi"),
    pytest.param({"q": "sawang"}, id="q-sawang"),
    pytest.param({"kode": "1101051"}, id="kode-alafan"),
]


@pytest.mark.parametrize("params", KOMBINASI)
def test_konsistensi_lintas_endpoint(client, params) -> None:
    ringkasan = _get(client, "/api/ringkasan", **params)
    jumlah = ringkasan["jumlah_kecamatan"]

    assert len(_get(client, "/api/kecamatan", **params)) == jumlah
    assert len(_get(client, "/api/batas", **params)["features"]) == jumlah

    komposisi = _get(client, "/api/komposisi-kabupaten", **params)
    total_komposisi = sum(
        sum(row["per_klaster"].values()) for row in komposisi
    )
    assert total_komposisi == jumlah

    dominan = _get(client, "/api/subsektor-dominan", **params)
    assert sum(row["jumlah_kecamatan"] for row in dominan) == jumlah

    # Profil klaster selalu dibandingkan dengan ringkasan tanpa klaster.
    params_tanpa_klaster = {
        key: value for key, value in params.items() if key != "klaster"
    }
    ringkasan_tanpa_klaster = _get(
        client, "/api/ringkasan", **params_tanpa_klaster
    )
    # Frontend memanggil profil TANPA filter klaster (empat baris tetap tampil).
    profil = _get(client, "/api/profil-klaster", **params_tanpa_klaster)
    assert (
        sum(row["jumlah_kecamatan"] for row in profil)
        == ringkasan_tanpa_klaster["jumlah_kecamatan"]
    )
