"""Endpoint impor data admin (Tahap 13).

Seluruh rute berada di balik ``wajib_admin``. Validasi berkas murni ada di
``app.impor``; modul ini menangani unggahan multipart (FastAPI +
python-multipart), database, sumber data, konflik mode, dan transaksi komit.
Berkas dibaca bertahap dan dihentikan lebih awal begitu melebihi 10 MB.
"""

from __future__ import annotations

import csv
import io
import json
from collections import Counter
from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

from app.admin import wajib_admin
from app.core.audit import catat_aksi_admin
from app.core.database import get_db
from app.impor import (
    MAKS_UKURAN_BERKAS,
    SKEMA_KOLOM_IMPOR,
    GalatBerkas,
    baca_berkas_csv,
    validasi_csv,
)
from app.models import (
    DataUsahaPertanian,
    JenisSubsektor,
    PenggunaAdmin,
    ProsesCluster,
    RiwayatImpor,
    SumberData,
    Wilayah,
)

UKURAN_POTONGAN_BACA = 64 * 1024

router_impor = APIRouter(
    prefix="/api/admin",
    tags=["admin-impor"],
    dependencies=[Depends(wajib_admin)],
)


def _galat_http(status_code: int, kode: str, pesan: str, **tambahan) -> None:
    detail = {"kode": kode, "pesan": pesan}
    detail.update(tambahan)
    raise HTTPException(status_code=status_code, detail=detail)


async def _baca_upload_terbatas(upload: UploadFile) -> bytes:
    """Baca unggahan bertahap dan hentikan segera bila melebihi 10 MB."""
    potongan = bytearray()
    try:
        while True:
            chunk = await upload.read(UKURAN_POTONGAN_BACA)
            if not chunk:
                break
            if len(potongan) + len(chunk) > MAKS_UKURAN_BERKAS:
                _galat_http(
                    413,
                    "berkas_terlalu_besar",
                    "Ukuran berkas melebihi batas 10 MB",
                )
            potongan.extend(chunk)
    finally:
        await upload.close()
    return bytes(potongan)


def _pilih_upload(
    berkas: Optional[UploadFile], file: Optional[UploadFile]
) -> UploadFile:
    upload = berkas if berkas is not None else file
    if upload is None:
        _galat_http(
            422,
            "berkas_wajib",
            "Sertakan berkas CSV pada field 'berkas'",
        )
    return upload


def _rujukan(session: Session) -> tuple[set[str], dict[str, int]]:
    kode_kecamatan = {
        kode
        for (kode,) in session.query(Wilayah.kode_wilayah)
        .filter(Wilayah.tingkat == "kecamatan")
        .all()
    }
    nama_subsektor = {
        nama: id_subsektor
        for nama, id_subsektor in session.query(
            JenisSubsektor.nama_subsektor, JenisSubsektor.id_subsektor
        ).all()
    }
    return kode_kecamatan, nama_subsektor


async def _validasi_upload(session: Session, upload: UploadFile) -> dict:
    isi = await _baca_upload_terbatas(upload)
    try:
        nama_aman, teks = baca_berkas_csv(upload.filename or "", isi)
    except GalatBerkas as exc:
        _galat_http(exc.status_code, exc.kode, exc.pesan)

    kode_kecamatan, nama_subsektor = _rujukan(session)
    try:
        laporan = validasi_csv(teks, kode_kecamatan, nama_subsektor)
    except GalatBerkas as exc:
        _galat_http(exc.status_code, exc.kode, exc.pesan)
    laporan["berkas"] = nama_aman
    laporan["ukuran_byte"] = len(isi)
    return laporan


def _ada_isi(nilai: object) -> bool:
    return nilai is not None and str(nilai).strip() != ""


def _sumber_baru_dari_form(
    sumber_baru: Optional[str],
    nama_dataset: Optional[str],
    instansi: Optional[str],
    url_sumber: Optional[str],
) -> Optional[dict]:
    ada_json = _ada_isi(sumber_baru)
    ada_field = any(
        _ada_isi(nilai) for nilai in (nama_dataset, instansi, url_sumber)
    )
    if not ada_json and not ada_field:
        return None

    if ada_json and ada_field:
        _galat_http(
            422,
            "sumber_baru_tidak_valid",
            "Gunakan salah satu bentuk sumber_baru: JSON atau field terpisah",
        )

    if ada_json:
        try:
            obj = json.loads(str(sumber_baru))
        except json.JSONDecodeError:
            _galat_http(
                422,
                "sumber_baru_tidak_valid",
                "Field sumber_baru harus berupa objek JSON yang valid",
            )
        if not isinstance(obj, dict):
            _galat_http(
                422,
                "sumber_baru_tidak_valid",
                "Field sumber_baru harus berupa objek JSON",
            )
        nama = obj.get("nama_dataset")
        inst = obj.get("instansi")
        url = obj.get("url_sumber")
        if not isinstance(nama, str) or not nama.strip():
            _galat_http(
                422,
                "sumber_baru_tidak_valid",
                "sumber_baru.nama_dataset wajib diisi",
            )
        if not isinstance(inst, str) or not inst.strip():
            _galat_http(
                422,
                "sumber_baru_tidak_valid",
                "sumber_baru.instansi wajib diisi",
            )
        if url is not None and not isinstance(url, str):
            _galat_http(
                422,
                "sumber_baru_tidak_valid",
                "sumber_baru.url_sumber harus berupa teks atau null",
            )
        return {
            "nama_dataset": nama.strip(),
            "instansi": inst.strip(),
            "url_sumber": url.strip() if isinstance(url, str) and url.strip() else None,
        }

    if not _ada_isi(nama_dataset) or not _ada_isi(instansi):
        _galat_http(
            422,
            "sumber_baru_tidak_valid",
            "sumber_baru wajib memuat nama_dataset dan instansi",
        )
    return {
        "nama_dataset": str(nama_dataset).strip(),
        "instansi": str(instansi).strip(),
        "url_sumber": (
            str(url_sumber).strip() if _ada_isi(url_sumber) else None
        ),
    }


def _id_sumber_form(mentah: Optional[str]) -> Optional[int]:
    if mentah is None or mentah.strip() == "":
        return None
    try:
        return int(mentah.strip())
    except ValueError:
        _galat_http(
            422,
            "id_sumber_tidak_dikenal",
            "id_sumber harus berupa bilangan bulat",
        )


@router_impor.post("/impor/pratinjau")
async def pratinjau_impor(
    berkas: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    upload = _pilih_upload(berkas, file)
    laporan = await _validasi_upload(session, upload)
    return {
        "berkas": laporan["berkas"],
        "ukuran_byte": laporan["ukuran_byte"],
        "jumlah_baris": laporan["jumlah_baris"],
        "tahun_terdeteksi": laporan["tahun_terdeteksi"],
        "kode_tidak_dikenal": laporan["kode_tidak_dikenal"],
        "galat": laporan["galat"],
        "valid": laporan["valid"],
        "kolom": laporan["kolom"],
        "contoh_baris": laporan["contoh_baris"],
        "kolom_hilang": laporan["kolom_hilang"],
        "kolom_tambahan": laporan["kolom_tambahan"],
    }


def _sel_csv_aman(nilai: object) -> str:
    teks = "" if nilai is None else str(nilai)
    if teks.startswith(("=", "+", "-", "@")):
        return "'" + teks
    return teks


def _buat_csv(header: list[str], rows: list[list[str]]) -> bytes:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([_sel_csv_aman(sel) for sel in header])
    for row in rows:
        writer.writerow([_sel_csv_aman(sel) for sel in row])
    return buffer.getvalue().encode("utf-8-sig")


def _baris_contoh_template() -> list[list[str]]:
    contoh = [
        {
            "kode_wilayah": "0000000",
            "subsektor": "Tanaman Pangan",
            "tahun": "2024",
            "jumlah_usaha": "100",
            "jumlah_gurem": "40",
        },
        {
            "kode_wilayah": "0000000",
            "subsektor": "Hortikultura",
            "tahun": "2024",
            "jumlah_usaha": "50",
            "jumlah_gurem": "10",
        },
    ]
    return [
        [baris.get(kolom["nama"], "") for kolom in SKEMA_KOLOM_IMPOR]
        for baris in contoh
    ]


@router_impor.get("/impor/skema")
def skema_impor(
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> list[dict]:
    return [dict(kolom) for kolom in SKEMA_KOLOM_IMPOR]


@router_impor.get("/impor/template")
def template_impor(
    jenis: str = "kosong",
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> Response:
    if jenis not in ("kosong", "contoh"):
        _galat_http(
            422,
            "jenis_tidak_valid",
            "Parameter jenis harus 'kosong' atau 'contoh'",
        )
    header = [kolom["nama"] for kolom in SKEMA_KOLOM_IMPOR]
    rows = _baris_contoh_template() if jenis == "contoh" else []
    return Response(
        content=_buat_csv(header, rows),
        media_type="text/csv",
        headers={
            "Content-Disposition": (
                'attachment; filename="template_impor_pertanian.csv"'
            )
        },
    )


@router_impor.get("/impor/kode-wilayah")
def kode_wilayah_csv(
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> Response:
    kecamatan = (
        session.query(
            Wilayah.kode_wilayah,
            Wilayah.nama_wilayah,
            Wilayah.kode_induk,
        )
        .filter(Wilayah.tingkat == "kecamatan")
        .order_by(Wilayah.kode_wilayah)
        .all()
    )
    nama_induk = {
        kode: nama
        for kode, nama in session.query(
            Wilayah.kode_wilayah, Wilayah.nama_wilayah
        )
        .filter(Wilayah.tingkat.in_(["kabupaten", "kota"]))
        .all()
    }
    rows = [
        [
            str(kode),
            str(nama),
            str(kode_induk) if kode_induk is not None else "",
            str(nama_induk.get(kode_induk, "")) if kode_induk is not None else "",
        ]
        for kode, nama, kode_induk in kecamatan
    ]
    return Response(
        content=_buat_csv(
            [
                "kode_kecamatan",
                "nama_kecamatan",
                "kode_kabupaten",
                "nama_kabupaten",
            ],
            rows,
        ),
        media_type="text/csv",
        headers={
            "Content-Disposition": (
                'attachment; filename="daftar_kode_wilayah.csv"'
            )
        },
    )


@router_impor.get("/sumber-data")
def daftar_sumber_data(
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> list[dict]:
    rows = session.query(SumberData).order_by(SumberData.id_sumber).all()
    return [
        {
            "id_sumber": row.id_sumber,
            "nama_dataset": row.nama_dataset,
            "instansi": row.instansi,
            "tanggal_akses": row.tanggal_akses.isoformat(),
        }
        for row in rows
    ]


@router_impor.post("/impor/komit")
async def komit_impor(
    berkas: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    mode: str = Form("tolak"),
    id_sumber: Optional[str] = Form(None),
    sumber_baru: Optional[str] = Form(None),
    nama_dataset: Optional[str] = Form(None),
    instansi: Optional[str] = Form(None),
    url_sumber: Optional[str] = Form(None),
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    mode_norm = (mode or "tolak").strip().lower()
    if mode_norm not in ("tolak", "timpa"):
        _galat_http(
            422,
            "mode_tidak_valid",
            "Nilai mode harus 'tolak' atau 'timpa'",
        )

    id_sumber_nilai = _id_sumber_form(id_sumber)
    sumber_form = _sumber_baru_dari_form(
        sumber_baru,
        nama_dataset,
        instansi,
        url_sumber,
    )
    ada_id = id_sumber_nilai is not None
    ada_baru = sumber_form is not None
    if ada_id == ada_baru:
        _galat_http(
            422,
            "sumber_tidak_valid",
            "Sertakan tepat satu sumber: id_sumber atau sumber_baru",
        )

    sumber: Optional[SumberData] = None
    if ada_id:
        sumber = (
            session.query(SumberData)
            .filter_by(id_sumber=id_sumber_nilai)
            .one_or_none()
        )
        if sumber is None:
            _galat_http(
                422,
                "id_sumber_tidak_dikenal",
                f"id_sumber {id_sumber_nilai} tidak ditemukan di SUMBER_DATA",
            )

    upload = _pilih_upload(berkas, file)
    laporan = await _validasi_upload(session, upload)
    if not laporan["valid"]:
        _galat_http(
            422,
            "validasi_gagal",
            f"Berkas memiliki {len(laporan['galat'])} galat validasi",
            berkas=laporan["berkas"],
            ukuran_byte=laporan["ukuran_byte"],
            jumlah_baris=laporan["jumlah_baris"],
            tahun_terdeteksi=laporan["tahun_terdeteksi"],
            kode_tidak_dikenal=laporan["kode_tidak_dikenal"],
            galat=laporan["galat"],
        )

    tahun_daftar: list[int] = list(laporan["tahun_terdeteksi"])
    baris: list[dict] = laporan["baris"]

    tahun_ada = {
        tahun
        for (tahun,) in session.query(DataUsahaPertanian.tahun)
        .filter(DataUsahaPertanian.tahun.in_(tahun_daftar))
        .distinct()
        .all()
    }
    if mode_norm == "tolak" and tahun_ada:
        _galat_http(
            409,
            "konflik_data",
            "Data untuk tahun tersebut sudah ada; gunakan mode 'timpa'",
            tahun_konflik=sorted(tahun_ada),
        )

    if mode_norm == "timpa":
        tahun_terbit = {
            tahun
            for (tahun,) in session.query(ProsesCluster.tahun)
            .filter(
                ProsesCluster.status == "terbit",
                ProsesCluster.tahun.in_(tahun_daftar),
            )
            .distinct()
            .all()
        }
        if tahun_terbit:
            _galat_http(
                409,
                "tahun_terbit_terkunci",
                "Mode timpa ditolak karena tahun sudah memiliki proses terbit",
                tahun_terbit=sorted(tahun_terbit),
            )

    try:
        if sumber is None:
            sumber = SumberData(
                nama_dataset=sumber_form["nama_dataset"],
                instansi=sumber_form["instansi"],
                url_sumber=sumber_form["url_sumber"],
                tanggal_akses=date.today(),
            )
            session.add(sumber)
            session.flush()
        id_sumber_dipakai = sumber.id_sumber

        baris_dihapus = 0
        if mode_norm == "timpa":
            baris_dihapus = (
                session.query(DataUsahaPertanian)
                .filter(DataUsahaPertanian.tahun.in_(tahun_daftar))
                .delete(synchronize_session=False)
            )

        session.add_all(
            [
                DataUsahaPertanian(
                    kode_wilayah=row["kode_wilayah"],
                    id_subsektor=row["id_subsektor"],
                    tahun=row["tahun"],
                    jumlah_usaha=row["jumlah_usaha"],
                    jumlah_gurem=row["jumlah_gurem"],
                    id_sumber=id_sumber_dipakai,
                )
                for row in baris
            ]
        )

        waktu = datetime.now()
        per_tahun = Counter(row["tahun"] for row in baris)
        for tahun in tahun_daftar:
            session.add(
                RiwayatImpor(
                    berkas=laporan["berkas"],
                    tahun=tahun,
                    jumlah_baris=per_tahun.get(tahun, 0),
                    id_sumber=id_sumber_dipakai,
                    pengguna=admin.username,
                    waktu=waktu,
                )
            )
        session.flush()
        session.commit()
    except HTTPException:
        session.rollback()
        raise
    except Exception as exc:
        session.rollback()
        raise HTTPException(
            status_code=500,
            detail={
                "kode": "komit_gagal",
                "pesan": (
                    "Komit impor gagal; seluruh perubahan telah dibatalkan"
                ),
            },
        ) from exc

    catat_aksi_admin(
        "impor",
        admin.username,
        berkas=laporan["berkas"],
        id_sumber=id_sumber_dipakai,
        mode=mode_norm,
        tahun=tahun_daftar,
        jumlah_baris=len(baris),
    )
    return {
        "berkas": laporan["berkas"],
        "mode": mode_norm,
        "tahun": tahun_daftar[0] if len(tahun_daftar) == 1 else tahun_daftar,
        "tahun_terdeteksi": tahun_daftar,
        "jumlah_baris": len(baris),
        "baris_dihapus": baris_dihapus,
        "id_sumber": id_sumber_dipakai,
    }


@router_impor.get("/impor/riwayat")
def riwayat_impor(
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> list[dict]:
    rows = (
        session.query(RiwayatImpor)
        .order_by(RiwayatImpor.waktu.desc(), RiwayatImpor.id_impor.desc())
        .all()
    )
    return [
        {
            "id_impor": row.id_impor,
            "berkas": row.berkas,
            "tahun": row.tahun,
            "jumlah_baris": row.jumlah_baris,
            "id_sumber": row.id_sumber,
            "pengguna": row.pengguna,
            "waktu": row.waktu.isoformat(),
        }
        for row in rows
    ]
