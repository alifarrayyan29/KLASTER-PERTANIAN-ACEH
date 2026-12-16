"""Constraint skema: FK, unik, dan check gurem harus menolak pelanggaran.

Pengujian database memakai database tes terpisah melalui fixture
``db_session`` (lihat conftest.py). Pengujian metadata tidak butuh database.
"""

from datetime import date, datetime

import pytest
from sqlalchemy.exc import IntegrityError

from app.models import (
    Base,
    DataUsahaPertanian,
    HasilCluster,
    JenisSubsektor,
    ProsesCluster,
    SumberData,
    Wilayah,
)


def _induk(session) -> tuple[Wilayah, JenisSubsektor, SumberData]:
    wilayah = Wilayah(kode_wilayah="1101010", nama_wilayah="Teupah Selatan", tingkat="kecamatan")
    subsektor = JenisSubsektor(nama_subsektor="Tanaman Pangan")
    sumber = SumberData(
        nama_dataset="Sensus Pertanian 2023: usaha dan usaha gurem per kecamatan",
        instansi="BPS (klasifikasi sumber perlu dikonfirmasi pemilik data)",
        url_sumber=None,
        tanggal_akses=date(2023, 1, 1),
    )
    session.add_all([wilayah, subsektor, sumber])
    session.flush()
    return wilayah, subsektor, sumber


def _proses(session, sumber: SumberData) -> ProsesCluster:
    proses = ProsesCluster(
        id_sumber=sumber.id_sumber,
        tahun=2023,
        jumlah_cluster=4,
        algoritma="K-Means pada skor PCA hasil transformasi CLR",
        variansi_pca=0.789,
        silhouette=0.321,
        tanggal_proses=datetime(2023, 1, 1),
        status="selesai",
    )
    session.add(proses)
    session.flush()
    return proses


def test_skema_persis_tujuh_tabel() -> None:
    expected = {
        "wilayah": {
            "kode_wilayah", "nama_wilayah", "tingkat", "kode_induk",
            "latitude", "longitude", "batas_wilayah",
        },
        "sumber_data": {"id_sumber", "nama_dataset", "instansi", "url_sumber", "tanggal_akses"},
        "jenis_subsektor": {"id_subsektor", "nama_subsektor"},
        "data_usaha_pertanian": {
            "id_data_usaha", "kode_wilayah", "id_subsektor", "tahun",
            "jumlah_usaha", "jumlah_gurem", "id_sumber",
        },
        "proses_cluster": {
            "id_proses", "id_sumber", "tahun", "jumlah_cluster", "algoritma",
            "variansi_pca", "silhouette", "pseudocount", "n_init",
            "random_state", "tanggal_proses", "status", "diterbitkan_pada",
            "pesan_galat",
        },
        "ref_cluster": {"id_ref", "id_proses", "nomor_cluster", "nama_cluster", "deskripsi"},
        "hasil_cluster": {"id_hasil", "id_proses", "kode_wilayah", "nomor_cluster", "jarak_cluster"},
        "pengguna_admin": {"id", "username", "hash_sandi", "aktif", "dibuat_pada"},
        "riwayat_impor": {
            "id_impor", "berkas", "tahun", "jumlah_baris", "id_sumber",
            "pengguna", "waktu",
        },
    }
    assert set(Base.metadata.tables) == set(expected)
    for table_name, columns in expected.items():
        assert set(Base.metadata.tables[table_name].columns.keys()) == columns
    index_names = {
        index.name
        for table in Base.metadata.tables.values()
        for index in table.indexes
    }
    assert {"ix_wilayah_kode_induk", "ix_hasil_cluster_nomor_cluster", "ix_data_usaha_pertanian_tahun", "ix_proses_cluster_tahun", "uq_proses_cluster_berjalan_per_tahun"} <= index_names


def test_fk_ditolak(db_session) -> None:
    wilayah, subsektor, sumber = _induk(db_session)
    db_session.add(
        DataUsahaPertanian(
            kode_wilayah=wilayah.kode_wilayah,
            id_subsektor=subsektor.id_subsektor,
            tahun=2023,
            jumlah_usaha=10,
            jumlah_gurem=5,
            id_sumber=999999,
        )
    )
    with pytest.raises(IntegrityError):
        db_session.flush()


def test_gurem_melebihi_usaha_ditolak(db_session) -> None:
    wilayah, subsektor, sumber = _induk(db_session)
    db_session.add(
        DataUsahaPertanian(
            kode_wilayah=wilayah.kode_wilayah,
            id_subsektor=subsektor.id_subsektor,
            tahun=2023,
            jumlah_usaha=10,
            jumlah_gurem=11,
            id_sumber=sumber.id_sumber,
        )
    )
    with pytest.raises(IntegrityError):
        db_session.flush()


def test_unik_data_usaha_ditolak(db_session) -> None:
    wilayah, subsektor, sumber = _induk(db_session)
    db_session.add(
        DataUsahaPertanian(
            kode_wilayah=wilayah.kode_wilayah,
            id_subsektor=subsektor.id_subsektor,
            tahun=2023,
            jumlah_usaha=10,
            jumlah_gurem=5,
            id_sumber=sumber.id_sumber,
        )
    )
    db_session.flush()
    db_session.add(
        DataUsahaPertanian(
            kode_wilayah=wilayah.kode_wilayah,
            id_subsektor=subsektor.id_subsektor,
            tahun=2023,
            jumlah_usaha=20,
            jumlah_gurem=5,
            id_sumber=sumber.id_sumber,
        )
    )
    with pytest.raises(IntegrityError):
        db_session.flush()


def test_unik_hasil_cluster_ditolak(db_session) -> None:
    wilayah, _subsektor, sumber = _induk(db_session)
    proses = _proses(db_session, sumber)
    db_session.add(
        HasilCluster(
            id_proses=proses.id_proses,
            kode_wilayah=wilayah.kode_wilayah,
            nomor_cluster=0,
            jarak_cluster=1.5,
        )
    )
    db_session.flush()
    db_session.add(
        HasilCluster(
            id_proses=proses.id_proses,
            kode_wilayah=wilayah.kode_wilayah,
            nomor_cluster=1,
            jarak_cluster=2.5,
        )
    )
    with pytest.raises(IntegrityError):
        db_session.flush()
