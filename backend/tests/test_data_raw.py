"""Cek berkas mentah Tahap 0 (pengujian Angka Acuan penuh menyusul tahap seed).

Kode wilayah selalu dibaca sebagai teks (string), tidak dikonversi ke angka.
"""

import csv
import json
from collections import Counter
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
RAW = REPO_ROOT / "data" / "raw"


def _read_csv(name: str) -> list[dict[str, str]]:
    with (RAW / name).open(newline="", encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh))


def test_berkas_raw_290_baris() -> None:
    assert len(_read_csv("pertanian_st2023_siap_upload.csv")) == 290
    klaster = _read_csv("hasil_klaster_kmeans_k4.csv")
    assert len(klaster) == 290
    assert Counter(row["klaster"] for row in klaster) == {"0": 89, "1": 104, "2": 76, "3": 21}


def test_himpunan_kode_kecamatan_identik_antarberkas() -> None:
    kode_pertanian = {row["kode_kec"] for row in _read_csv("pertanian_st2023_siap_upload.csv")}
    kode_klaster = {row["kode_kec"] for row in _read_csv("hasil_klaster_kmeans_k4.csv")}
    geojson = json.loads((RAW / "aceh_kecamatan_290.geojson").read_text(encoding="utf-8"))
    kode_geo = {f["properties"]["kode_kec_bps"] for f in geojson["features"]}
    pasangan = [
        ("pertanian vs klaster", kode_pertanian, kode_klaster),
        ("pertanian vs geojson", kode_pertanian, kode_geo),
        ("klaster vs geojson", kode_klaster, kode_geo),
    ]
    for _nama, a, b in pasangan:
        assert len(a - b) == 0
        assert len(b - a) == 0


def test_kode_wilayah_teks_dan_geojson() -> None:
    rows = _read_csv("pertanian_st2023_siap_upload.csv")
    assert all(len(row["kode_kec"]) == 7 and row["kode_kec"].isdigit() for row in rows)
    geojson = json.loads((RAW / "aceh_kecamatan_290.geojson").read_text(encoding="utf-8"))
    assert len(geojson["features"]) == 290
    kode_geo = {f["properties"]["kode_kec_bps"] for f in geojson["features"]}
    assert {row["kode_kec"] for row in rows} == kode_geo
