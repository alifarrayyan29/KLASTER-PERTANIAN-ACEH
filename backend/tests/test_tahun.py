"""Pengujian isolasi tahun dan parameter ``tahun`` (Tahap 12B).

Data tahun kedua dibuat fiktif di database uji saja; ``data/raw`` tidak
disentuh. Tahun 2023 yang sudah terbit harus tetap persis sama ketika data
atau proses tahun lain ditambahkan, baik yang sudah terbit maupun belum.
"""

import importlib.util
from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.main import app
from app.models import (
    Base,
    DataUsahaPertanian,
    HasilCluster,
    ProsesCluster,
    RefCluster,
    SumberData,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "seed", REPO_ROOT / "scripts" / "seed.py"
)
seed_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed_module)

# (path, parameter tambahan) untuk seluruh endpoint data dashboard.
ENDPOINT_DATA = [
    ("/api/filter-opsi", {}),
    ("/api/ringkasan", {}),
    ("/api/kecamatan", {}),
    ("/api/batas", {}),
    ("/api/profil-klaster", {}),
    ("/api/komposisi-kabupaten", {}),
    ("/api/subsektor-dominan", {}),
    ("/api/temuan", {"klaster": 0}),
    ("/api/metode", {}),
    ("/api/kecamatan/tabel", {}),
]


def _bersihkan(test_engine) -> None:
    with test_engine.begin() as conn:
        tables = ", ".join(Base.metadata.tables)
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


def _seed(session: Session) -> None:
    seed_module.seed_database(session)
    session.commit()


def _tambah_data_tahun(session: Session, tahun: int) -> None:
    """Salin data 2023 ke ``tahun`` dengan jumlah usaha +1 per subsektor."""
    sumber_id = session.query(SumberData).one().id_sumber
    for row in (
        session.query(DataUsahaPertanian)
        .filter(DataUsahaPertanian.tahun == 2023)
        .all()
    ):
        session.add(
            DataUsahaPertanian(
                kode_wilayah=row.kode_wilayah,
                id_subsektor=row.id_subsektor,
                tahun=tahun,
                jumlah_usaha=row.jumlah_usaha + 1,
                jumlah_gurem=row.jumlah_gurem,
                id_sumber=sumber_id,
            )
        )
    session.commit()


def _tambah_proses(session: Session, tahun: int, status: str) -> ProsesCluster:
    """Buat proses ``tahun`` dengan ref dan hasil salinan proses 2023."""
    asal = session.query(ProsesCluster).filter_by(tahun=2023).one()
    proses = ProsesCluster(
        id_sumber=asal.id_sumber,
        tahun=tahun,
        jumlah_cluster=asal.jumlah_cluster,
        algoritma=f"uji fiktif {tahun}",
        variansi_pca=0.8,
        silhouette=0.3,
        tanggal_proses=datetime(2025, 1, 1),
        status=status,
        diterbitkan_pada=datetime(2025, 1, 1) if status == "terbit" else None,
    )
    session.add(proses)
    session.flush()
    for ref in session.query(RefCluster).filter_by(id_proses=asal.id_proses).all():
        session.add(
            RefCluster(
                id_proses=proses.id_proses,
                nomor_cluster=ref.nomor_cluster,
                nama_cluster=ref.nama_cluster,
                deskripsi=ref.deskripsi,
            )
        )
    for hasil in (
        session.query(HasilCluster).filter_by(id_proses=asal.id_proses).all()
    ):
        session.add(
            HasilCluster(
                id_proses=proses.id_proses,
                kode_wilayah=hasil.kode_wilayah,
                nomor_cluster=hasil.nomor_cluster,
                jarak_cluster=hasil.jarak_cluster,
            )
        )
    session.commit()
    return proses


def _snapshot(client: TestClient, **params) -> dict:
    hasil = {}
    for path, tambahan in ENDPOINT_DATA:
        response = client.get(path, params={**params, **tambahan})
        assert response.status_code == 200, (path, response.text)
        hasil[path] = response.json()
    return hasil


@pytest.fixture()
def client_2023(test_engine):
    _bersihkan(test_engine)
    session = Session(test_engine)
    _seed(session)
    app.dependency_overrides[get_db] = lambda: session
    try:
        yield TestClient(app), session
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.rollback()
        session.close()
        _bersihkan(test_engine)


@pytest.fixture(scope="module")
def data_dua_tahun(test_engine):
    """Siapkan data 2023+2024 sekali; sesi ditutup agar tidak mengunci tabel."""
    _bersihkan(test_engine)
    session = Session(test_engine)
    _seed(session)
    _tambah_data_tahun(session, 2024)
    _tambah_proses(session, 2024, "terbit")
    session.close()
    yield
    _bersihkan(test_engine)


@pytest.fixture()
def client_dua_tahun(data_dua_tahun, test_engine):
    session = Session(test_engine)
    app.dependency_overrides[get_db] = lambda: session
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.rollback()
        session.close()


def test_daftar_tahun_awal(client_2023) -> None:
    client, _ = client_2023
    response = client.get("/api/tahun")
    assert response.status_code == 200
    assert response.json() == {"daftar_tahun": [2023], "tahun_bawaan": 2023}


def test_data_dan_proses_draft_tahun_lain_tidak_mengubah_2023(client_2023) -> None:
    client, session = client_2023
    awal = _snapshot(client)
    awal_2023 = _snapshot(client, tahun=2023)

    _tambah_data_tahun(session, 2024)
    _tambah_proses(session, 2024, "draft")

    assert _snapshot(client) == awal
    assert _snapshot(client, tahun=2023) == awal_2023
    assert client.get("/api/tahun").json() == {
        "daftar_tahun": [2023],
        "tahun_bawaan": 2023,
    }
    assert client.get("/api/metode").json()["tahun"] == 2023


def test_proses_terbit_tahun_kedua_menjadi_bawaan(client_2023) -> None:
    client, session = client_2023
    awal_2023 = _snapshot(client, tahun=2023)

    _tambah_data_tahun(session, 2024)
    _tambah_proses(session, 2024, "terbit")

    assert client.get("/api/tahun").json() == {
        "daftar_tahun": [2023, 2024],
        "tahun_bawaan": 2024,
    }
    metode = client.get("/api/metode").json()
    assert metode["tahun"] == 2024
    assert metode["status"] == "terbit"

    # Bawaan mengikuti tahun terbit terbaru, sedangkan 2023 tetap sama.
    ringkasan = client.get("/api/ringkasan").json()
    assert ringkasan["total_usaha_tanaman_pangan"] == 465522 + 290
    assert ringkasan["jumlah_kecamatan"] == 290
    assert ringkasan["jumlah_kabupaten"] == 23
    assert _snapshot(client, tahun=2023) == awal_2023
    assert (
        client.get("/api/ringkasan", params={"tahun": 2024}).json()[
            "total_usaha_tanaman_pangan"
        ]
        == 465522 + 290
    )


def test_tanpa_proses_terbit_tahun_kosong_dan_404(client_2023) -> None:
    client, session = client_2023
    proses = session.query(ProsesCluster).filter_by(tahun=2023).one()
    proses.status = "selesai"
    session.commit()

    assert client.get("/api/tahun").json() == {
        "daftar_tahun": [],
        "tahun_bawaan": None,
    }
    response = client.get("/api/ringkasan", params={"tahun": 2023})
    assert response.status_code == 404
    assert response.json()["detail"]["kode"] == "tahun_tidak_tersedia"


def test_tanpa_proses_terbit_tidak_mencampur_data_2023_2024(client_2023) -> None:
    """Tanpa proses terbit, data dua tahun tidak boleh tampil sama sekali."""
    client, session = client_2023
    _tambah_data_tahun(session, 2024)
    _tambah_proses(session, 2024, "draft")
    proses_2023 = session.query(ProsesCluster).filter_by(tahun=2023).one()
    proses_2023.status = "selesai"
    session.commit()

    assert (
        session.query(DataUsahaPertanian)
        .filter(DataUsahaPertanian.tahun.in_([2023, 2024]))
        .count()
        == 2900
    )
    assert client.get("/api/tahun").json() == {
        "daftar_tahun": [],
        "tahun_bawaan": None,
    }
    assert client.get("/api/kecamatan").json() == []
    assert client.get("/api/filter-opsi").json()["kecamatan"] == []
    assert client.get("/api/batas").json()["features"] == []
    assert client.get("/api/kecamatan/tabel").json()["total"] == 0
    ringkasan = client.get("/api/ringkasan").json()
    assert ringkasan["jumlah_kecamatan"] == 0
    assert ringkasan["total_usaha_tanaman_pangan"] == 0


@pytest.mark.parametrize("path,tambahan", ENDPOINT_DATA)
def test_parameter_tahun_dan_404_terstruktur(
    client_dua_tahun, path, tambahan
) -> None:
    client = client_dua_tahun
    tersedia = client.get(path, params={**tambahan, "tahun": 2024})
    assert tersedia.status_code == 200, (path, tersedia.text)

    tidak_ada = client.get(path, params={**tambahan, "tahun": 2025})
    assert tidak_ada.status_code == 404, (path, tidak_ada.text)
    detail = tidak_ada.json()["detail"]
    assert detail["kode"] == "tahun_tidak_tersedia"
    assert detail["tahun"] == 2025

    lama = client.get(path, params={**tambahan, "tahun": 2023})
    assert lama.status_code == 200, (path, lama.text)


def test_bawaan_memakai_tahun_terbit_terbaru(client_dua_tahun) -> None:
    client = client_dua_tahun
    assert client.get("/api/metode").json()["tahun"] == 2024
    assert (
        client.get("/api/ringkasan").json()["total_usaha_tanaman_pangan"]
        == 465522 + 290
    )


KOMBINASI = [
    pytest.param({}, id="tanpa-filter"),
    pytest.param({"kabupaten": "Aceh Utara"}, id="kabupaten-aceh-utara"),
    pytest.param({"klaster": 3}, id="klaster-3"),
    pytest.param({"kategori_gurem": "Tinggi"}, id="kategori-tinggi"),
    pytest.param({"q": "sawang"}, id="q-sawang"),
    pytest.param({"kode": "1101051"}, id="kode-alafan"),
]


@pytest.mark.parametrize("params", KOMBINASI)
def test_konsistensi_filter_dengan_tahun(client_dua_tahun, params) -> None:
    client = client_dua_tahun
    params = {**params, "tahun": 2024}

    ringkasan = client.get("/api/ringkasan", params=params).json()
    jumlah = ringkasan["jumlah_kecamatan"]
    assert len(client.get("/api/kecamatan", params=params).json()) == jumlah
    assert (
        len(client.get("/api/batas", params=params).json()["features"]) == jumlah
    )

    komposisi = client.get("/api/komposisi-kabupaten", params=params).json()
    assert (
        sum(sum(row["per_klaster"].values()) for row in komposisi) == jumlah
    )

    dominan = client.get("/api/subsektor-dominan", params=params).json()
    assert sum(row["jumlah_kecamatan"] for row in dominan) == jumlah

    tanpa_klaster = {
        key: value for key, value in params.items() if key != "klaster"
    }
    ringkasan_tanpa_klaster = client.get(
        "/api/ringkasan", params=tanpa_klaster
    ).json()
    profil = client.get("/api/profil-klaster", params=tanpa_klaster).json()
    assert (
        sum(row["jumlah_kecamatan"] for row in profil)
        == ringkasan_tanpa_klaster["jumlah_kecamatan"]
    )
