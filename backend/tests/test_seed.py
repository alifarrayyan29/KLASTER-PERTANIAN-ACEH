"""Pengujian seed terhadap SEMUA Angka Acuan di docs/SPEC_DATA.md.

Berjalan pada database tes terpisah (``db_session`` di conftest.py),
bukan database utama. Definisi turunan mengikuti SPEC_DATA:
persen gurem pangan per kecamatan (0 bila usaha nol), rata-rata adalah
rata-rata persen per kecamatan, komposisi adalah pangsa jumlah usaha.
"""

import importlib.util
import math
from collections import Counter, defaultdict
from pathlib import Path

import pytest

from app.models import (
    DataUsahaPertanian,
    HasilCluster,
    JenisSubsektor,
    ProsesCluster,
    Wilayah,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "seed", REPO_ROOT / "scripts" / "seed.py"
)
seed_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(seed_module)
seed_database = seed_module.seed_database
row_counts = seed_module.row_counts


@pytest.fixture()
def seeded_session(db_session):
    seed_database(db_session)
    db_session.commit()
    db_session.expire_all()
    return db_session


def _persen_gurem_per_kecamatan(session) -> dict[str, float]:
    persen: dict[str, float] = {}
    for row in session.query(DataUsahaPertanian).filter_by(id_subsektor=1).all():
        persen[row.kode_wilayah] = (
            0.0
            if row.jumlah_usaha == 0
            else row.jumlah_gurem / row.jumlah_usaha * 100
        )
    return persen


def _klaster_per_kecamatan(session) -> dict[str, int]:
    return {
        row.kode_wilayah: row.nomor_cluster
        for row in session.query(HasilCluster).all()
    }


def test_jumlah_baris_induk_dan_batas_wilayah(seeded_session) -> None:
    counts = row_counts(seeded_session)
    assert seeded_session.query(Wilayah).filter_by(tingkat="provinsi").count() == 1
    assert (
        seeded_session.query(Wilayah)
        .filter(Wilayah.tingkat.in_(["kabupaten", "kota"]))
        .count()
        == 23
    )
    assert seeded_session.query(Wilayah).filter_by(tingkat="kecamatan").count() == 290
    assert counts["data_usaha_pertanian"] == 1450
    assert counts["hasil_cluster"] == 290
    assert counts["sumber_data"] == 1
    assert counts["jenis_subsektor"] == 5
    assert counts["proses_cluster"] == 1
    assert counts["ref_cluster"] == 4

    kabupaten_kota = (
        seeded_session.query(Wilayah)
        .filter(Wilayah.tingkat.in_(["kabupaten", "kota"]))
        .all()
    )
    assert all(w.kode_induk == "11" for w in kabupaten_kota)

    kecamatan = seeded_session.query(Wilayah).filter_by(tingkat="kecamatan").all()
    assert len(kecamatan) == 290
    assert all(w.batas_wilayah is not None for w in kecamatan)
    assert all(
        isinstance(w.batas_wilayah, dict) and "type" in w.batas_wilayah
        for w in kecamatan
    )


def test_angka_acuan_total_dan_rata_rata_gurem(seeded_session) -> None:
    rows_pangan = (
        seeded_session.query(DataUsahaPertanian)
        .filter_by(id_subsektor=1)
        .all()
    )
    assert sum(r.jumlah_usaha for r in rows_pangan) == 465522
    persen = _persen_gurem_per_kecamatan(seeded_session)
    assert round(sum(persen.values()) / len(persen), 2) == 59.25


def test_angka_acuan_klaster(seeded_session) -> None:
    klaster = _klaster_per_kecamatan(seeded_session)
    assert Counter(klaster.values()) == {0: 89, 1: 104, 2: 76, 3: 21}

    persen = _persen_gurem_per_kecamatan(seeded_session)
    expected_gurem = {0: 63.8, 1: 75.3, 2: 42.4, 3: 21.3}
    for nomor, expected in expected_gurem.items():
        values = [persen[k] for k, c in klaster.items() if c == nomor]
        assert sum(values) / len(values) == pytest.approx(expected, abs=0.1)

    expected_komposisi = {
        0: [50.5, 10.4, 24.7, 14.0, 0.3],
        1: [45.9, 11.6, 17.8, 18.0, 6.8],
        2: [18.2, 14.0, 47.0, 14.9, 5.8],
        3: [2.0, 39.9, 54.4, 3.2, 0.4],
    }
    totals: dict[int, list[int]] = defaultdict(lambda: [0] * 5)
    for row in seeded_session.query(DataUsahaPertanian).all():
        totals[klaster[row.kode_wilayah]][row.id_subsektor - 1] += row.jumlah_usaha
    for nomor, expected in expected_komposisi.items():
        total = sum(totals[nomor])
        actual = [value / total * 100 for value in totals[nomor]]
        for got, want in zip(actual, expected):
            assert got == pytest.approx(want, abs=0.1)


def test_angka_acuan_subsektor_dominan(seeded_session) -> None:
    nama_subsektor = {
        row.id_subsektor: row.nama_subsektor
        for row in seeded_session.query(JenisSubsektor).all()
    }
    per_kecamatan: dict[str, list[DataUsahaPertanian]] = defaultdict(list)
    for row in seeded_session.query(DataUsahaPertanian).all():
        per_kecamatan[row.kode_wilayah].append(row)
    counter: Counter[str] = Counter()
    for rows in per_kecamatan.values():
        dominan = max(rows, key=lambda r: r.jumlah_usaha)
        counter[nama_subsektor[dominan.id_subsektor]] += 1
    assert sum(counter.values()) == 290
    assert counter["Tanaman Pangan"] == 165
    assert counter["Tanaman Pangan"] / 290 * 100 == pytest.approx(56.9, abs=0.1)
    assert counter["Perkebunan"] == 99
    assert counter["Perkebunan"] / 290 * 100 == pytest.approx(34.1, abs=0.1)


def test_angka_acuan_tujuh_kabupaten(seeded_session) -> None:
    nama_induk = {
        w.kode_wilayah: w.nama_wilayah for w in seeded_session.query(Wilayah).all()
    }
    kecamatan = (
        seeded_session.query(Wilayah).filter_by(tingkat="kecamatan").all()
    )
    per_kabupaten = Counter(nama_induk[w.kode_induk] for w in kecamatan)
    expected_terbanyak = {
        "Aceh Utara": 27,
        "Aceh Timur": 24,
        "Aceh Besar": 23,
        "Pidie": 23,
        "Aceh Selatan": 18,
        "Bireuen": 17,
        "Aceh Tenggara": 16,
    }
    for nama, jumlah in expected_terbanyak.items():
        assert per_kabupaten[nama] == jumlah

    klaster = _klaster_per_kecamatan(seeded_session)
    expected_matriks = {
        "Aceh Utara": [17, 9, 0, 1],
        "Aceh Timur": [10, 11, 3, 0],
        "Aceh Besar": [12, 9, 2, 0],
        "Pidie": [16, 7, 0, 0],
        "Aceh Selatan": [5, 4, 9, 0],
        "Bireuen": [5, 12, 0, 0],
        "Aceh Tenggara": [8, 4, 4, 0],
    }
    matriks: dict[str, list[int]] = defaultdict(lambda: [0] * 4)
    for w in kecamatan:
        matriks[nama_induk[w.kode_induk]][klaster[w.kode_wilayah]] += 1
    for nama, expected in expected_matriks.items():
        assert matriks[nama] == expected


def test_angka_acuan_proses(seeded_session) -> None:
    proses = seeded_session.query(ProsesCluster).one()
    assert proses.variansi_pca == pytest.approx(0.789)
    assert proses.silhouette == pytest.approx(0.321)
    assert proses.tahun == 2023
    assert proses.jumlah_cluster == 4
    assert proses.status == "terbit"
    assert proses.diterbitkan_pada is not None


def test_jarak_cluster_ke_centroid(seeded_session) -> None:
    rows = seeded_session.query(HasilCluster).all()
    assert len(rows) == 290
    assert all(math.isfinite(r.jarak_cluster) and r.jarak_cluster >= 0 for r in rows)

    import csv as _csv

    raw = REPO_ROOT / "data" / "raw" / "hasil_klaster_kmeans_k4.csv"
    with raw.open(newline="", encoding="utf-8-sig") as fh:
        raw_rows = list(_csv.DictReader(fh))
    grouped: dict[int, list[tuple[float, float, float]]] = defaultdict(list)
    for row in raw_rows:
        grouped[int(row["klaster"])].append(
            (float(row["pc1"]), float(row["pc2"]), float(row["pc3"]))
        )
    centroids = {
        cluster: tuple(
            sum(p[i] for p in points) / len(points) for i in range(3)
        )
        for cluster, points in grouped.items()
    }
    expected = {}
    for row in raw_rows:
        titik = (float(row["pc1"]), float(row["pc2"]), float(row["pc3"]))
        pusat = centroids[int(row["klaster"])]
        expected[row["kode_kec"]] = math.sqrt(
            sum((titik[i] - pusat[i]) ** 2 for i in range(3))
        )
    for row in rows:
        assert row.jarak_cluster == pytest.approx(expected[row.kode_wilayah], abs=1e-9)


def test_seed_idempotent(db_session) -> None:
    seed_database(db_session)
    db_session.commit()
    counts_first = row_counts(db_session)
    seed_database(db_session)
    db_session.commit()
    counts_second = row_counts(db_session)
    assert counts_first == counts_second
    assert counts_second == {
        "wilayah": 314,
        "sumber_data": 1,
        "jenis_subsektor": 5,
        "data_usaha_pertanian": 1450,
        "proses_cluster": 1,
        "ref_cluster": 4,
        "hasil_cluster": 290,
    }


def test_seed_kosong_menghasilkan_status_terbit(db_session) -> None:
    seed_database(db_session)
    db_session.commit()
    proses = db_session.query(ProsesCluster).one()
    assert proses.status == "terbit"
    assert proses.diterbitkan_pada is not None


def test_seed_ulang_mempertahankan_status_terbit(db_session) -> None:
    seed_database(db_session)
    db_session.commit()
    proses = db_session.query(ProsesCluster).one()
    waktu_terbit = proses.diterbitkan_pada
    counts_first = row_counts(db_session)

    seed_database(db_session)
    db_session.commit()
    db_session.expire_all()

    proses = db_session.query(ProsesCluster).one()
    assert proses.status == "terbit"
    assert proses.diterbitkan_pada == waktu_terbit
    assert row_counts(db_session) == counts_first


@pytest.mark.parametrize("status", ["draft", "berjalan", "selesai", "gagal"])
def test_seed_tidak_menimpa_status_proses_yang_sudah_ada(db_session, status) -> None:
    seed_database(db_session)
    db_session.commit()
    proses = db_session.query(ProsesCluster).one()
    proses.status = status
    db_session.commit()

    seed_database(db_session)
    db_session.commit()
    db_session.expire_all()

    assert db_session.query(ProsesCluster).one().status == status
