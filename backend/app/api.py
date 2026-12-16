"""Router API dashboard (Tahap 3).

Semua endpoint menerima filter opsional yang sama (``q``, ``kabupaten``,
``klaster``, ``kategori_gurem``) dan menghitung hasilnya dari database
lewat ``app.services`` — tidak ada angka tetap.
"""

import math
from collections import Counter, defaultdict
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import JenisSubsektor, ProsesCluster, Wilayah
from app.services import (
    KATEGORI_GUREM,
    FilterParams,
    daftar_kecamatan,
    daftar_tahun_terbit,
    format_persen_id,
    proses_terbaru,
    proses_terbit_untuk_tahun,
    ref_cluster_list,
)

router = APIRouter(prefix="/api", tags=["dashboard"])


def filter_params(
    q: Optional[str] = Query(None, description="Cari berdasarkan nama kecamatan"),
    kabupaten: Optional[str] = Query(
        None, description="Nama atau kode kabupaten/kota"
    ),
    klaster: Optional[int] = Query(None, ge=0, le=3, description="Nomor klaster 0–3"),
    kategori_gurem: Optional[str] = Query(
        None, description="Rendah, Sedang, atau Tinggi"
    ),
    kode: Optional[str] = Query(
        None, description="Kode kecamatan 7 digit (teks, cocok persis)"
    ),
    tahun: Optional[int] = Query(
        None,
        ge=1900,
        le=2100,
        description="Tahun proses klaster terbit; kosong = tahun terbit terbaru",
    ),
) -> FilterParams:
    if kategori_gurem is not None:
        cocok = [k for k in KATEGORI_GUREM if k.lower() == kategori_gurem.strip().lower()]
        if not cocok:
            raise HTTPException(
                status_code=422,
                detail="Nilai kategori_gurem harus Rendah, Sedang, atau Tinggi",
            )
        kategori_gurem = cocok[0]
    return FilterParams(
        q=q,
        kabupaten=kabupaten,
        klaster=klaster,
        kategori_gurem=kategori_gurem,
        kode=kode,
        tahun=tahun,
    )


def _round2(value: float) -> float:
    return round(float(value), 2)


def proses_dipilih(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
) -> Optional[ProsesCluster]:
    """Proses terbit yang dipakai satu permintaan.

    Tanpa ``tahun`` dipakai proses terbit terbaru; ``tahun`` eksplisit yang
    belum punya proses terbit menghasilkan 404 terstruktur, bukan data kosong.
    """
    if filters.tahun is None:
        return proses_terbaru(session)
    proses = proses_terbit_untuk_tahun(session, filters.tahun)
    if proses is None:
        raise HTTPException(
            status_code=404,
            detail={
                "kode": "tahun_tidak_tersedia",
                "tahun": filters.tahun,
                "pesan": (
                    f"Tahun {filters.tahun} belum memiliki proses klaster "
                    "berstatus terbit"
                ),
            },
        )
    return proses


@router.get("/tahun")
def tahun(session: Session = Depends(get_db)):
    """Daftar tahun berstatus terbit dan tahun bawaan dashboard."""
    daftar = daftar_tahun_terbit(session)
    return {
        "daftar_tahun": daftar,
        "tahun_bawaan": daftar[-1] if daftar else None,
    }


@router.get("/filter-opsi")
def filter_opsi(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    kabupaten_rows = (
        session.query(Wilayah)
        .filter(Wilayah.tingkat.in_(["kabupaten", "kota"]))
        .order_by(Wilayah.nama_wilayah)
        .all()
    )
    rows = daftar_kecamatan(session, filters, proses=proses)
    return {
        "kabupaten": [
            {"kode": w.kode_wilayah, "nama": w.nama_wilayah} for w in kabupaten_rows
        ],
        "klaster": ref_cluster_list(session, proses=proses),
        "kategori_gurem": KATEGORI_GUREM,
        "kecamatan": [
            {"kode": r["kode"], "nama": r["nama"], "kabupaten": r["kabupaten"]}
            for r in rows
        ],
    }


@router.get("/ringkasan")
def ringkasan(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    rows = daftar_kecamatan(session, filters, proses=proses)
    rata = (
        sum(r["persen_gurem_pangan"] for r in rows) / len(rows) if rows else 0.0
    )
    return {
        "jumlah_kecamatan": len(rows),
        "jumlah_kabupaten": len({r["kode_kabupaten"] for r in rows if r["kode_kabupaten"]}),
        "rata_rata_persen_gurem_pangan": _round2(rata),
        "total_usaha_tanaman_pangan": sum(r["usaha_pangan"] for r in rows),
    }


def _row_public(r: dict) -> dict:
    return {
        "kode": r["kode"],
        "nama": r["nama"],
        "kabupaten": r["kabupaten"],
        "latitude": r["latitude"],
        "longitude": r["longitude"],
        "klaster": r["klaster"],
        "total_usaha": r["total_usaha"],
        "persen_gurem_pangan": _round2(r["persen_gurem_pangan"]),
        "kategori_gurem": r["kategori_gurem"],
    }


@router.get("/kecamatan")
def kecamatan(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    return [
        _row_public(r)
        for r in daftar_kecamatan(session, filters, proses=proses)
    ]


@router.get("/batas")
def batas(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    nama_klaster = {
        ref["nomor_cluster"]: ref["nama_cluster"]
        for ref in ref_cluster_list(session, proses=proses)
    }
    features = []
    for r in daftar_kecamatan(
        session, filters, include_batas=True, proses=proses
    ):
        features.append(
            {
                "type": "Feature",
                "geometry": r["batas_wilayah"],
                "properties": {
                    "kode": r["kode"],
                    "nama": r["nama"],
                    "kabupaten": r["kabupaten"],
                    "klaster": r["klaster"],
                    "nama_klaster": nama_klaster.get(r["klaster"]),
                },
            }
        )
    return {"type": "FeatureCollection", "features": features}


@router.get("/profil-klaster")
def profil_klaster(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    rows = daftar_kecamatan(session, filters, proses=proses)
    subsektor_names = [
        row.nama_subsektor
        for row in session.query(JenisSubsektor)
        .order_by(JenisSubsektor.id_subsektor)
        .all()
    ]
    result = []
    for ref in ref_cluster_list(session, proses=proses):
        members = [r for r in rows if r["klaster"] == ref["nomor_cluster"]]
        total = sum(r["total_usaha"] for r in members)
        komposisi = {}
        for nama in subsektor_names:
            jumlah = sum(r["usaha_per_subsektor"].get(nama, 0) for r in members)
            komposisi[nama] = _round2(jumlah / total * 100) if total else 0.0
        result.append(
            {
                "nomor_cluster": ref["nomor_cluster"],
                "nama_cluster": ref["nama_cluster"],
                "deskripsi": ref["deskripsi"],
                "jumlah_kecamatan": len(members),
                "komposisi_usaha_persen": komposisi,
                "rata_rata_persen_gurem_pangan": _round2(
                    sum(r["persen_gurem_pangan"] for r in members) / len(members)
                )
                if members
                else 0.0,
            }
        )
    return result


@router.get("/komposisi-kabupaten")
def komposisi_kabupaten(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    rows = daftar_kecamatan(session, filters, proses=proses)
    per_kabupaten: dict[str, Counter] = defaultdict(Counter)
    for r in rows:
        if r["klaster"] is not None and r["kabupaten"]:
            per_kabupaten[r["kabupaten"]][r["klaster"]] += 1

    def entry(nama: str, counter: Counter) -> dict:
        return {
            "nama": nama,
            "per_klaster": {str(i): int(counter.get(i, 0)) for i in range(4)},
        }

    teratas = sorted(
        per_kabupaten.items(),
        key=lambda item: (-sum(item[1].values()), item[0]),
    )
    result = [entry(nama, counter) for nama, counter in teratas[:7]]
    sisa = teratas[7:]
    if sisa:
        lainnya: Counter = Counter()
        for _nama, counter in sisa:
            lainnya.update(counter)
        result.append(entry("Lainnya", lainnya))
    return result


@router.get("/subsektor-dominan")
def subsektor_dominan(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    rows = daftar_kecamatan(session, filters, proses=proses)
    counter = Counter(r["subsektor_dominan"] for r in rows if r["subsektor_dominan"])
    names = [
        row.nama_subsektor
        for row in session.query(JenisSubsektor)
        .order_by(JenisSubsektor.id_subsektor)
        .all()
    ]
    return [
        {
            "subsektor": nama,
            "jumlah_kecamatan": int(counter.get(nama, 0)),
            "persen": _round2(counter.get(nama, 0) / len(rows) * 100) if rows else 0.0,
        }
        for nama in names
    ]


@router.get("/temuan")
def temuan(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    if filters.klaster is None:
        return {
            "klaster": None,
            "teks": "Pilih satu klaster untuk melihat temuan utamanya.",
        }
    refs = {
        r["nomor_cluster"]: r
        for r in ref_cluster_list(session, proses=proses)
    }
    ref = refs.get(filters.klaster, {})
    rows = daftar_kecamatan(session, filters, proses=proses)
    semua = daftar_kecamatan(
        session, FilterParams(tahun=filters.tahun), proses=proses
    )
    y = (
        sum(r["persen_gurem_pangan"] for r in semua) / len(semua) if semua else 0.0
    )
    if not rows:
        return {
            "klaster": filters.klaster,
            "nama_cluster": ref.get("nama_cluster"),
            "deskripsi": ref.get("deskripsi"),
            "rata_rata_klaster": None,
            "rata_rata_global": _round2(y),
            "teks": "Tidak ada kecamatan pada klaster terpilih.",
        }
    x = sum(r["persen_gurem_pangan"] for r in rows) / len(rows)
    if x < y:
        arah = "turun"
    elif x > y:
        arah = "naik"
    else:
        arah = "tetap pada"
    selisih = abs(x - y)
    if selisih >= 10 and x < y:
        posisi = "jauh di bawah"
    elif selisih >= 10 and x > y:
        posisi = "jauh di atas"
    else:
        posisi = "mendekati"
    teks = (
        f"Pilih Klaster {filters.klaster}: peta fokus ke {ref.get('deskripsi')} "
        f"dan gurem pangan {arah} jadi {format_persen_id(x, 1)}%, "
        f"{posisi} rata-rata {format_persen_id(_round2(y))}%."
    )
    return {
        "klaster": filters.klaster,
        "nama_cluster": ref.get("nama_cluster"),
        "deskripsi": ref.get("deskripsi"),
        "rata_rata_klaster": _round2(x),
        "rata_rata_global": _round2(y),
        "teks": teks,
    }


@router.get("/metode")
def metode(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
):
    rows = daftar_kecamatan(session, filters, proses=proses)
    jumlah_subsektor = session.query(JenisSubsektor).count()
    if proses is None:
        return {
            "tahun": None,
            "algoritma": None,
            "variansi_pca": None,
            "persen_variansi_pca": None,
            "silhouette": None,
            "jumlah_cluster": None,
            "jumlah_komponen_pca": None,
            "jumlah_kecamatan": len(rows),
            "jumlah_indikator": jumlah_subsektor * 2,
            "tanggal_proses": None,
            "status": None,
        }
    return {
        "tahun": proses.tahun,
        "algoritma": proses.algoritma,
        "variansi_pca": proses.variansi_pca,
        "persen_variansi_pca": _round2(proses.variansi_pca * 100),
        "silhouette": proses.silhouette,
        "jumlah_cluster": proses.jumlah_cluster,
        "jumlah_komponen_pca": 3,
        "jumlah_kecamatan": len(rows),
        "jumlah_indikator": jumlah_subsektor * 2,
        "tanggal_proses": proses.tanggal_proses.isoformat()
        if proses.tanggal_proses
        else None,
        "status": proses.status,
    }


@router.get("/kecamatan/tabel")
def kecamatan_tabel(
    session: Session = Depends(get_db),
    filters: FilterParams = Depends(filter_params),
    proses: Optional[ProsesCluster] = Depends(proses_dipilih),
    cari: Optional[str] = Query(None, description="Cari nama kecamatan/kabupaten"),
    urut: Literal[
        "nama", "kabupaten", "klaster", "total_usaha", "persen_gurem_pangan", "kategori_gurem"
    ] = Query("nama", description="Kolom urut"),
    arah: Literal["asc", "desc"] = Query("asc", description="Arah urut"),
    page: int = Query(1, ge=1, description="Halaman (1-based)"),
    per_halaman: int = Query(20, ge=1, le=100, description="Baris per halaman"),
):
    rows = daftar_kecamatan(session, filters, proses=proses)
    if cari:
        needle = cari.strip().lower()
        rows = [
            r
            for r in rows
            if needle in r["nama"].lower()
            or needle in (r["kabupaten"] or "").lower()
        ]
    urutan_kategori = {nama: i for i, nama in enumerate(KATEGORI_GUREM)}

    # Urutan stabil: urutkan dulu berdasarkan kode (tie-breaker menaik),
    # lalu berdasarkan kolom utama; nilai yang sama mempertahankan
    # urutan kode pada kedua arah.
    rows.sort(key=lambda r: r["kode"])
    key_funcs = {
        "nama": lambda r: r["nama"].lower(),
        "kabupaten": lambda r: (r["kabupaten"] or "").lower(),
        "klaster": lambda r: r["klaster"] if r["klaster"] is not None else 999,
        "total_usaha": lambda r: r["total_usaha"],
        "persen_gurem_pangan": lambda r: r["persen_gurem_pangan"],
        "kategori_gurem": lambda r: (
            urutan_kategori.get(r["kategori_gurem"], 999),
            r["persen_gurem_pangan"],
        ),
    }
    rows.sort(key=key_funcs[urut], reverse=(arah == "desc"))
    total = len(rows)
    start = (page - 1) * per_halaman
    halaman = rows[start : start + per_halaman]
    return {
        "data": [_row_public(r) for r in halaman],
        "total": total,
        "page": page,
        "per_halaman": per_halaman,
        "jumlah_halaman": math.ceil(total / per_halaman) if total else 0,
    }
