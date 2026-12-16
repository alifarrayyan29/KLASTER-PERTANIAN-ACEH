"""Layanan proses klaster admin (Tahap 14B).

Perhitungan selalu dijalankan ulang dari ``data_usaha_pertanian`` tahun proses
saat ini, bukan dari hasil proses lama. Modul ini tidak menangani HTTP;
router admin memakai fungsi-fungsi di sini dan eksekusi berat dijalankan lewat
BackgroundTasks dengan sesi database sendiri.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime
from typing import Optional

import numpy as np
from sqlalchemy import func
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import get_session_factory
from app.klaster import hitung_klaster
from app.models import (
    DataUsahaPertanian,
    HasilCluster,
    JenisSubsektor,
    ProsesCluster,
    RefCluster,
)

ALGORITMA = "K-Means pada skor PCA hasil transformasi CLR"
PESAN_TERHENTI = "terhenti saat server dimatikan"


class GalatDataTahun(Exception):
    """Data tahun tidak memenuhi syarat untuk menjalankan klaster."""

    def __init__(self, kode: str, pesan: str) -> None:
        super().__init__(pesan)
        self.kode = kode
        self.pesan = pesan


@dataclass(frozen=True)
class DataTahun:
    tahun: int
    kode_wilayah: list[str]
    matriks: np.ndarray
    nama_subsektor: list[str]
    id_sumber: int


def validasi_jumlah_cluster(jumlah_cluster: int) -> int:
    if isinstance(jumlah_cluster, bool) or not isinstance(
        jumlah_cluster, int
    ):
        raise GalatDataTahun(
            "jumlah_cluster_tidak_valid",
            "jumlah_cluster harus bilangan bulat 2 sampai 8",
        )
    if not 2 <= jumlah_cluster <= 8:
        raise GalatDataTahun(
            "jumlah_cluster_tidak_valid",
            "jumlah_cluster harus berada pada rentang 2 sampai 8",
        )
    return jumlah_cluster


def ambil_data_tahun(session: Session, tahun: int) -> DataTahun:
    """Ambil data satu tahun dan susun matriks 5 usaha + 5 gurem.

    Urutan subsektor mengikuti ``id_subsektor`` menaik dari
    ``jenis_subsektor``. Setiap kecamatan wajib memiliki kelima subsektor.
    """
    subsektor = (
        session.query(JenisSubsektor)
        .order_by(JenisSubsektor.id_subsektor)
        .all()
    )
    if len(subsektor) != 5:
        raise GalatDataTahun(
            "subsektor_tidak_lengkap",
            "JENIS_SUBSEKTOR harus berisi tepat 5 subsektor",
        )
    id_subsektor = [row.id_subsektor for row in subsektor]
    nama_subsektor = [row.nama_subsektor for row in subsektor]

    rows = (
        session.query(DataUsahaPertanian)
        .filter(DataUsahaPertanian.tahun == tahun)
        .all()
    )
    if not rows:
        raise GalatDataTahun(
            "data_kosong",
            f"Tidak ada data usaha pertanian untuk tahun {tahun}",
        )

    per_kecamatan: dict[str, dict[int, DataUsahaPertanian]] = defaultdict(dict)
    for row in rows:
        per_kecamatan[row.kode_wilayah][row.id_subsektor] = row

    tidak_lengkap = []
    for kode, isi in per_kecamatan.items():
        if any(id_ not in isi for id_ in id_subsektor):
            tidak_lengkap.append(kode)
    if tidak_lengkap:
        contoh = ", ".join(sorted(tidak_lengkap)[:5])
        raise GalatDataTahun(
            "data_tidak_lengkap",
            (
                "Ada kecamatan yang tidak memiliki lengkap 5 subsektor: "
                f"{contoh}"
            ),
        )

    kode_daftar = sorted(per_kecamatan)
    matriks = np.array(
        [
            [
                per_kecamatan[kode][id_].jumlah_usaha
                for id_ in id_subsektor
            ]
            + [
                per_kecamatan[kode][id_].jumlah_gurem
                for id_ in id_subsektor
            ]
            for kode in kode_daftar
        ],
        dtype=float,
    )

    jumlah_sumber = Counter(row.id_sumber for row in rows)
    id_sumber = max(
        jumlah_sumber.items(), key=lambda item: (item[1], item[0])
    )[0]

    return DataTahun(
        tahun=tahun,
        kode_wilayah=kode_daftar,
        matriks=matriks,
        nama_subsektor=nama_subsektor,
        id_sumber=id_sumber,
    )


def _ref_otomatis(
    hasil: dict, matriks: np.ndarray, nama_subsektor: list[str]
) -> list[dict]:
    """Usulan ref dari subsektor dominan centroid tiap klaster.

    Deskripsi dibuat pendek karena dipakai pada teks temuan dashboard
    (``peta fokus ke {deskripsi} ...``).
    """
    refs = []
    label = hasil["label"]
    for nomor in range(hasil["centroid"].shape[0]):
        anggota = label == nomor
        pusat_usaha = matriks[anggota, :5].mean(axis=0)
        dominan = nama_subsektor[int(np.argmax(pusat_usaha))]
        refs.append(
            {
                "nomor_cluster": nomor,
                "nama_cluster": f"Klaster {nomor}",
                "deskripsi": f"sentra {dominan.lower()}",
            }
        )
    return refs


def _ref_dari_terbit(
    session: Session, tahun: int, jumlah_cluster: int
) -> list[dict]:
    proses = (
        session.query(ProsesCluster)
        .filter(
            ProsesCluster.tahun == tahun,
            ProsesCluster.status == "terbit",
            ProsesCluster.jumlah_cluster == jumlah_cluster,
        )
        .order_by(
            ProsesCluster.tanggal_proses.desc(),
            ProsesCluster.id_proses.desc(),
        )
        .first()
    )
    if proses is None:
        return []
    refs = (
        session.query(RefCluster)
        .filter(RefCluster.id_proses == proses.id_proses)
        .order_by(RefCluster.nomor_cluster)
        .all()
    )
    return [
        {
            "nomor_cluster": ref.nomor_cluster,
            "nama_cluster": ref.nama_cluster,
            "deskripsi": ref.deskripsi,
        }
        for ref in refs
    ]


def _pesan_galat(exc: Exception) -> str:
    if isinstance(exc, GalatDataTahun):
        return exc.pesan
    pesan = str(exc).strip()
    return f"{type(exc).__name__}: {pesan}" if pesan else type(exc).__name__


def _tandai_gagal(factory, id_proses: int, pesan: str) -> None:
    with factory() as session:
        proses = session.get(ProsesCluster, id_proses)
        if proses is not None and proses.status == "berjalan":
            proses.status = "gagal"
            proses.pesan_galat = pesan
            session.commit()


def jalankan_proses_latar(
    id_proses: int, factory: Optional[sessionmaker] = None
) -> None:
    """Hitung klaster untuk satu proses memakai sesi database sendiri."""
    factory = factory or get_session_factory()
    try:
        with factory() as session:
            proses = session.get(ProsesCluster, id_proses)
            if proses is None or proses.status != "berjalan":
                return

            data = ambil_data_tahun(session, proses.tahun)
            if len(data.kode_wilayah) < proses.jumlah_cluster:
                raise GalatDataTahun(
                    "jumlah_cluster_melebihi_kecamatan",
                    (
                        f"jumlah_cluster {proses.jumlah_cluster} melebihi "
                        f"jumlah kecamatan {len(data.kode_wilayah)}"
                    ),
                )

            hasil = hitung_klaster(
                data.matriks,
                jumlah_cluster=proses.jumlah_cluster,
                pseudocount=proses.pseudocount,
                n_init=proses.n_init,
                random_state=proses.random_state,
            )

            refs = _ref_dari_terbit(
                session, proses.tahun, proses.jumlah_cluster
            )
            if not refs:
                refs = _ref_otomatis(
                    hasil, data.matriks, data.nama_subsektor
                )

            session.add_all(
                [
                    RefCluster(
                        id_proses=proses.id_proses,
                        nomor_cluster=ref["nomor_cluster"],
                        nama_cluster=ref["nama_cluster"],
                        deskripsi=ref["deskripsi"],
                    )
                    for ref in refs
                ]
            )
            session.add_all(
                [
                    HasilCluster(
                        id_proses=proses.id_proses,
                        kode_wilayah=kode,
                        nomor_cluster=int(label),
                        jarak_cluster=float(jarak),
                    )
                    for kode, label, jarak in zip(
                        data.kode_wilayah,
                        hasil["label"],
                        hasil["jarak_cluster"],
                    )
                ]
            )

            proses.id_sumber = data.id_sumber
            proses.variansi_pca = hasil["variansi_pca"]
            proses.silhouette = hasil["silhouette"]
            proses.tanggal_proses = datetime.now()
            proses.status = "selesai"
            proses.pesan_galat = None
            session.commit()
    except Exception as exc:
        _tandai_gagal(factory, id_proses, _pesan_galat(exc))


def tandai_proses_berjalan_tertinggal(
    factory: Optional[sessionmaker] = None,
) -> int:
    """Tandai semua proses berjalan sebagai gagal (dipanggil saat start)."""
    factory = factory or get_session_factory()
    with factory() as session:
        jumlah = (
            session.query(ProsesCluster)
            .filter(ProsesCluster.status == "berjalan")
            .update(
                {
                    ProsesCluster.status: "gagal",
                    ProsesCluster.pesan_galat: PESAN_TERHENTI,
                },
                synchronize_session=False,
            )
        )
        session.commit()
        return int(jumlah)


def sebaran_proses(session: Session, id_proses: int) -> list[dict]:
    rows = (
        session.query(
            HasilCluster.nomor_cluster,
            func.count(HasilCluster.id_hasil),
        )
        .filter(HasilCluster.id_proses == id_proses)
        .group_by(HasilCluster.nomor_cluster)
        .order_by(HasilCluster.nomor_cluster)
        .all()
    )
    return [
        {"nomor_cluster": int(nomor), "jumlah_kecamatan": int(jumlah)}
        for nomor, jumlah in rows
    ]


def nama_disalin(session: Session, proses: ProsesCluster) -> bool:
    """Apakah ref proses ini disalin dari proses terbit tahun yang sama."""
    refs = (
        session.query(RefCluster)
        .filter(RefCluster.id_proses == proses.id_proses)
        .order_by(RefCluster.nomor_cluster)
        .all()
    )
    if not refs:
        return False
    terbit = (
        session.query(ProsesCluster)
        .filter(
            ProsesCluster.tahun == proses.tahun,
            ProsesCluster.jumlah_cluster == proses.jumlah_cluster,
            ProsesCluster.id_proses != proses.id_proses,
            ProsesCluster.status == "terbit",
        )
        .first()
    )
    if terbit is None:
        return False
    ref_lain = (
        session.query(RefCluster)
        .filter(RefCluster.id_proses == terbit.id_proses)
        .order_by(RefCluster.nomor_cluster)
        .all()
    )
    sidik = [
        (ref.nomor_cluster, ref.nama_cluster, ref.deskripsi) for ref in refs
    ]
    sidik_lain = [
        (ref.nomor_cluster, ref.nama_cluster, ref.deskripsi)
        for ref in ref_lain
    ]
    return sidik == sidik_lain
