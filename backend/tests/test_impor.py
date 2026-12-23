"""Pengujian impor data admin Tahap 13 (validasi murni, HTTP, transaksi)."""

import asyncio
import csv
import importlib.util
import io
import json
import secrets
from datetime import date, datetime
from pathlib import Path

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import admin_impor as admin_impor_module
from app.core.database import get_db
from app.core.security import buat_token
from app.impor import (
    MAKS_UKURAN_BERKAS,
    SKEMA_KOLOM_IMPOR,
    baca_berkas_csv,
    validasi_csv,
)
from app.main import app
from app.models import (
    Base,
    DataUsahaPertanian,
    PenggunaAdmin,
    ProsesCluster,
    RiwayatImpor,
    SumberData,
    Wilayah,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "seed", REPO_ROOT / "scripts" / "seed.py"
)
seed_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed_module)

SECRET_UJI = secrets.token_urlsafe(48)
HEADER = "kode_wilayah,subsektor,tahun,jumlah_usaha,jumlah_gurem"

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


def _csv(rows, header: str = HEADER) -> bytes:
    lines = [header] + [
        ",".join("" if nilai is None else str(nilai) for nilai in row)
        for row in rows
    ]
    return ("\n".join(lines) + "\n").encode("utf-8")


def _kecamatan(session: Session, indeks: int = 0) -> str:
    rows = (
        session.query(Wilayah.kode_wilayah)
        .filter(Wilayah.tingkat == "kecamatan")
        .order_by(Wilayah.kode_wilayah)
        .all()
    )
    return rows[indeks][0]


def _snapshot_publik(client: TestClient) -> dict:
    hasil = {}
    for path, tambahan in ENDPOINT_DATA:
        response = client.get(path, params=tambahan)
        assert response.status_code == 200, (path, response.text)
        hasil[path] = response.json()
    return hasil


@pytest.fixture()
def admin_impor(test_engine, monkeypatch):
    tables = ", ".join(Base.metadata.tables)
    with test_engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    session = Session(test_engine)
    seed_module.seed_database(session)
    session.add(
        PenggunaAdmin(username="admin", hash_sandi="tidak-dipakai", aktif=True)
    )
    session.commit()

    monkeypatch.setenv("JWT_SECRET", SECRET_UJI)
    token, _ = buat_token("admin")
    app.dependency_overrides[get_db] = lambda: session
    client = TestClient(app)
    try:
        yield client, session, {"Authorization": f"Bearer {token}"}
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.rollback()
        session.close()
        with test_engine.begin() as conn:
            conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


def _pratinjau(client, headers, isi: bytes, nama: str = "data_2024.csv"):
    return client.post(
        "/api/admin/impor/pratinjau",
        headers=headers,
        files={"berkas": (nama, isi, "text/csv")},
    )


def _komit(client, headers, isi: bytes, data=None, nama="data_2024.csv"):
    return client.post(
        "/api/admin/impor/komit",
        headers=headers,
        files={"berkas": (nama, isi, "text/csv")},
        data=data or {},
    )


def _baris_valid(session: Session, kode: str | None = None, tahun: int = 2024):
    kode = kode or _kecamatan(session)
    return [
        [kode, "Tanaman Pangan", tahun, 100, 40],
        [kode, "Hortikultura", tahun, 50, 10],
    ]


def test_validasi_murni_membaca_kode_sebagai_teks_dan_bom() -> None:
    teks = (
        "kode_wilayah,subsektor,tahun,jumlah_usaha,jumlah_gurem\n"
        "0010101,Tanaman Pangan,2024,10,3\n"
    )
    hasil = validasi_csv(teks, {"0010101"}, {"Tanaman Pangan": 1})
    assert hasil["valid"] is True
    assert hasil["jumlah_baris"] == 1
    assert hasil["tahun_terdeteksi"] == [2024]
    assert hasil["baris"] == [
        {
            "kode_wilayah": "0010101",
            "id_subsektor": 1,
            "tahun": 2024,
            "jumlah_usaha": 10,
            "jumlah_gurem": 3,
        }
    ]

    isi_bom = b"\xef\xbb\xbf" + teks.encode("utf-8")
    nama, teks_bom = baca_berkas_csv("folder\\data_2024.csv", isi_bom)
    assert nama == "data_2024.csv"
    assert not teks_bom.startswith("\ufeff")
    assert validasi_csv(teks_bom, {"0010101"}, {"Tanaman Pangan": 1})["valid"]


def test_pratinjau_csv_valid_tanpa_menulis_database(admin_impor) -> None:
    client, session, headers = admin_impor
    isi = _csv(_baris_valid(session))
    response = _pratinjau(client, headers, isi, "data_2024.csv")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["berkas"] == "data_2024.csv"
    assert body["ukuran_byte"] == len(isi)
    assert body["jumlah_baris"] == 2
    assert body["tahun_terdeteksi"] == [2024]
    assert body["kode_tidak_dikenal"] == []
    assert body["galat"] == []
    assert body["valid"] is True

    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(SumberData).count() == 1
    assert session.query(RiwayatImpor).count() == 0


def test_pratinjau_setiap_jenis_galat_baris_dan_kolom(admin_impor) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)

    kasus = [
        (
            "kode_tidak_dikenal",
            "kode_wilayah",
            [["9999999", "Tanaman Pangan", 2024, 10, 2]],
        ),
        (
            "subsektor_tidak_dikenal",
            "subsektor",
            [[kode, "Subsektor Fiktif", 2024, 10, 2]],
        ),
        (
            "bukan_bilangan_bulat",
            "tahun",
            [[kode, "Tanaman Pangan", "dua-ribu", 10, 2]],
        ),
        (
            "bukan_bilangan_bulat",
            "jumlah_usaha",
            [[kode, "Tanaman Pangan", 2024, "10.5", 2]],
        ),
        (
            "nilai_negatif",
            "jumlah_usaha",
            [[kode, "Tanaman Pangan", 2024, -1, 0]],
        ),
        (
            "nilai_negatif",
            "jumlah_gurem",
            [[kode, "Tanaman Pangan", 2024, 10, -2]],
        ),
        (
            "gurem_melebihi_usaha",
            "jumlah_gurem",
            [[kode, "Tanaman Pangan", 2024, 10, 20]],
        ),
        (
            "nilai_kosong",
            "jumlah_gurem",
            [[kode, "Tanaman Pangan", 2024, 10, ""]],
        ),
    ]

    for kode_galat, kolom, rows in kasus:
        response = _pratinjau(client, headers, _csv(rows))
        assert response.status_code == 200, (kode_galat, response.text)
        body = response.json()
        assert body["valid"] is False, kode_galat
        assert any(
            g["kode"] == kode_galat
            and g["kolom"] == kolom
            and g["baris"] == 2
            for g in body["galat"]
        ), (kode_galat, body["galat"])
        if kode_galat == "kode_tidak_dikenal":
            assert body["kode_tidak_dikenal"] == ["9999999"]

    # Duplikat kunci (kode_wilayah, id_subsektor, tahun) di dalam berkas.
    duplikat = _csv(
        [
            [kode, "Tanaman Pangan", 2024, 10, 2],
            [kode, "Tanaman Pangan", 2024, 11, 3],
        ]
    )
    body = _pratinjau(client, headers, duplikat).json()
    assert body["valid"] is False
    assert any(
        g["kode"] == "duplikat"
        and g["baris"] == 3
        and g["kolom"] == "kode_wilayah,subsektor,tahun"
        for g in body["galat"]
    )

    # Kolom wajib hilang.
    tanpa_gurem = _csv(
        [[kode, "Tanaman Pangan", 2024, 10]],
        header="kode_wilayah,subsektor,tahun,jumlah_usaha",
    )
    body = _pratinjau(client, headers, tanpa_gurem).json()
    assert body["valid"] is False
    assert any(
        g["kode"] == "kolom_wajib_hilang"
        and g["baris"] == 1
        and g["kolom"] == "jumlah_gurem"
        for g in body["galat"]
    )

    # Hanya header tanpa baris data.
    kosong = _csv([])
    body = _pratinjau(client, headers, kosong).json()
    assert body["valid"] is False
    assert any(g["kode"] == "tidak_ada_data" for g in body["galat"])

    assert session.query(DataUsahaPertanian).count() == 1450


def test_pratinjau_menolak_format_biner_encoding_dan_ukuran(admin_impor) -> None:
    client, session, headers = admin_impor
    isi_valid = _csv(_baris_valid(session))

    resp = _pratinjau(client, headers, isi_valid, "data.xlsx")
    assert resp.status_code == 400
    assert resp.json()["detail"]["kode"] == "format_berkas"

    resp = _pratinjau(client, headers, b"PK\x03\x04\x14\x00" + b"x" * 20)
    assert resp.status_code == 400
    assert resp.json()["detail"]["kode"] == "format_berkas"

    resp = _pratinjau(client, headers, b"abc\x00def")
    assert resp.status_code == 400
    assert resp.json()["detail"]["kode"] == "format_berkas"

    resp = _pratinjau(client, headers, b"\xff\xfe\xfa bukan utf8")
    assert resp.status_code == 400
    assert resp.json()["detail"]["kode"] == "encoding_tidak_valid"

    besar = b"a" * (MAKS_UKURAN_BERKAS + 1)
    resp = _pratinjau(client, headers, besar)
    assert resp.status_code == 413
    assert resp.json()["detail"]["kode"] == "berkas_terlalu_besar"

    assert session.query(DataUsahaPertanian).count() == 1450


def test_daftar_sumber_data_admin(admin_impor) -> None:
    client, session, headers = admin_impor
    sumber = session.query(SumberData).one()
    response = client.get("/api/admin/sumber-data", headers=headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body == [
        {
            "id_sumber": sumber.id_sumber,
            "nama_dataset": (
                "Sensus Pertanian 2023: usaha dan usaha gurem per kecamatan"
            ),
            "instansi": (
                "BPS (klasifikasi sumber perlu dikonfirmasi pemilik data)"
            ),
            "tanggal_akses": sumber.tanggal_akses.isoformat(),
        }
    ]


def test_komit_dengan_id_sumber_dan_riwayat(admin_impor) -> None:
    client, session, headers = admin_impor
    sumber = session.query(SumberData).one()
    isi = _csv(_baris_valid(session))
    response = _komit(
        client,
        headers,
        isi,
        {"id_sumber": str(sumber.id_sumber)},
        nama="laporan_2024.csv",
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["mode"] == "tolak"
    assert body["tahun"] == 2024
    assert body["tahun_terdeteksi"] == [2024]
    assert body["jumlah_baris"] == 2
    assert body["baris_dihapus"] == 0
    assert body["id_sumber"] == sumber.id_sumber

    row2024 = (
        session.query(DataUsahaPertanian)
        .filter(DataUsahaPertanian.tahun == 2024)
        .all()
    )
    assert len(row2024) == 2
    assert all(r.id_sumber == sumber.id_sumber for r in row2024)
    assert session.query(DataUsahaPertanian).count() == 1452

    riwayat = session.query(RiwayatImpor).one()
    assert riwayat.berkas == "laporan_2024.csv"
    assert riwayat.tahun == 2024
    assert riwayat.jumlah_baris == 2
    assert riwayat.id_sumber == sumber.id_sumber
    assert riwayat.pengguna == "admin"
    assert isinstance(riwayat.waktu, datetime)

    response = client.get("/api/admin/impor/riwayat", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["berkas"] == "laporan_2024.csv"
    assert body[0]["tahun"] == 2024
    assert body[0]["jumlah_baris"] == 2
    assert body[0]["id_sumber"] == sumber.id_sumber
    assert body[0]["pengguna"] == "admin"


def test_komit_dengan_sumber_baru_json_dan_field_terpisah(admin_impor) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    sumber_lama = session.query(SumberData).one()

    isi_2024 = _csv([[kode, "Tanaman Pangan", 2024, 120, 30]])
    response = _komit(
        client,
        headers,
        isi_2024,
        {
            "sumber_baru": json.dumps(
                {
                    "nama_dataset": "Data Uji 2024",
                    "instansi": "Tim Uji",
                    "url_sumber": "https://contoh.test/2024",
                }
            )
        },
    )
    assert response.status_code == 200, response.text
    id_baru = response.json()["id_sumber"]
    assert id_baru != sumber_lama.id_sumber

    sumber = session.query(SumberData).filter_by(id_sumber=id_baru).one()
    assert sumber.nama_dataset == "Data Uji 2024"
    assert sumber.instansi == "Tim Uji"
    assert sumber.url_sumber == "https://contoh.test/2024"
    assert sumber.tanggal_akses == date.today()
    row = (
        session.query(DataUsahaPertanian)
        .filter(DataUsahaPertanian.tahun == 2024)
        .one()
    )
    assert row.id_sumber == id_baru
    assert session.query(RiwayatImpor).one().id_sumber == id_baru

    isi_2025 = _csv([[kode, "Tanaman Pangan", 2025, 80, 20]])
    response = _komit(
        client,
        headers,
        isi_2025,
        {
            "nama_dataset": "Data Uji 2025",
            "instansi": "Tim Uji",
        },
    )
    assert response.status_code == 200, response.text
    id_2025 = response.json()["id_sumber"]
    sumber_2025 = session.query(SumberData).filter_by(id_sumber=id_2025).one()
    assert sumber_2025.nama_dataset == "Data Uji 2025"
    assert sumber_2025.url_sumber is None
    assert sumber_2025.tanggal_akses == date.today()

    response = client.get("/api/admin/sumber-data", headers=headers)
    body = response.json()
    assert [item["id_sumber"] for item in body] == [1, id_baru, id_2025]
    assert body[1]["tanggal_akses"] == date.today().isoformat()


def test_komit_sumber_kosong_ganda_dan_tidak_dikenal_422(admin_impor) -> None:
    client, session, headers = admin_impor
    isi = _csv(_baris_valid(session))
    jumlah_awal = session.query(DataUsahaPertanian).count()

    # Keduanya kosong.
    resp = _komit(client, headers, isi)
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "sumber_tidak_valid"

    # Keduanya terisi.
    resp = _komit(
        client,
        headers,
        isi,
        {
            "id_sumber": "1",
            "nama_dataset": "Dobel",
            "instansi": "Dobel",
        },
    )
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "sumber_tidak_valid"

    # id_sumber tidak dikenal.
    resp = _komit(client, headers, isi, {"id_sumber": "999999"})
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "id_sumber_tidak_dikenal"

    # sumber_baru tidak lengkap / JSON rusak.
    resp = _komit(client, headers, isi, {"nama_dataset": "Tanpa Instansi"})
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "sumber_baru_tidak_valid"

    resp = _komit(client, headers, isi, {"sumber_baru": "{bukan json"})
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "sumber_baru_tidak_valid"

    # mode tidak valid.
    resp = _komit(client, headers, isi, {"id_sumber": "1", "mode": "hapus"})
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "mode_tidak_valid"

    assert session.query(DataUsahaPertanian).count() == jumlah_awal
    assert session.query(SumberData).count() == 1
    assert session.query(RiwayatImpor).count() == 0


def test_komit_validasi_gagal_422_tanpa_menulis(admin_impor) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    isi = _csv(
        [
            ["9999999", "Tanaman Pangan", 2024, 10, 2],
            [kode, "Tanaman Pangan", 2024, 10, 20],
        ]
    )
    resp = _komit(client, headers, isi, {"id_sumber": "1"})
    assert resp.status_code == 422
    detail = resp.json()["detail"]
    assert detail["kode"] == "validasi_gagal"
    assert detail["jumlah_baris"] == 2
    assert detail["kode_tidak_dikenal"] == ["9999999"]
    assert len(detail["galat"]) == 2
    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0


def test_mode_tolak_konflik_dan_mode_timpa_tahun_terbit_ditolak(admin_impor) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    isi_2023 = _csv([[kode, "Tanaman Pangan", 2023, 999, 1]])

    resp = _komit(client, headers, isi_2023, {"id_sumber": "1"})
    assert resp.status_code == 409
    assert resp.json()["detail"]["kode"] == "konflik_data"

    resp = _komit(
        client,
        headers,
        isi_2023,
        {"id_sumber": "1", "mode": "timpa"},
    )
    assert resp.status_code == 409
    assert resp.json()["detail"]["kode"] == "tahun_terbit_terkunci"

    proses = session.query(ProsesCluster).one()
    assert proses.status == "terbit"
    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0


def test_mode_timpa_menimpa_tahun_belum_terbit_dan_memperbarui_sumber(
    admin_impor,
) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    isi_awal = _csv(
        [
            [kode, "Tanaman Pangan", 2024, 100, 40],
            [kode, "Hortikultura", 2024, 50, 10],
        ]
    )
    resp = _komit(client, headers, isi_awal, {"id_sumber": "1"})
    assert resp.status_code == 200, resp.text
    assert session.query(DataUsahaPertanian).filter_by(tahun=2024).count() == 2

    isi_timpa = _csv([[kode, "Tanaman Pangan", 2024, 777, 100]])
    resp = _komit(
        client,
        headers,
        isi_timpa,
        {
            "mode": "timpa",
            "sumber_baru": json.dumps(
                {"nama_dataset": "Pengganti 2024", "instansi": "Tim Uji"}
            ),
        },
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["mode"] == "timpa"
    assert body["baris_dihapus"] == 2
    assert body["jumlah_baris"] == 1
    id_sumber_baru = body["id_sumber"]

    rows = (
        session.query(DataUsahaPertanian)
        .filter(DataUsahaPertanian.tahun == 2024)
        .all()
    )
    assert len(rows) == 1
    assert rows[0].id_subsektor == 1
    assert rows[0].jumlah_usaha == 777
    assert rows[0].id_sumber == id_sumber_baru
    assert session.query(DataUsahaPertanian).filter_by(tahun=2023).count() == 1450


def test_komit_gagal_rollback_total_tanpa_sumber_yatim(
    admin_impor, monkeypatch
) -> None:
    client, session, headers = admin_impor
    isi = _csv(_baris_valid(session))

    def _gagal(*_args, **_kwargs):
        raise RuntimeError("kegagalan uji setelah baris ditambahkan")

    monkeypatch.setattr(admin_impor_module, "RiwayatImpor", _gagal)
    resp = _komit(
        client,
        headers,
        isi,
        {
            "sumber_baru": json.dumps(
                {"nama_dataset": "Sumber Yatim", "instansi": "Tim Uji"}
            )
        },
    )
    assert resp.status_code == 500
    assert resp.json()["detail"]["kode"] == "komit_gagal"

    assert session.query(SumberData).count() == 1
    assert (
        session.query(SumberData)
        .filter(SumberData.nama_dataset == "Sumber Yatim")
        .count()
        == 0
    )
    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(DataUsahaPertanian).filter_by(tahun=2024).count() == 0
    assert session.query(RiwayatImpor).count() == 0


def test_semua_endpoint_impor_wajib_token(admin_impor) -> None:
    client, session, headers = admin_impor
    isi = _csv(_baris_valid(session))

    requests = [
        ("post", "/api/admin/impor/pratinjau", {"files": {"berkas": ("a.csv", isi, "text/csv")}}),
        (
            "post",
            "/api/admin/impor/komit",
            {
                "files": {"berkas": ("a.csv", isi, "text/csv")},
                "data": {"id_sumber": "1"},
            },
        ),
        ("get", "/api/admin/sumber-data", {}),
        ("get", "/api/admin/impor/riwayat", {}),
    ]
    for method, path, kwargs in requests:
        response = getattr(client, method)(path, **kwargs)
        assert response.status_code == 401, path
        assert response.headers.get("www-authenticate") == "Bearer"

    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0


def test_impor_tahun_baru_tidak_mengubah_dashboard_publik(admin_impor) -> None:
    client, session, headers = admin_impor
    awal = _snapshot_publik(client)
    assert awal["/api/ringkasan"] == {
        "jumlah_kecamatan": 290,
        "jumlah_kabupaten": 23,
        "rata_rata_persen_gurem_pangan": 59.25,
        "total_usaha_tanaman_pangan": 465522,
    }

    isi = _csv(_baris_valid(session))
    resp = _komit(client, headers, isi, {"id_sumber": "1"})
    assert resp.status_code == 200, resp.text

    assert _snapshot_publik(client) == awal
    assert client.get("/api/tahun").json() == {
        "daftar_tahun": [2023],
        "tahun_bawaan": 2023,
    }


def test_berkas_melebihi_10mb_ditolak_413(admin_impor) -> None:
    client, session, headers = admin_impor
    besar = b"a" * (MAKS_UKURAN_BERKAS + 1)

    resp = _pratinjau(client, headers, besar)
    assert resp.status_code == 413
    assert resp.json()["detail"]["kode"] == "berkas_terlalu_besar"

    resp = _komit(client, headers, besar, {"id_sumber": "1"})
    assert resp.status_code == 413
    assert resp.json()["detail"]["kode"] == "berkas_terlalu_besar"

    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0


def test_pembacaan_bertahap_berhenti_begitu_melebihi_batas() -> None:
    class _UnggahanPalsu:
        def __init__(self) -> None:
            self.panggilan = 0
            self.ditutup = False

        async def read(self, ukuran: int) -> bytes:
            self.panggilan += 1
            if self.panggilan > 162:
                raise AssertionError("pembacaan tidak berhenti setelah melewati batas")
            return b"a" * ukuran

        async def close(self) -> None:
            self.ditutup = True

    palsu = _UnggahanPalsu()
    with pytest.raises(HTTPException) as info:
        asyncio.run(admin_impor_module._baca_upload_terbatas(palsu))
    assert info.value.status_code == 413
    assert info.value.detail["kode"] == "berkas_terlalu_besar"
    assert palsu.ditutup is True
    assert 160 <= palsu.panggilan <= 162


def test_multipart_cacat_dan_field_berkas_hilang(admin_impor) -> None:
    client, session, headers = admin_impor
    isi = _csv(_baris_valid(session))

    # Multipart cacat: terpotong di tengah bagian berkas.
    rusak = (
        b'--batas\r\nContent-Disposition: form-data; name="berkas"; '
        b'filename="data.csv"\r\nContent-Type: text/csv\r\n\r\n'
        b"kode_wilayah,subsektor"
    )
    for path in (
        "/api/admin/impor/pratinjau",
        "/api/admin/impor/komit",
    ):
        resp = client.post(
            path,
            headers={
                **headers,
                "Content-Type": "multipart/form-data; boundary=batas",
            },
            content=rusak,
        )
        assert resp.status_code in (400, 422), (path, resp.text)
        assert resp.status_code != 500
        assert resp.json().get("detail")

    # Field berkas tidak dikirim sama sekali.
    resp = client.post(
        "/api/admin/impor/pratinjau",
        headers=headers,
        files={"lain": ("data.csv", isi, "text/csv")},
    )
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "berkas_wajib"

    resp = client.post(
        "/api/admin/impor/komit",
        headers=headers,
        data={"id_sumber": "1"},
    )
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "berkas_wajib"

    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0


def _csv_teks(header: list[str], rows: list[list[object]]) -> str:
    lines = [",".join(header)] + [
        ",".join("" if nilai is None else str(nilai) for nilai in row)
        for row in rows
    ]
    return "\n".join(lines) + "\n"


def _baca_csv_response(isi: bytes) -> list[list[str]]:
    assert isi.startswith(b"\xef\xbb\xbf")
    teks = isi.decode("utf-8-sig")
    return list(csv.reader(io.StringIO(teks)))


def test_pratinjau_bidang_kolom_contoh_baris_dipotong_dan_tambahan(
    admin_impor,
) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    catatan_panjang = "X" * 130
    rows = [
        [kode, "Tanaman Pangan", 2024 + i, 100, 40, catatan_panjang]
        for i in range(12)
    ]
    isi = _csv_teks(
        [
            " kode_wilayah ",
            " subsektor ",
            "tahun",
            "jumlah_usaha",
            "jumlah_gurem",
            "catatan",
        ],
        rows,
    ).encode("utf-8")
    jumlah_awal = session.query(DataUsahaPertanian).count()

    resp = _pratinjau(client, headers, isi, "banyak_kolom.csv")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["valid"] is True
    assert body["jumlah_baris"] == 12
    assert body["kolom"] == [
        "kode_wilayah",
        "subsektor",
        "tahun",
        "jumlah_usaha",
        "jumlah_gurem",
        "catatan",
    ]
    assert len(body["contoh_baris"]) == 10
    assert body["contoh_baris"][0] == [
        kode,
        "Tanaman Pangan",
        "2024",
        "100",
        "40",
        "X" * 100,
    ]
    assert body["contoh_baris"][9][2] == "2033"
    assert all(len(baris[5]) == 100 for baris in body["contoh_baris"])
    assert body["kolom_hilang"] == []
    assert body["kolom_tambahan"] == ["catatan"]
    assert session.query(DataUsahaPertanian).count() == jumlah_awal


def test_pratinjau_kolom_hilang_tetap_mengembalikan_bidang_baru(
    admin_impor,
) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    isi = _csv_teks(
        ["kode_wilayah", "subsektor", "tahun", "catatan"],
        [[kode, "Tanaman Pangan", 2024, "Y" * 120]],
    ).encode("utf-8")

    resp = _pratinjau(client, headers, isi, "kurang_kolom.csv")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["valid"] is False
    assert body["kolom"] == ["kode_wilayah", "subsektor", "tahun", "catatan"]
    assert body["contoh_baris"] == [[kode, "Tanaman Pangan", "2024", "Y" * 100]]
    assert body["kolom_hilang"] == ["jumlah_usaha", "jumlah_gurem"]
    assert body["kolom_tambahan"] == ["catatan"]
    assert any(
        g["kode"] == "kolom_wajib_hilang" and g["kolom"] == "jumlah_gurem"
        for g in body["galat"]
    )
    assert session.query(DataUsahaPertanian).count() == 1450

    # Header saja tanpa baris data tetap mengembalikan bidang baru.
    kosong = _csv_teks(["kode_wilayah", "subsektor", "tahun"], []).encode("utf-8")
    body_kosong = _pratinjau(client, headers, kosong, "header_saja.csv").json()
    assert body_kosong["kolom"] == ["kode_wilayah", "subsektor", "tahun"]
    assert body_kosong["contoh_baris"] == []
    assert body_kosong["kolom_hilang"] == ["jumlah_usaha", "jumlah_gurem"]
    assert body_kosong["kolom_tambahan"] == []


def test_pratinjau_menolak_pemisah_titik_koma_dan_tab(admin_impor) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    kolom = ["kode_wilayah", "subsektor", "tahun", "jumlah_usaha", "jumlah_gurem"]
    baris = [kode, "Tanaman Pangan", "2024", "100", "40"]

    for pemisah, label in ((";", "titik koma"), ("\t", "tab")):
        isi = (pemisah.join(kolom) + "\n" + pemisah.join(baris) + "\n").encode(
            "utf-8"
        )
        resp = _pratinjau(client, headers, isi, "salah_pemisah.csv")
        assert resp.status_code == 400, resp.text
        detail = resp.json()["detail"]
        assert detail["kode"] == "pemisah_bukan_koma"
        assert label in detail["pesan"]
        assert "simpan CSV dengan pemisah koma" in detail["pesan"]

        resp_komit = _komit(
            client, headers, isi, {"id_sumber": "1"}, nama="salah_pemisah.csv"
        )
        assert resp_komit.status_code == 400
        assert resp_komit.json()["detail"]["kode"] == "pemisah_bukan_koma"

    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0


def test_pratinjau_hanya_baca_jumlah_baris_semua_tabel_tetap(
    admin_impor,
) -> None:
    client, session, headers = admin_impor
    kode = _kecamatan(session)
    awal = seed_module.row_counts(session)
    awal["riwayat_impor"] = session.query(RiwayatImpor).count()

    valid = _csv(
        [
            [kode, "Tanaman Pangan", 2024, 100, 40],
            [kode, "Hortikultura", 2024, 50, 10],
        ]
    )
    invalid = _csv([[kode, "Tanaman Pangan", 2024, 10, 20]])
    semicolon = (
        "kode_wilayah;subsektor;tahun;jumlah_usaha;jumlah_gurem\n"
        f"{kode};Tanaman Pangan;2024;10;2\n"
    ).encode("utf-8")

    assert _pratinjau(client, headers, valid).status_code == 200
    assert _pratinjau(client, headers, invalid).status_code == 200
    assert _pratinjau(client, headers, semicolon).status_code == 400

    session.expire_all()
    sesudah = seed_module.row_counts(session)
    sesudah["riwayat_impor"] = session.query(RiwayatImpor).count()
    assert sesudah == awal
    assert sesudah["data_usaha_pertanian"] == 1450


def test_endpoint_skema_template_dan_kode_wilayah(admin_impor) -> None:
    client, session, headers = admin_impor

    resp = client.get("/api/admin/impor/skema", headers=headers)
    assert resp.status_code == 200, resp.text
    assert resp.json() == [dict(kolom) for kolom in SKEMA_KOLOM_IMPOR]
    assert [kolom["nama"] for kolom in resp.json()] == [
        "kode_wilayah",
        "subsektor",
        "tahun",
        "jumlah_usaha",
        "jumlah_gurem",
    ]
    for kolom in resp.json():
        assert set(kolom) == {"nama", "wajib", "tipe", "contoh", "aturan"}
        assert kolom["wajib"] is True
        assert kolom["contoh"]
        assert kolom["aturan"]

    # Template kosong: hanya header, ber-BOM, nama berkas benar.
    resp = client.get(
        "/api/admin/impor/template", params={"jenis": "kosong"}, headers=headers
    )
    assert resp.status_code == 200, resp.text
    assert resp.headers["content-type"].startswith("text/csv")
    assert (
        resp.headers["content-disposition"]
        == 'attachment; filename="template_impor_pertanian.csv"'
    )
    isi_kosong = resp.content
    baris_kosong = _baca_csv_response(isi_kosong)
    header = [kolom["nama"] for kolom in SKEMA_KOLOM_IMPOR]
    assert baris_kosong == [header]

    # Template kosong yang diisi satu baris valid lolos pratinjau.
    kode = _kecamatan(session)
    teks_terisi = isi_kosong.decode("utf-8-sig") + (
        f"{kode},Tanaman Pangan,2024,100,40\n"
    )
    body = _pratinjau(
        client, headers, teks_terisi.encode("utf-8"), "template_terisi.csv"
    ).json()
    assert body["valid"] is True
    assert body["jumlah_baris"] == 1
    assert body["kolom_hilang"] == []
    assert body["contoh_baris"] == [[kode, "Tanaman Pangan", "2024", "100", "40"]]

    # Template contoh: header + dua baris placeholder, ditolak validator.
    resp = client.get(
        "/api/admin/impor/template", params={"jenis": "contoh"}, headers=headers
    )
    assert resp.status_code == 200, resp.text
    assert (
        resp.headers["content-disposition"]
        == 'attachment; filename="template_impor_pertanian.csv"'
    )
    isi_contoh = resp.content
    baris_contoh = _baca_csv_response(isi_contoh)
    assert baris_contoh[0] == header
    assert len(baris_contoh) == 3
    assert all(len(baris) == len(header) for baris in baris_contoh)
    assert all(baris[0] == "0000000" for baris in baris_contoh[1:])
    semua_sel = [sel for baris in baris_contoh for sel in baris]
    assert not any(sel.startswith(("=", "+", "-", "@")) for sel in semua_sel)

    body = _pratinjau(
        client, headers, isi_contoh, "template_impor_pertanian.csv"
    ).json()
    assert body["valid"] is False
    assert body["kode_tidak_dikenal"] == ["0000000"]
    assert body["kolom_hilang"] == []
    galat_kode = [g for g in body["galat"] if g["kode"] == "kode_tidak_dikenal"]
    assert len(galat_kode) == 2
    assert {g["baris"] for g in galat_kode} == {2, 3}

    # Template contoh tidak dapat dikomit apa adanya.
    resp_komit = _komit(
        client,
        headers,
        isi_contoh,
        {"id_sumber": "1"},
        nama="template_impor_pertanian.csv",
    )
    assert resp_komit.status_code == 422
    detail = resp_komit.json()["detail"]
    assert detail["kode"] == "validasi_gagal"
    assert detail["kode_tidak_dikenal"] == ["0000000"]
    assert session.query(DataUsahaPertanian).count() == 1450
    assert session.query(RiwayatImpor).count() == 0

    # Nilai jenis selain kosong/contoh ditolak 422.
    resp = client.get(
        "/api/admin/impor/template", params={"jenis": "lain"}, headers=headers
    )
    assert resp.status_code == 422
    assert resp.json()["detail"]["kode"] == "jenis_tidak_valid"

    # Daftar kode wilayah: 290 baris kecamatan dengan kode sebagai teks.
    resp = client.get("/api/admin/impor/kode-wilayah", headers=headers)
    assert resp.status_code == 200, resp.text
    assert resp.headers["content-type"].startswith("text/csv")
    assert (
        resp.headers["content-disposition"]
        == 'attachment; filename="daftar_kode_wilayah.csv"'
    )
    baris_wilayah = _baca_csv_response(resp.content)
    assert baris_wilayah[0] == [
        "kode_kecamatan",
        "nama_kecamatan",
        "kode_kabupaten",
        "nama_kabupaten",
    ]
    data_wilayah = baris_wilayah[1:]
    assert len(data_wilayah) == 290
    assert all(len(baris) == 4 for baris in data_wilayah)
    assert all(
        len(baris[0]) == 7 and baris[0].isdigit() and len(baris[2]) == 4
        for baris in data_wilayah
    )
    assert [baris[0] for baris in data_wilayah] == sorted(
        baris[0] for baris in data_wilayah
    )
    kode_db = {
        kode
        for (kode,) in session.query(Wilayah.kode_wilayah)
        .filter(Wilayah.tingkat == "kecamatan")
        .all()
    }
    assert {baris[0] for baris in data_wilayah} == kode_db
    contoh = [baris for baris in data_wilayah if baris[0] == "1101010"]
    assert contoh == [["1101010", "Teupah Selatan", "1101", "Simeulue"]]
    semua_sel_wilayah = [sel for baris in baris_wilayah for sel in baris]
    assert not any(
        sel.startswith(("=", "+", "-", "@")) for sel in semua_sel_wilayah
    )
    assert session.query(DataUsahaPertanian).count() == 1450


def test_endpoint_baru_impor_wajib_token(admin_impor) -> None:
    client, session, _headers = admin_impor
    for path in (
        "/api/admin/impor/skema",
        "/api/admin/impor/template?jenis=kosong",
        "/api/admin/impor/template?jenis=contoh",
        "/api/admin/impor/kode-wilayah",
    ):
        resp = client.get(path)
        assert resp.status_code == 401, path
        assert resp.headers.get("www-authenticate") == "Bearer"
    assert session.query(DataUsahaPertanian).count() == 1450
