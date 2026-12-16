"""Pengujian reproduksi klaster Tahap 14A terhadap dua CSV di data/raw."""

import csv
from pathlib import Path

import numpy as np
import pytest

from app.klaster import KOLOM_FITUR, bangun_fitur, hitung_klaster

REPO_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = REPO_ROOT / "data" / "raw"


def _baca_csv(nama: str) -> list[dict[str, str]]:
    with (RAW_DIR / nama).open(newline="", encoding="utf-8-sig") as berkas:
        return list(csv.DictReader(berkas))


@pytest.fixture(scope="module")
def data_2023():
    pertanian = _baca_csv("pertanian_st2023_siap_upload.csv")
    acuan = _baca_csv("hasil_klaster_kmeans_k4.csv")
    fitur = bangun_fitur(pertanian)
    hasil = hitung_klaster(fitur, jumlah_cluster=4)
    return pertanian, acuan, fitur, hasil


def _peta_kode(rows, nilai) -> dict[str, object]:
    return {row["kode_kec"]: item for row, item in zip(rows, nilai)}


def test_hitung_klaster_2023_mencocokkan_seluruh_290_kecamatan(data_2023) -> None:
    pertanian, acuan, _fitur, hasil = data_2023

    label_per_kode = _peta_kode(pertanian, hasil["label"])
    assert len(label_per_kode) == 290

    salah = [
        row["kode_kec"]
        for row in acuan
        if label_per_kode[row["kode_kec"]] != int(row["klaster"])
    ]
    assert salah == []

    sebaran = np.bincount(hasil["label"], minlength=4).tolist()
    assert sebaran == [89, 104, 76, 21]
    assert round(hasil["variansi_pca"], 3) == 0.789
    assert round(hasil["silhouette"], 3) == 0.321


def test_jarak_cluster_cocok_dengan_perhitungan_ulang_pc_csv(data_2023) -> None:
    pertanian, acuan, _fitur, hasil = data_2023

    label_per_kode = _peta_kode(pertanian, hasil["label"])
    jarak_per_kode = _peta_kode(pertanian, hasil["jarak_cluster"])

    titik = {
        row["kode_kec"]: np.array(
            [float(row["pc1"]), float(row["pc2"]), float(row["pc3"])]
        )
        for row in acuan
    }
    label_acuan = {row["kode_kec"]: int(row["klaster"]) for row in acuan}

    pusat_acuan = {}
    for nomor in range(4):
        anggota = [
            titik[kode]
            for kode, label in label_acuan.items()
            if label == nomor
        ]
        pusat_acuan[nomor] = np.mean(anggota, axis=0)

    for kode, label in label_acuan.items():
        assert label_per_kode[kode] == label
        jarak_acuan = float(np.linalg.norm(titik[kode] - pusat_acuan[label]))
        assert jarak_per_kode[kode] == pytest.approx(jarak_acuan, abs=1e-3)


def test_hitung_klaster_deterministik(data_2023) -> None:
    _pertanian, _acuan, fitur, hasil = data_2023
    hasil_kedua = hitung_klaster(fitur, jumlah_cluster=4)

    np.testing.assert_array_equal(hasil["label"], hasil_kedua["label"])
    np.testing.assert_array_equal(
        hasil["jarak_cluster"], hasil_kedua["jarak_cluster"]
    )
    np.testing.assert_array_equal(
        hasil["skor_pca"], hasil_kedua["skor_pca"]
    )
    assert hasil["variansi_pca"] == hasil_kedua["variansi_pca"]
    assert hasil["silhouette"] == hasil_kedua["silhouette"]
    assert hasil["inersia"] == hasil_kedua["inersia"]


def test_masukan_tidak_sah_ditolak_dengan_galat_jelas(data_2023) -> None:
    _pertanian, _acuan, fitur, _hasil = data_2023

    negatif = fitur.copy()
    negatif[0, 0] = -1
    with pytest.raises(ValueError, match="negatif"):
        hitung_klaster(negatif, jumlah_cluster=4)

    mengandung_nan = fitur.copy()
    mengandung_nan[0, 1] = np.nan
    with pytest.raises(ValueError, match="NaN"):
        hitung_klaster(mengandung_nan, jumlah_cluster=4)

    with pytest.raises(ValueError, match="2 sampai 8"):
        hitung_klaster(fitur, jumlah_cluster=1)
    with pytest.raises(ValueError, match="2 sampai 8"):
        hitung_klaster(fitur, jumlah_cluster=9)

    with pytest.raises(ValueError, match="Jumlah baris"):
        hitung_klaster(fitur[:2], jumlah_cluster=4)

    with pytest.raises(ValueError, match="10 kolom"):
        hitung_klaster(fitur[:, :9], jumlah_cluster=4)


def test_bangun_fitur_memakai_urutan_kolom_tetap() -> None:
    baris = {
        kolom: indeks + 1 for indeks, kolom in enumerate(reversed(KOLOM_FITUR))
    }
    matriks = bangun_fitur([baris])
    assert matriks.shape == (1, 10)
    assert matriks[0].tolist() == [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]

    tanpa_kolom = dict(baris)
    tanpa_kolom.pop("gurem_perikanan")
    with pytest.raises(ValueError, match="tidak memiliki kolom"):
        bangun_fitur([tanpa_kolom])
