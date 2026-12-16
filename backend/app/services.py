"""Perakitan data dashboard dari database (definisi turunan SPEC_DATA).

Semua endpoint memakai daftar kecamatan yang sama di sini: filter global
``q`` (nama kecamatan), ``kabupaten``, ``klaster``, dan ``kategori_gurem``
diterapkan sebelum perhitungan agregat apa pun. Ambang kategori gurem
dibaca dari berkas konfigurasi pusat, bukan ditulis di kode.
"""

from collections import defaultdict
from dataclasses import dataclass
from typing import Optional

from sqlalchemy.orm import Session, defer

from app.core.config import config
from app.models import (
    DataUsahaPertanian,
    HasilCluster,
    JenisSubsektor,
    ProsesCluster,
    RefCluster,
    Wilayah,
)

KATEGORI_GUREM = ["Rendah", "Sedang", "Tinggi"]


@dataclass(frozen=True)
class FilterParams:
    q: Optional[str] = None
    kabupaten: Optional[str] = None
    klaster: Optional[int] = None
    kategori_gurem: Optional[str] = None
    kode: Optional[str] = None


def kategori_dari_persen(persen: float) -> str:
    ambang = config.ambang_gurem_pangan
    if persen <= ambang.rendah_max:
        return "Rendah"
    if persen <= ambang.sedang_max:
        return "Sedang"
    return "Tinggi"


def proses_terbaru(session: Session) -> Optional[ProsesCluster]:
    """Proses terbaru yang sudah terbit untuk dashboard publik."""
    return (
        session.query(ProsesCluster)
        .filter(ProsesCluster.status == "terbit")
        .order_by(ProsesCluster.tanggal_proses.desc(), ProsesCluster.id_proses.desc())
        .first()
    )


def proses_terbaru_admin(session: Session) -> Optional[ProsesCluster]:
    """Proses terbaru dengan status apa pun untuk kebutuhan admin."""
    return (
        session.query(ProsesCluster)
        .order_by(ProsesCluster.tanggal_proses.desc(), ProsesCluster.id_proses.desc())
        .first()
    )


def daftar_kecamatan(
    session: Session, filters: FilterParams, include_batas: bool = False
) -> list[dict]:
    """Baris kecamatan terfilter dengan definisi turunan lengkap.

    Kolom geometri ``batas_wilayah`` hanya dimuat bila ``include_batas``
    (endpoint ``/api/batas``) agar endpoint lain tetap ringan.
    """
    query = session.query(Wilayah)
    if not include_batas:
        query = query.options(defer(Wilayah.batas_wilayah))
    wilayah_rows = query.all()
    parent_by_kode = {w.kode_wilayah: w for w in wilayah_rows}

    proses = proses_terbaru(session)
    hasil_by_kode: dict[str, HasilCluster] = {}
    if proses is not None:
        hasil_by_kode = {
            h.kode_wilayah: h
            for h in session.query(HasilCluster)
            .filter_by(id_proses=proses.id_proses)
            .all()
        }

    usaha_by_kode: dict[str, dict[int, DataUsahaPertanian]] = defaultdict(dict)
    for row in session.query(DataUsahaPertanian).all():
        usaha_by_kode[row.kode_wilayah][row.id_subsektor] = row

    nama_subsektor = {
        row.id_subsektor: row.nama_subsektor
        for row in session.query(JenisSubsektor).all()
    }

    rows: list[dict] = []
    for w in sorted(
        (w for w in wilayah_rows if w.tingkat == "kecamatan"),
        key=lambda x: (x.nama_wilayah.lower(), x.kode_wilayah),
    ):
        hasil = hasil_by_kode.get(w.kode_wilayah)
        per_subsektor = usaha_by_kode.get(w.kode_wilayah, {})
        total_usaha = sum(r.jumlah_usaha for r in per_subsektor.values())
        pangan = per_subsektor.get(1)
        persen_gurem = (
            0.0
            if pangan is None or pangan.jumlah_usaha == 0
            else pangan.jumlah_gurem / pangan.jumlah_usaha * 100
        )
        induk = parent_by_kode.get(w.kode_induk) if w.kode_induk else None
        dominan_id = None
        if per_subsektor:
            dominan_id = max(
                per_subsektor.values(), key=lambda r: r.jumlah_usaha
            ).id_subsektor
        rows.append(
            {
                "kode": w.kode_wilayah,
                "nama": w.nama_wilayah,
                "kode_kabupaten": w.kode_induk,
                "kabupaten": induk.nama_wilayah if induk else None,
                "latitude": w.latitude,
                "longitude": w.longitude,
                "klaster": hasil.nomor_cluster if hasil else None,
                "total_usaha": total_usaha,
                "usaha_pangan": pangan.jumlah_usaha if pangan else 0,
                "persen_gurem_pangan": persen_gurem,
                "kategori_gurem": kategori_dari_persen(persen_gurem),
                "batas_wilayah": w.batas_wilayah if include_batas else None,
                "usaha_per_subsektor": {
                    nama_subsektor[r.id_subsektor]: r.jumlah_usaha
                    for r in per_subsektor.values()
                    if r.id_subsektor in nama_subsektor
                },
                "subsektor_dominan": (
                    nama_subsektor.get(dominan_id) if dominan_id is not None else None
                ),
            }
        )

    if filters.q:
        needle = filters.q.strip().lower()
        rows = [r for r in rows if needle in r["nama"].lower()]
    if filters.kabupaten:
        target = filters.kabupaten.strip().lower()
        rows = [
            r
            for r in rows
            if target
            in {
                (r["kabupaten"] or "").lower(),
                (r["kode_kabupaten"] or "").lower(),
                f"kabupaten {(r['kabupaten'] or '').lower()}",
            }
        ]
    if filters.klaster is not None:
        rows = [r for r in rows if r["klaster"] == filters.klaster]
    if filters.kategori_gurem:
        target = filters.kategori_gurem.strip().lower()
        rows = [r for r in rows if r["kategori_gurem"].lower() == target]
    if filters.kode:
        rows = [r for r in rows if r["kode"] == filters.kode.strip()]
    return rows


def ref_cluster_list(session: Session) -> list[dict]:
    proses = proses_terbaru(session)
    if proses is None:
        return []
    refs = (
        session.query(RefCluster)
        .filter_by(id_proses=proses.id_proses)
        .order_by(RefCluster.nomor_cluster)
        .all()
    )
    return [
        {
            "nomor_cluster": r.nomor_cluster,
            "nama_cluster": r.nama_cluster,
            "deskripsi": r.deskripsi,
        }
        for r in refs
    ]


def format_persen_id(nilai: float, desimal: int = 2) -> str:
    """Format id-ID: titik untuk ribuan, koma untuk desimal."""
    text = f"{nilai:,.{desimal}f}"
    return text.replace(",", "X").replace(".", ",").replace("X", ".")
