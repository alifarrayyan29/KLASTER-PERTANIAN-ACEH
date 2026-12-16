"""Pengujian pemisahan proses publik (terbit) dan admin (semua status)."""

import importlib.util
from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.main import app
from app.models import Base, ProsesCluster, RefCluster, SumberData
from app.services import proses_terbaru, proses_terbaru_admin

REPO_ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "seed", REPO_ROOT / "scripts" / "seed.py"
)
seed_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed_module)


@pytest.fixture()
def seeded_client(test_engine):
    session = Session(test_engine)
    with test_engine.begin() as conn:
        tables = ", ".join(Base.metadata.tables)
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    seed_module.seed_database(session)
    session.commit()
    app.dependency_overrides[get_db] = lambda: session
    try:
        yield TestClient(app), session
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.rollback()
        session.close()
        with test_engine.begin() as conn:
            tables = ", ".join(Base.metadata.tables)
            conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


def test_endpoint_publik_mengabaikan_proses_non_terbit(seeded_client) -> None:
    client, session = seeded_client
    terbit = session.query(ProsesCluster).one()
    assert terbit.status == "terbit"

    sumber = session.query(SumberData).one()
    draft = ProsesCluster(
        id_sumber=sumber.id_sumber,
        tahun=2024,
        jumlah_cluster=4,
        algoritma="uji draft",
        variansi_pca=0.5,
        silhouette=0.5,
        tanggal_proses=datetime.now(),
        status="draft",
    )
    session.add(draft)
    session.flush()
    session.add(
        RefCluster(
            id_proses=draft.id_proses,
            nomor_cluster=0,
            nama_cluster="Draft Tidak Boleh Tampil",
            deskripsi="draft",
        )
    )
    session.commit()

    assert proses_terbaru(session).id_proses == terbit.id_proses
    assert proses_terbaru_admin(session).id_proses == draft.id_proses

    response = client.get("/api/metode")
    assert response.status_code == 200
    assert response.json()["tahun"] == 2023
    assert response.json()["status"] == "terbit"

    opsi = client.get("/api/filter-opsi")
    assert opsi.status_code == 200
    assert opsi.json()["klaster"][0]["nama_cluster"] == "Lumbung Pangan"


def test_tanpa_proses_terbit_respons_kosong_terstruktur(seeded_client) -> None:
    client, session = seeded_client
    proses = session.query(ProsesCluster).one()
    proses.status = "selesai"
    session.commit()

    assert proses_terbaru(session) is None
    assert proses_terbaru_admin(session).id_proses == proses.id_proses

    metode = client.get("/api/metode")
    assert metode.status_code == 200
    body_metode = metode.json()
    assert set(body_metode) == {
        "tahun",
        "algoritma",
        "variansi_pca",
        "persen_variansi_pca",
        "silhouette",
        "jumlah_cluster",
        "jumlah_komponen_pca",
        "jumlah_kecamatan",
        "jumlah_indikator",
        "tanggal_proses",
        "status",
    }
    assert body_metode["tahun"] is None
    assert body_metode["status"] is None

    opsi = client.get("/api/filter-opsi")
    assert opsi.status_code == 200
    assert opsi.json()["klaster"] == []
    assert len(opsi.json()["kecamatan"]) == 290

    profil = client.get("/api/profil-klaster")
    assert profil.status_code == 200
    assert profil.json() == []

    komposisi = client.get("/api/komposisi-kabupaten")
    assert komposisi.status_code == 200
    assert komposisi.json() == []

    titik = client.get("/api/kecamatan")
    assert titik.status_code == 200
    assert len(titik.json()) == 290
    assert all(row["klaster"] is None for row in titik.json())

    batas = client.get("/api/batas")
    assert batas.status_code == 200
    assert batas.json()["type"] == "FeatureCollection"
    assert len(batas.json()["features"]) == 290
    assert all(
        feature["properties"]["klaster"] is None
        for feature in batas.json()["features"]
    )

    ringkasan = client.get("/api/ringkasan")
    assert ringkasan.status_code == 200
    assert ringkasan.json()["jumlah_kecamatan"] == 290

    tabel = client.get("/api/kecamatan/tabel")
    assert tabel.status_code == 200
    assert tabel.json()["total"] == 290

    for path in ("/api/temuan", "/api/temuan?klaster=0", "/api/subsektor-dominan"):
        response = client.get(path)
        assert response.status_code == 200, path
