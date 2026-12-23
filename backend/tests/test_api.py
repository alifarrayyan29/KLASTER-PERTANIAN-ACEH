"""Pengujian API Tahap 3 terhadap Angka Acuan (database tes terpisah)."""

import importlib.util
from collections import Counter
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


ENDPOINTS = [
    "/api/filter-opsi",
    "/api/ringkasan",
    "/api/kecamatan",
    "/api/batas",
    "/api/profil-klaster",
    "/api/komposisi-kabupaten",
    "/api/subsektor-dominan",
    "/api/temuan",
    "/api/metode",
    "/api/kecamatan/tabel",
]


def test_semua_endpoint_terdaftar_dan_openapi(client) -> None:
    paths = client.get("/openapi.json").json()["paths"]
    for path in ENDPOINTS:
        assert path in paths
    assert client.get("/docs").status_code == 200


def test_angka_acuan_ringkasan(client) -> None:
    body = _get(client, "/api/ringkasan")
    assert body == {
        "jumlah_kecamatan": 290,
        "jumlah_kabupaten": 23,
        "rata_rata_persen_gurem_pangan": 59.25,
        "total_usaha_tanaman_pangan": 465522,
    }
    klaster2 = _get(client, "/api/ringkasan", klaster=2)
    assert klaster2["jumlah_kecamatan"] == 76
    assert klaster2["rata_rata_persen_gurem_pangan"] == pytest.approx(42.4, abs=0.1)
    satu = _get(client, "/api/ringkasan", q="Teupah Selatan")
    assert satu["jumlah_kecamatan"] == 1


def test_batas_header_cache(client) -> None:
    response = client.get("/api/batas")
    assert response.status_code == 200
    assert "max-age=3600" in response.headers.get("cache-control", "")


def test_filter_opsi(client) -> None:
    body = _get(client, "/api/filter-opsi")
    assert len(body["kabupaten"]) == 23
    names = {row["nama"] for row in body["kabupaten"]}
    assert "Aceh Singkil" in names and "Kota Banda Aceh" in names
    assert [row["nomor_cluster"] for row in body["klaster"]] == [0, 1, 2, 3]
    assert body["klaster"][0]["nama_cluster"] == "Lumbung Pangan"
    assert body["kategori_gurem"] == ["Rendah", "Sedang", "Tinggi"]
    assert len(body["kecamatan"]) == 290
    tersaring = _get(client, "/api/filter-opsi", klaster=1)
    assert len(tersaring["kecamatan"]) == 104


def test_kecamatan_dan_batas_angka_acuan(client) -> None:
    rows = _get(client, "/api/kecamatan")
    assert len(rows) == 290
    assert Counter(r["klaster"] for r in rows) == {0: 89, 1: 104, 2: 76, 3: 21}
    first = rows[0]
    assert set(first) == {
        "kode", "nama", "kabupaten", "latitude", "longitude", "klaster",
        "total_usaha", "persen_gurem_pangan", "kategori_gurem",
    }
    assert isinstance(first["latitude"], float)

    batas = _get(client, "/api/batas")
    assert batas["type"] == "FeatureCollection"
    assert len(batas["features"]) == 290
    assert all(f["geometry"] is not None for f in batas["features"])
    assert Counter(
        f["properties"]["klaster"] for f in batas["features"]
    ) == {0: 89, 1: 104, 2: 76, 3: 21}


def test_profil_klaster_angka_acuan(client) -> None:
    rows = _get(client, "/api/profil-klaster")
    assert [r["jumlah_kecamatan"] for r in rows] == [89, 104, 76, 21]
    expected = {
        0: [50.5, 10.4, 24.7, 14.0, 0.3],
        1: [45.9, 11.6, 17.8, 18.0, 6.8],
        2: [18.2, 14.0, 47.0, 14.9, 5.8],
        3: [2.0, 39.9, 54.4, 3.2, 0.4],
    }
    keys = ["Tanaman Pangan", "Hortikultura", "Perkebunan", "Peternakan", "Perikanan"]
    for row in rows:
        for key, want in zip(keys, expected[row["nomor_cluster"]]):
            assert row["komposisi_usaha_persen"][key] == pytest.approx(want, abs=0.1)
    assert rows[3]["nama_cluster"] == "Perkebunan-Hortikultura Dataran Tinggi"


def test_komposisi_kabupaten_angka_acuan(client) -> None:
    rows = _get(client, "/api/komposisi-kabupaten")
    assert len(rows) == 8
    expected = {
        "Aceh Utara": {"0": 17, "1": 9, "2": 0, "3": 1},
        "Aceh Timur": {"0": 10, "1": 11, "2": 3, "3": 0},
        "Aceh Besar": {"0": 12, "1": 9, "2": 2, "3": 0},
        "Pidie": {"0": 16, "1": 7, "2": 0, "3": 0},
        "Aceh Selatan": {"0": 5, "1": 4, "2": 9, "3": 0},
        "Bireuen": {"0": 5, "1": 12, "2": 0, "3": 0},
        "Aceh Tenggara": {"0": 8, "1": 4, "2": 4, "3": 0},
    }
    by_name = {row["nama"]: row["per_klaster"] for row in rows}
    for nama, want in expected.items():
        assert by_name[nama] == want
    assert by_name["Lainnya"] == {"0": 16, "1": 48, "2": 58, "3": 20}


def test_subsektor_dominan_angka_acuan(client) -> None:
    rows = _get(client, "/api/subsektor-dominan")
    by_name = {row["subsektor"]: row for row in rows}
    assert sum(row["jumlah_kecamatan"] for row in rows) == 290
    assert by_name["Tanaman Pangan"]["jumlah_kecamatan"] == 165
    assert by_name["Tanaman Pangan"]["persen"] == pytest.approx(56.9, abs=0.1)
    assert by_name["Perkebunan"]["jumlah_kecamatan"] == 99
    assert by_name["Perkebunan"]["persen"] == pytest.approx(34.1, abs=0.1)


def test_temuan_aturan(client) -> None:
    kosong = _get(client, "/api/temuan")
    assert kosong["teks"] == "Pilih satu klaster untuk melihat temuan utamanya."

    expected_teks = {
        0: (
            "Pilih Klaster 0: peta fokus ke sentra tanaman pangan dan gurem "
            "pangan naik jadi 63,8%, mendekati rata-rata 59,25%."
        ),
        1: (
            "Pilih Klaster 1: peta fokus ke wilayah pangan campuran dan gurem "
            "pangan naik jadi 75,3%, jauh di atas rata-rata 59,25%."
        ),
        2: (
            "Pilih Klaster 2: peta fokus ke perkebunan campuran dan gurem "
            "pangan turun jadi 42,4%, jauh di bawah rata-rata 59,25%."
        ),
        3: (
            "Pilih Klaster 3: peta fokus ke dataran tinggi dan gurem pangan "
            "turun jadi 21,3%, jauh di bawah rata-rata 59,25%."
        ),
    }
    for nomor, teks in expected_teks.items():
        body = _get(client, "/api/temuan", klaster=nomor)
        assert body["teks"] == teks
        assert body["rata_rata_global"] == pytest.approx(59.25, abs=0.01)


def test_profil_rata_rata_gurem_per_klaster(client) -> None:
    rows = _get(client, "/api/profil-klaster")
    assert [row["rata_rata_persen_gurem_pangan"] for row in rows] == [
        pytest.approx(63.8, abs=0.1),
        pytest.approx(75.3, abs=0.1),
        pytest.approx(42.4, abs=0.1),
        pytest.approx(21.3, abs=0.1),
    ]


def test_tabel_total_paginasi_dan_konsistensi_ringkasan(client) -> None:
    tabel = _get(client, "/api/kecamatan/tabel")
    assert tabel["total"] == 290
    assert tabel["jumlah_halaman"] == 15
    assert tabel["per_halaman"] == 20
    halaman_terakhir = _get(client, "/api/kecamatan/tabel", page=15)
    assert len(halaman_terakhir["data"]) == 10

    for params in [
        {},
        {"kabupaten": "Aceh Utara"},
        {"klaster": 3},
        {"kategori_gurem": "Tinggi"},
        {"q": "sawang"},
        {"kode": "1101051"},
    ]:
        ringkasan = _get(client, "/api/ringkasan", **params)
        tabel = _get(client, "/api/kecamatan/tabel", **params)
        assert tabel["total"] == ringkasan["jumlah_kecamatan"]


def test_tabel_urut_nama_tie_breaker_kode(client) -> None:
    naik = _get(client, "/api/kecamatan/tabel", q="sawang", urut="nama", arah="asc")
    turun = _get(client, "/api/kecamatan/tabel", q="sawang", urut="nama", arah="desc")
    assert naik["total"] == 2
    assert {row["nama"] for row in naik["data"]} == {"Sawang"}
    kode_naik = [row["kode"] for row in naik["data"]]
    kode_turun = [row["kode"] for row in turun["data"]]
    assert kode_naik == sorted(kode_naik)
    assert kode_turun == kode_naik


def test_metode(client) -> None:
    body = _get(client, "/api/metode")
    assert body["variansi_pca"] == pytest.approx(0.789)
    assert body["silhouette"] == pytest.approx(0.321)
    assert body["persen_variansi_pca"] == pytest.approx(78.9, abs=0.01)
    assert body["jumlah_cluster"] == 4
    assert body["jumlah_kecamatan"] == 290
    assert body["jumlah_indikator"] == 10


def test_tabel_paginasi_urut_dan_cari(client) -> None:
    page1 = _get(client, "/api/kecamatan/tabel")
    assert page1["total"] == 290
    assert page1["per_halaman"] == 20
    assert page1["jumlah_halaman"] == 15
    assert len(page1["data"]) == 20
    names = [row["nama"] for row in page1["data"]]
    assert names == sorted(names, key=str.lower)

    terbesar = _get(
        client, "/api/kecamatan/tabel", urut="total_usaha", arah="desc", per_halaman=5
    )
    totals = [row["total_usaha"] for row in terbesar["data"]]
    assert totals == sorted(totals, reverse=True)

    aceh_utara = _get(client, "/api/kecamatan/tabel", cari="Aceh Utara")
    assert aceh_utara["total"] == 27

    klaster3_page2 = _get(
        client, "/api/kecamatan/tabel", klaster=3, page=2, per_halaman=20
    )
    assert klaster3_page2["total"] == 21
    assert len(klaster3_page2["data"]) == 1


def test_filter_kode_persis(client) -> None:
    # Alafan (1101051) berada di Simeulue, klaster 2.
    ringkasan = _get(client, "/api/ringkasan", kode="1101051")
    assert ringkasan["jumlah_kecamatan"] == 1
    titik = _get(client, "/api/kecamatan", kode="1101051")
    assert len(titik) == 1
    assert titik[0]["kode"] == "1101051"
    assert len(_get(client, "/api/batas", kode="1101051")["features"]) == 1

    tidak_ada = _get(client, "/api/ringkasan", kode="9999999")
    assert tidak_ada["jumlah_kecamatan"] == 0
    assert _get(client, "/api/kecamatan", kode="9999999") == []

    # Kombinasi dengan filter lain tetap konsisten (AND).
    assert _get(client, "/api/ringkasan", kode="1101051", klaster=2)["jumlah_kecamatan"] == 1
    assert _get(client, "/api/ringkasan", kode="1101051", klaster=0)["jumlah_kecamatan"] == 0
    assert _get(client, "/api/ringkasan", kode="1101051", kabupaten="Simeulue")["jumlah_kecamatan"] == 1
    assert _get(client, "/api/ringkasan", kode="1101051", kabupaten="Aceh Utara")["jumlah_kecamatan"] == 0


@pytest.mark.parametrize(
    "kabupaten",
    ["Lhokseumawe", "Kota Lhokseumawe", "kota lhokseumawe"],
)
def test_filter_kabupaten_menerima_awalan_kota_dan_tanpa_awalan(
    client, kabupaten: str
) -> None:
    ringkasan = _get(client, "/api/ringkasan", kabupaten=kabupaten)
    assert ringkasan["jumlah_kecamatan"] == 4
    titik = _get(client, "/api/kecamatan", kabupaten=kabupaten)
    assert len(titik) == 4
    assert all(row["kabupaten"] == "Kota Lhokseumawe" for row in titik)


def test_filter_kabupaten_menerima_awalan_kabupaten(client) -> None:
    for kabupaten in ["Aceh Utara", "Kabupaten Aceh Utara", "kabupaten aceh utara"]:
        assert _get(client, "/api/ringkasan", kabupaten=kabupaten)[
            "jumlah_kecamatan"
        ] == 27


def test_filter_tidak_valid_422(client) -> None:
    response = client.get("/api/ringkasan", params={"klaster": 9})
    assert response.status_code == 422
    assert response.json()["pesan"] == "Nilai klaster harus 0 sampai 3"
    detail = response.json()["detail"]
    assert len(detail) == len(set(detail))

    response = client.get("/api/ringkasan", params={"kategori_gurem": "Ekstrem"})
    assert response.status_code == 422
    assert "Nilai kategori_gurem harus Rendah, Sedang, atau Tinggi" in response.text

    response = client.get("/api/kecamatan/tabel", params={"urut": "acak"})
    assert response.status_code == 422
    assert "Nilai urut tidak dikenal" in response.text


def test_batas_memakai_gzip(client) -> None:
    with client.stream(
        "GET", "/api/batas", headers={"Accept-Encoding": "gzip"}
    ) as response:
        assert response.status_code == 200
        assert response.headers.get("content-encoding") == "gzip"
        raw = b"".join(response.iter_raw())
    assert 0 < len(raw) < 475329
