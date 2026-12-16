"""Pengujian hardening Tahap 15b: header keamanan dan log aksi admin."""

from __future__ import annotations

import logging
import re
import secrets
from datetime import date, datetime
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.admin import reset_pembatas_login
from app.core.database import get_db
from app.core.security import hash_sandi
from app.main import app
from app.models import (
    JenisSubsektor,
    PenggunaAdmin,
    ProsesCluster,
    SumberData,
    Wilayah,
)

SANDI_UJI = secrets.token_urlsafe(16)


@pytest.fixture()
def klien_admin(db_session, monkeypatch):
    reset_pembatas_login()
    monkeypatch.setenv("JWT_SECRET", secrets.token_urlsafe(48))
    db_session.add_all(
        [
            PenggunaAdmin(
                username="auditor",
                hash_sandi=hash_sandi(SANDI_UJI),
                aktif=True,
            ),
            SumberData(
                id_sumber=1,
                nama_dataset="Data Uji",
                instansi="BPS",
                url_sumber=None,
                tanggal_akses=date(2026, 1, 1),
            ),
            Wilayah(
                kode_wilayah="1101010",
                nama_wilayah="Kecamatan Uji",
                tingkat="kecamatan",
                kode_induk=None,
            ),
            JenisSubsektor(
                id_subsektor=1,
                nama_subsektor="Tanaman Pangan",
            ),
        ]
    )
    db_session.commit()
    app.dependency_overrides[get_db] = lambda: db_session
    client = TestClient(app)
    try:
        yield client, db_session
    finally:
        reset_pembatas_login()
        app.dependency_overrides.pop(get_db, None)


def test_header_keamanan_hadir_pada_respons_sukses_dan_galat() -> None:
    client = TestClient(app)
    for path in ("/health", "/api/config", "/tidak-ada"):
        response = client.get(path)
        assert response.headers.get("x-content-type-options") == "nosniff", path
        assert response.headers.get("referrer-policy") == "no-referrer", path
        csp = response.headers.get("content-security-policy")
        assert csp is not None, path
        assert "default-src 'self'" in csp
        assert "frame-ancestors 'none'" in csp
        assert "object-src 'none'" in csp
        assert "base-uri 'self'" in csp


def test_log_aksi_admin_login_impor_jalankan_terbitkan_hapus(
    klien_admin, caplog, monkeypatch
) -> None:
    client, session = klien_admin
    caplog.set_level(logging.INFO, logger="app.audit")
    monkeypatch.setattr(
        "app.admin_klaster.ambil_data_tahun",
        lambda _session, _tahun: SimpleNamespace(
            id_sumber=1, kode_wilayah=["1101010", "1101011"]
        ),
    )
    monkeypatch.setattr(
        "app.admin_klaster.jalankan_proses_latar", lambda *_a, **_k: None
    )

    login = client.post(
        "/api/admin/login",
        json={"username": "auditor", "password": SANDI_UJI},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    isi_csv = (
        "kode_wilayah,subsektor,tahun,jumlah_usaha,jumlah_gurem\n"
        "1101010,Tanaman Pangan,2024,100,40\n"
    ).encode("utf-8")
    komit = client.post(
        "/api/admin/impor/komit",
        headers=headers,
        files={"berkas": ("uji_2024.csv", isi_csv, "text/csv")},
        data={"mode": "tolak", "id_sumber": "1"},
    )
    assert komit.status_code == 200, komit.text

    jalankan = client.post(
        "/api/admin/cluster/jalankan",
        headers=headers,
        json={"tahun": 2024, "jumlah_cluster": 2},
    )
    assert jalankan.status_code == 200, jalankan.text
    id_proses = jalankan.json()["id_proses"]
    proses = session.get(ProsesCluster, id_proses)
    proses.status = "selesai"
    session.commit()

    terbitkan = client.post(
        f"/api/admin/cluster/{id_proses}/terbitkan", headers=headers
    )
    assert terbitkan.status_code == 200, terbitkan.text

    draf = ProsesCluster(
        id_sumber=1,
        tahun=2025,
        jumlah_cluster=4,
        algoritma="uji",
        variansi_pca=0.0,
        silhouette=0.0,
        pseudocount=0.5,
        n_init=50,
        random_state=42,
        tanggal_proses=datetime.now(),
        status="draft",
    )
    session.add(draf)
    session.commit()
    hapus = client.delete(
        f"/api/admin/cluster/{draf.id_proses}", headers=headers
    )
    assert hapus.status_code == 200, hapus.text

    pesan = [r.getMessage() for r in caplog.records if r.name == "app.audit"]
    for aksi in ("login", "impor", "jalankan", "terbitkan", "hapus"):
        cocok = [item for item in pesan if item.startswith(f"aksi={aksi} ")]
        assert len(cocok) == 1, (aksi, pesan)
        assert "pengguna=auditor" in cocok[0]
        assert re.search(
            r"waktu=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00",
            cocok[0],
        )
        assert SANDI_UJI not in cocok[0]
        assert token not in cocok[0]
