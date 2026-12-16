"""Pengujian siklus proses klaster admin (Tahap 14B)."""

import csv
import importlib.util
import secrets
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import get_db
from app.core.security import buat_token, hash_sandi
from app.main import app
from app.models import (
    Base,
    DataUsahaPertanian,
    HasilCluster,
    JenisSubsektor,
    PenggunaAdmin,
    ProsesCluster,
    RefCluster,
    SumberData,
)
from app.services_klaster import PESAN_TERHENTI

REPO_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = REPO_ROOT / "data" / "raw"

_spec = importlib.util.spec_from_file_location(
    "seed", REPO_ROOT / "scripts" / "seed.py"
)
seed_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed_module)

NAMA_SUBSEKTOR = [
    "Tanaman Pangan",
    "Hortikultura",
    "Perkebunan",
    "Peternakan",
    "Perikanan",
]


def _baca_acuan_2023() -> dict[str, int]:
    with (RAW_DIR / "hasil_klaster_kmeans_k4.csv").open(
        newline="", encoding="utf-8-sig"
    ) as berkas:
        return {
            row["kode_kec"]: int(row["klaster"])
            for row in csv.DictReader(berkas)
        }


@pytest.fixture()
def ctx(test_engine, monkeypatch):
    """Database tes berisi seed 2023, admin, dan sesi latar berbagi engine."""
    with test_engine.begin() as conn:
        tables = ", ".join(Base.metadata.tables)
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))

    session = Session(test_engine)
    seed_module.seed_database(session)
    session.commit()

    monkeypatch.setenv("JWT_SECRET", secrets.token_urlsafe(48))
    session.add(
        PenggunaAdmin(
            username="admin",
            hash_sandi=hash_sandi(secrets.token_urlsafe(8)),
            aktif=True,
        )
    )
    session.commit()
    token, _ = buat_token("admin")

    factory = sessionmaker(bind=test_engine, expire_on_commit=False)
    monkeypatch.setattr(
        "app.services_klaster.get_session_factory", lambda *a, **k: factory
    )
    app.dependency_overrides[get_db] = lambda: session
    client = TestClient(app)
    try:
        yield SimpleNamespace(
            client=client,
            session=session,
            engine=test_engine,
            factory=factory,
            headers={"Authorization": f"Bearer {token}"},
        )
    finally:
        app.dependency_overrides.pop(get_db, None)
        session.close()


def _jalankan(ctx, tahun: int = 2023, jumlah_cluster: int = 4, **params) -> int:
    respons = ctx.client.post(
        "/api/admin/cluster/jalankan",
        json={"tahun": tahun, "jumlah_cluster": jumlah_cluster, **params},
        headers=ctx.headers,
    )
    assert respons.status_code == 200, respons.text
    return respons.json()["id_proses"]


def _rinci(ctx, id_proses: int) -> dict:
    respons = ctx.client.get(
        f"/api/admin/cluster/{id_proses}", headers=ctx.headers
    )
    assert respons.status_code == 200, respons.text
    return respons.json()


def _label_per_kode(ctx, id_proses: int) -> dict[str, int]:
    ctx.session.expire_all()
    return {
        row.kode_wilayah: row.nomor_cluster
        for row in ctx.session.query(HasilCluster)
        .filter(HasilCluster.id_proses == id_proses)
        .all()
    }


def _proses_langsung(
    ctx, status: str, tahun: int = 2023, jumlah_cluster: int = 4
) -> ProsesCluster:
    sumber = ctx.session.query(SumberData).order_by(SumberData.id_sumber).first()
    proses = ProsesCluster(
        id_sumber=sumber.id_sumber,
        tahun=tahun,
        jumlah_cluster=jumlah_cluster,
        algoritma="uji",
        variansi_pca=0.0,
        silhouette=0.0,
        pseudocount=0.5,
        n_init=50,
        random_state=42,
        tanggal_proses=datetime.now(),
        status=status,
    )
    ctx.session.add(proses)
    ctx.session.commit()
    return proses


def _csv_empat_tahun(kode: list[str], dominan: str) -> bytes:
    baris = ["kode_wilayah,subsektor,tahun,jumlah_usaha,jumlah_gurem"]
    for indeks, kode_wilayah in enumerate(kode):
        for subsektor in NAMA_SUBSEKTOR:
            usaha = 1000 + indeks if subsektor == dominan else 10
            baris.append(
                f"{kode_wilayah},{subsektor},2024,{usaha},0"
            )
    return ("\n".join(baris) + "\n").encode("utf-8")


def test_jalankan_2023_mereproduksi_angka_acuan(ctx) -> None:
    id_proses = _jalankan(ctx)
    rinci = _rinci(ctx, id_proses)

    assert rinci["status"] == "selesai"
    assert rinci["jumlah_cluster"] == 4
    assert rinci["pseudocount"] == pytest.approx(0.5)
    assert rinci["n_init"] == 50
    assert rinci["random_state"] == 42
    assert round(rinci["variansi_pca"], 3) == 0.789
    assert round(rinci["silhouette"], 3) == 0.321
    assert rinci["jumlah_kecamatan"] == 290

    sebaran = {
        item["nomor_cluster"]: item["jumlah_kecamatan"]
        for item in rinci["sebaran"]
    }
    assert sebaran == {0: 89, 1: 104, 2: 76, 3: 21}

    acuan = _baca_acuan_2023()
    label = _label_per_kode(ctx, id_proses)
    assert len(label) == 290
    assert [kode for kode in acuan if label[kode] != acuan[kode]] == []

    # Ref disalin dari proses terbit 2023 berjumlah klaster sama.
    assert rinci["nama_disalin"] is True
    assert rinci["ref_cluster"][0]["nama_cluster"] == "Lumbung Pangan"
    assert len(rinci["ref_cluster"]) == 4


def test_parameter_non_bawaan_tersimpan(ctx) -> None:
    id_proses = _jalankan(ctx, random_state=7, n_init=10)
    rinci = _rinci(ctx, id_proses)

    assert rinci["random_state"] == 7
    assert rinci["n_init"] == 10
    assert rinci["pseudocount"] == pytest.approx(0.5)
    assert rinci["status"] == "selesai"

    ctx.session.expire_all()
    baris = ctx.session.get(ProsesCluster, id_proses)
    assert baris.random_state == 7
    assert baris.n_init == 10


def test_dua_kali_jalan_menghasilkan_hasil_identik(ctx) -> None:
    pertama = _jalankan(ctx, random_state=7, n_init=10)
    kedua = _jalankan(ctx, random_state=7, n_init=10)

    ctx.session.expire_all()
    hasil = {
        id_proses: {
            (row.kode_wilayah, row.nomor_cluster, row.jarak_cluster)
            for row in ctx.session.query(HasilCluster)
            .filter(HasilCluster.id_proses == id_proses)
            .all()
        }
        for id_proses in (pertama, kedua)
    }
    assert hasil[pertama] == hasil[kedua]

    rinci_pertama = _rinci(ctx, pertama)
    rinci_kedua = _rinci(ctx, kedua)
    assert rinci_pertama["variansi_pca"] == rinci_kedua["variansi_pca"]
    assert rinci_pertama["silhouette"] == rinci_kedua["silhouette"]
    assert rinci_pertama["sebaran"] == rinci_kedua["sebaran"]


def test_masukan_tidak_sah_ditolak(ctx) -> None:
    def jalankan(tahun: int, jumlah_cluster: int):
        return ctx.client.post(
            "/api/admin/cluster/jalankan",
            json={"tahun": tahun, "jumlah_cluster": jumlah_cluster},
            headers=ctx.headers,
        )

    kosong = jalankan(2030, 4)
    assert kosong.status_code == 422
    assert kosong.json()["detail"]["kode"] == "data_kosong"

    for jumlah_cluster in (1, 9):
        luar = jalankan(2023, jumlah_cluster)
        assert luar.status_code == 422

    sumber = ctx.session.query(SumberData).first()
    kode = (
        ctx.session.query(DataUsahaPertanian.kode_wilayah)
        .order_by(DataUsahaPertanian.kode_wilayah)
        .first()
        .kode_wilayah
    )
    for id_subsektor in (1, 2, 3, 4):
        ctx.session.add(
            DataUsahaPertanian(
                kode_wilayah=kode,
                id_subsektor=id_subsektor,
                tahun=2031,
                jumlah_usaha=10,
                jumlah_gurem=0,
                id_sumber=sumber.id_sumber,
            )
        )
    ctx.session.commit()
    tidak_lengkap = jalankan(2031, 4)
    assert tidak_lengkap.status_code == 422
    assert tidak_lengkap.json()["detail"]["kode"] == "data_tidak_lengkap"

    id_subsektor = [
        row.id_subsektor
        for row in ctx.session.query(JenisSubsektor)
        .order_by(JenisSubsektor.id_subsektor)
        .all()
    ]
    for nomor in id_subsektor:
        ctx.session.add(
            DataUsahaPertanian(
                kode_wilayah=kode,
                id_subsektor=nomor,
                tahun=2032,
                jumlah_usaha=10,
                jumlah_gurem=0,
                id_sumber=sumber.id_sumber,
            )
        )
    ctx.session.commit()
    terlalu_banyak = jalankan(2032, 2)
    assert terlalu_banyak.status_code == 422
    assert (
        terlalu_banyak.json()["detail"]["kode"]
        == "jumlah_cluster_melebihi_kecamatan"
    )


def test_proses_ganda_tahun_sama_ditolak(ctx) -> None:
    _proses_langsung(ctx, "berjalan")

    respons = ctx.client.post(
        "/api/admin/cluster/jalankan",
        json={"tahun": 2023, "jumlah_cluster": 4},
        headers=ctx.headers,
    )
    assert respons.status_code == 409
    assert respons.json()["detail"]["kode"] == "proses_berjalan"


def test_kegagalan_di_tengah_eksekusi_menandai_gagal(ctx) -> None:
    def gagal(*_args, **_kwargs):
        raise RuntimeError("uji gagal di tengah")

    patch = pytest.MonkeyPatch()
    patch.setattr("app.services_klaster.hitung_klaster", gagal)
    try:
        id_proses = _jalankan(ctx)
    finally:
        patch.undo()

    rinci = _rinci(ctx, id_proses)
    assert rinci["status"] == "gagal"
    assert "uji gagal di tengah" in rinci["pesan_galat"]
    assert rinci["ref_cluster"] == []
    assert rinci["sebaran"] == []

    ctx.session.expire_all()
    assert (
        ctx.session.query(HasilCluster)
        .filter(HasilCluster.id_proses == id_proses)
        .count()
        == 0
    )
    assert (
        ctx.session.query(RefCluster)
        .filter(RefCluster.id_proses == id_proses)
        .count()
        == 0
    )

    # Proses gagal tidak menghalangi percobaan berikutnya pada tahun sama.
    id_kedua = _jalankan(ctx)
    assert _rinci(ctx, id_kedua)["status"] == "selesai"


def test_proses_berjalan_tertinggal_ditandai_gagal_saat_start(ctx) -> None:
    proses = _proses_langsung(ctx, "berjalan")
    id_proses = proses.id_proses
    ctx.session.close()

    with TestClient(app):
        pass

    sesi_baru = Session(ctx.engine)
    try:
        baris = sesi_baru.get(ProsesCluster, id_proses)
        assert baris.status == "gagal"
        assert baris.pesan_galat == PESAN_TERHENTI
    finally:
        sesi_baru.close()


def test_transisi_status_terbit_dan_urutan_penurunan(ctx) -> None:
    pertama = _jalankan(ctx)
    terbit = ctx.client.post(
        f"/api/admin/cluster/{pertama}/terbitkan", headers=ctx.headers
    )
    assert terbit.status_code == 200, terbit.text
    assert terbit.json()["status"] == "terbit"
    assert terbit.json()["diterbitkan_pada"] is not None

    kedua = _jalankan(ctx)
    terbit_kedua = ctx.client.post(
        f"/api/admin/cluster/{kedua}/terbitkan", headers=ctx.headers
    )
    assert terbit_kedua.status_code == 200, terbit_kedua.text

    ctx.session.expire_all()
    assert ctx.session.get(ProsesCluster, pertama).status == "selesai"
    assert ctx.session.get(ProsesCluster, kedua).status == "terbit"

    ulang = ctx.client.post(
        f"/api/admin/cluster/{kedua}/terbitkan", headers=ctx.headers
    )
    assert ulang.status_code == 409

    gagal = _proses_langsung(ctx, "gagal", tahun=2024)
    dari_gagal = ctx.client.post(
        f"/api/admin/cluster/{gagal.id_proses}/terbitkan", headers=ctx.headers
    )
    assert dari_gagal.status_code == 409


def test_sunting_ref_dan_penolakan_setelah_terbit(ctx) -> None:
    id_proses = _jalankan(ctx)

    sunting = ctx.client.patch(
        f"/api/admin/cluster/{id_proses}/ref",
        json={
            "ref_cluster": [
                {
                    "nomor_cluster": 0,
                    "nama_cluster": "  Klaster Uji  ",
                    "deskripsi": "  deskripsi uji  ",
                },
                {"nomor_cluster": 1, "nama_cluster": "Klaster Satu"},
            ]
        },
        headers=ctx.headers,
    )
    assert sunting.status_code == 200, sunting.text
    refs = sunting.json()["ref_cluster"]
    assert refs[0] == {
        "nomor_cluster": 0,
        "nama_cluster": "Klaster Uji",
        "deskripsi": "deskripsi uji",
    }
    assert refs[1]["nama_cluster"] == "Klaster Satu"
    assert refs[1]["deskripsi"] == ""
    assert len(refs) == 4

    ganda = ctx.client.patch(
        f"/api/admin/cluster/{id_proses}/ref",
        json=[
            {"nomor_cluster": 0, "nama_cluster": "A"},
            {"nomor_cluster": 0, "nama_cluster": "B"},
        ],
        headers=ctx.headers,
    )
    assert ganda.status_code == 422

    tidak_ada = ctx.client.patch(
        f"/api/admin/cluster/{id_proses}/ref",
        json={"ref_cluster": [{"nomor_cluster": 9, "nama_cluster": "X"}]},
        headers=ctx.headers,
    )
    assert tidak_ada.status_code == 422

    assert (
        ctx.client.post(
            f"/api/admin/cluster/{id_proses}/terbitkan", headers=ctx.headers
        ).status_code
        == 200
    )
    ditolak = ctx.client.patch(
        f"/api/admin/cluster/{id_proses}/ref",
        json={"ref_cluster": [{"nomor_cluster": 0, "nama_cluster": "X"}]},
        headers=ctx.headers,
    )
    assert ditolak.status_code == 409


def test_hapus_proses_hanya_status_tertentu(ctx) -> None:
    selesai = _jalankan(ctx)
    hapus = ctx.client.delete(
        f"/api/admin/cluster/{selesai}", headers=ctx.headers
    )
    assert hapus.status_code == 200
    assert hapus.json()["dihapus"] is True

    ctx.session.expire_all()
    assert ctx.session.get(ProsesCluster, selesai) is None
    assert (
        ctx.session.query(HasilCluster)
        .filter(HasilCluster.id_proses == selesai)
        .count()
        == 0
    )
    assert (
        ctx.session.query(RefCluster)
        .filter(RefCluster.id_proses == selesai)
        .count()
        == 0
    )

    hilang = ctx.client.delete(
        f"/api/admin/cluster/{selesai}", headers=ctx.headers
    )
    assert hilang.status_code == 404

    terbit = _jalankan(ctx)
    ctx.client.post(
        f"/api/admin/cluster/{terbit}/terbitkan", headers=ctx.headers
    )
    tolak_terbit = ctx.client.delete(
        f"/api/admin/cluster/{terbit}", headers=ctx.headers
    )
    assert tolak_terbit.status_code == 409

    berjalan = _proses_langsung(ctx, "berjalan", tahun=2025)
    tolak_berjalan = ctx.client.delete(
        f"/api/admin/cluster/{berjalan.id_proses}", headers=ctx.headers
    )
    assert tolak_berjalan.status_code == 409


def test_daftar_proses_memuat_semua_status(ctx) -> None:
    selesai = _jalankan(ctx)
    gagal = _proses_langsung(ctx, "gagal", tahun=2024)

    respons = ctx.client.get("/api/admin/cluster", headers=ctx.headers)
    assert respons.status_code == 200
    daftar = {item["id_proses"]: item for item in respons.json()}
    assert daftar[selesai]["status"] == "selesai"
    assert daftar[gagal.id_proses]["status"] == "gagal"
    # Proses terbit hasil seed ikut terdaftar.
    assert any(item["status"] == "terbit" for item in daftar.values())


def test_impor_timpa_lalu_klaster_memakai_data_baru(ctx) -> None:
    kode = [
        row.kode_wilayah
        for row in ctx.session.query(DataUsahaPertanian.kode_wilayah)
        .distinct()
        .order_by(DataUsahaPertanian.kode_wilayah)
        .limit(5)
        .all()
    ]
    sumber = ctx.session.query(SumberData).first()
    kelompok_pangan = set(kode[:3])

    def impor(isi: bytes) -> None:
        respons = ctx.client.post(
            "/api/admin/impor/komit",
            files={"berkas": ("uji_2024.csv", isi, "text/csv")},
            data={"mode": "timpa", "id_sumber": str(sumber.id_sumber)},
            headers=ctx.headers,
        )
        assert respons.status_code == 200, respons.text

    def kelompok(dominan_pangan: set[str]) -> bytes:
        baris = ["kode_wilayah,subsektor,tahun,jumlah_usaha,jumlah_gurem"]
        for indeks, kode_wilayah in enumerate(kode):
            pangan_tinggi = kode_wilayah in dominan_pangan
            for subsektor in NAMA_SUBSEKTOR:
                tinggi = (subsektor == "Tanaman Pangan") == pangan_tinggi
                usaha = 1000 + indeks if tinggi else 10
                baris.append(
                    f"{kode_wilayah},{subsektor},2024,{usaha},0"
                )
        return ("\n".join(baris) + "\n").encode("utf-8")

    impor(kelompok(kelompok_pangan))
    pertama = _jalankan(ctx, tahun=2024, jumlah_cluster=2)
    label_pertama = _label_per_kode(ctx, pertama)
    assert {label_pertama[k] for k in kelompok_pangan} == {0}
    assert {label_pertama[k] for k in set(kode) - kelompok_pangan} == {1}

    impor(kelompok(set(kode) - kelompok_pangan))
    kedua = _jalankan(ctx, tahun=2024, jumlah_cluster=2)
    label_kedua = _label_per_kode(ctx, kedua)
    assert {label_kedua[k] for k in kelompok_pangan} == {1}
    assert {label_kedua[k] for k in set(kode) - kelompok_pangan} == {0}


def test_semua_rute_tanpa_token_401(ctx) -> None:
    rute = [
        ("post", "/api/admin/cluster/jalankan", {"tahun": 2023, "jumlah_cluster": 4}),
        ("get", "/api/admin/cluster", None),
        ("get", "/api/admin/cluster/1", None),
        (
            "patch",
            "/api/admin/cluster/1/ref",
            {"ref_cluster": [{"nomor_cluster": 0, "nama_cluster": "X"}]},
        ),
        ("post", "/api/admin/cluster/1/terbitkan", None),
        ("delete", "/api/admin/cluster/1", None),
    ]
    for metode, jalur, body in rute:
        respons = getattr(ctx.client, metode)(
            jalur, json=body
        ) if body is not None else getattr(ctx.client, metode)(jalur)
        assert respons.status_code == 401, (metode, jalur, respons.text)


def test_proses_non_terbit_tidak_mengubah_dashboard_publik(ctx) -> None:
    _jalankan(ctx)
    gagal = _proses_langsung(ctx, "gagal", tahun=2025)
    ctx.session.commit()

    tahun = ctx.client.get("/api/tahun")
    assert tahun.json() == {"daftar_tahun": [2023], "tahun_bawaan": 2023}

    ringkasan = ctx.client.get("/api/ringkasan")
    assert ringkasan.status_code == 200
    assert ringkasan.json()["jumlah_kecamatan"] == 290

    profil = ctx.client.get("/api/profil-klaster")
    assert profil.status_code == 200
    assert len(profil.json()) == 4
    assert gagal.status == "gagal"
