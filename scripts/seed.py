"""Seed database dari berkas di ``data/raw`` sesuai docs/SPEC_DATA.md.

Idempotent: aman dijalankan berulang (upsert berdasarkan kunci natural),
jumlah baris selalu 1 provinsi + 23 kabupaten/kota + 290 kecamatan,
5 subsektor, 1 sumber, 1.450 data usaha, 1 proses, 4 ref klaster,
dan 290 hasil klaster. Pada database baru proses 2023 dibuat berstatus
``terbit``; bila proses 2023 sudah ada, status dan ``diterbitkan_pada``
yang ada tidak ditimpa.

Jalankan (dari root repo):

    backend\\.venv\\Scripts\\python.exe scripts\\seed.py

Membaca ``DATABASE_URL`` dari ``.env``. Kode wilayah selalu dibaca
sebagai teks (string), tidak pernah dikonversi ke angka.
"""

from __future__ import annotations

import csv
import json
import math
import sys
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
RAW_DIR = REPO_ROOT / "data" / "raw"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy.orm import Session  # noqa: E402

from app.core.database import get_database_url, get_engine, get_session_factory  # noqa: E402
from app.models import (  # noqa: E402
    DataUsahaPertanian,
    HasilCluster,
    JenisSubsektor,
    ProsesCluster,
    RefCluster,
    SumberData,
    Wilayah,
)

SUBSEKTOR = [
    (1, "Tanaman Pangan", "usaha_tanaman_pangan", "gurem_tanaman_pangan"),
    (2, "Hortikultura", "usaha_hortikultura", "gurem_hortikultura"),
    (3, "Perkebunan", "usaha_perkebunan", "gurem_perkebunan"),
    (4, "Peternakan", "usaha_peternakan", "gurem_peternakan"),
    (5, "Perikanan", "usaha_perikanan", "gurem_perikanan"),
]

REF_CLUSTER = [
    (0, "Lumbung Pangan", "sentra tanaman pangan"),
    (1, "Pangan-Peternakan-Perikanan", "wilayah pangan, peternakan, dan perikanan"),
    (2, "Perkebunan Campuran Pesisir Barat-Selatan dan Kepulauan", "perkebunan pesisir barat-selatan dan kepulauan"),
    (3, "Perkebunan-Hortikultura Dataran Tinggi", "dataran tinggi"),
]

TAHUN = 2023
ALGORITMA = "K-Means pada skor PCA hasil transformasi CLR"


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh))


def _upsert(
    session: Session,
    model,
    filters: dict,
    values: dict,
    pertahankan_jika_ada: tuple[str, ...] = (),
):
    obj = session.query(model).filter_by(**filters).one_or_none()
    if obj is None:
        obj = model(**filters, **values)
        session.add(obj)
    else:
        for key, value in values.items():
            if key in pertahankan_jika_ada:
                continue
            setattr(obj, key, value)
    session.flush()
    return obj


def _centroids(rows: list[dict[str, str]]) -> dict[int, tuple[float, float, float]]:
    grouped: dict[int, list[tuple[float, float, float]]] = defaultdict(list)
    for row in rows:
        grouped[int(row["klaster"])].append(
            (float(row["pc1"]), float(row["pc2"]), float(row["pc3"]))
        )
    return {
        cluster: tuple(
            sum(point[i] for point in points) / len(points) for i in range(3)
        )
        for cluster, points in grouped.items()
    }


def seed_database(session: Session, raw_dir: Path = RAW_DIR) -> dict[str, int]:
    pertanian = _read_csv(raw_dir / "pertanian_st2023_siap_upload.csv")
    klaster = _read_csv(raw_dir / "hasil_klaster_kmeans_k4.csv")
    geojson = json.loads(
        (raw_dir / "aceh_kecamatan_290.geojson").read_text(encoding="utf-8")
    )
    geometries = {
        feature["properties"]["kode_kec_bps"]: feature["geometry"]
        for feature in geojson["features"]
    }

    for id_subsektor, nama_subsektor, _usaha, _gurem in SUBSEKTOR:
        _upsert(
            session,
            JenisSubsektor,
            {"id_subsektor": id_subsektor},
            {"nama_subsektor": nama_subsektor},
        )

    sumber = _upsert(
        session,
        SumberData,
        {"nama_dataset": "Sensus Pertanian 2023: usaha dan usaha gurem per kecamatan"},
        {
            "instansi": "BPS (klasifikasi sumber perlu dikonfirmasi pemilik data)",
            "url_sumber": None,
            "tanggal_akses": date.today(),
        },
    )

    _upsert(
        session,
        Wilayah,
        {"kode_wilayah": "11"},
        {
            "nama_wilayah": "Aceh",
            "tingkat": "provinsi",
            "kode_induk": None,
            "latitude": None,
            "longitude": None,
            "batas_wilayah": None,
        },
    )

    kabupaten: dict[str, str] = {}
    for row in pertanian:
        kabupaten[row["kode_kab"]] = row["nama_kab"]
    for kode_kab, nama_kab in sorted(kabupaten.items()):
        if nama_kab.startswith("Kota "):
            nama_wilayah, tingkat = nama_kab, "kota"
        else:
            nama_wilayah = nama_kab.removeprefix("Kabupaten ")
            tingkat = "kabupaten"
        _upsert(
            session,
            Wilayah,
            {"kode_wilayah": kode_kab},
            {
                "nama_wilayah": nama_wilayah,
                "tingkat": tingkat,
                "kode_induk": "11",
                "latitude": None,
                "longitude": None,
                "batas_wilayah": None,
            },
        )

    for row in pertanian:
        _upsert(
            session,
            Wilayah,
            {"kode_wilayah": row["kode_kec"]},
            {
                "nama_wilayah": row["nama_kec"],
                "tingkat": "kecamatan",
                "kode_induk": row["kode_kab"],
                "latitude": float(row["latitude"]),
                "longitude": float(row["longitude"]),
                "batas_wilayah": geometries.get(row["kode_kec"]),
            },
        )

    for row in pertanian:
        for id_subsektor, _nama, kolom_usaha, kolom_gurem in SUBSEKTOR:
            _upsert(
                session,
                DataUsahaPertanian,
                {
                    "kode_wilayah": row["kode_kec"],
                    "id_subsektor": id_subsektor,
                    "tahun": TAHUN,
                },
                {
                    "jumlah_usaha": int(row[kolom_usaha]),
                    "jumlah_gurem": int(row[kolom_gurem]),
                    "id_sumber": sumber.id_sumber,
                },
            )

    proses = _upsert(
        session,
        ProsesCluster,
        {"tahun": TAHUN, "jumlah_cluster": 4, "algoritma": ALGORITMA},
        {
            "id_sumber": sumber.id_sumber,
            "variansi_pca": 0.789,
            "silhouette": 0.321,
            "tanggal_proses": datetime.now(),
            "status": "terbit",
            "diterbitkan_pada": datetime.now(),
        },
        pertahankan_jika_ada=("status", "diterbitkan_pada"),
    )

    for nomor_cluster, nama_cluster, deskripsi in REF_CLUSTER:
        _upsert(
            session,
            RefCluster,
            {"id_proses": proses.id_proses, "nomor_cluster": nomor_cluster},
            {"nama_cluster": nama_cluster, "deskripsi": deskripsi},
        )

    centroids = _centroids(klaster)
    for row in klaster:
        pusat = centroids[int(row["klaster"])]
        titik = (float(row["pc1"]), float(row["pc2"]), float(row["pc3"]))
        jarak = math.sqrt(sum((titik[i] - pusat[i]) ** 2 for i in range(3)))
        _upsert(
            session,
            HasilCluster,
            {"id_proses": proses.id_proses, "kode_wilayah": row["kode_kec"]},
            {"nomor_cluster": int(row["klaster"]), "jarak_cluster": jarak},
        )

    return row_counts(session)


def row_counts(session: Session) -> dict[str, int]:
    model_by_table = [
        Wilayah,
        SumberData,
        JenisSubsektor,
        DataUsahaPertanian,
        ProsesCluster,
        RefCluster,
        HasilCluster,
    ]
    return {
        model.__tablename__: session.query(model).count()
        for model in model_by_table
    }


def main() -> None:
    factory = get_session_factory(get_database_url())
    with factory() as session:
        try:
            counts = seed_database(session)
            session.commit()
        except Exception:
            session.rollback()
            raise
    print("Seed selesai. Jumlah baris tiap tabel:")
    for table, count in counts.items():
        print(f"  {table}: {count}")


if __name__ == "__main__":
    main()
