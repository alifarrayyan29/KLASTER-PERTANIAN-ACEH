"""Router admin siklus proses klaster (Tahap 14B)."""

from __future__ import annotations

from datetime import datetime
from typing import Union

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.admin import wajib_admin
from app.core.audit import catat_aksi_admin
from app.core.database import get_db
from app.models import (
    HasilCluster,
    PenggunaAdmin,
    ProsesCluster,
    RefCluster,
)
from app.services_klaster import (
    ALGORITMA,
    GalatDataTahun,
    ambil_data_tahun,
    jalankan_proses_latar,
    nama_disalin,
    sebaran_proses,
    validasi_jumlah_cluster,
)

router_klaster = APIRouter(
    prefix="/api/admin/cluster",
    tags=["admin-cluster"],
    dependencies=[Depends(wajib_admin)],
)


class JalankanRequest(BaseModel):
    tahun: int = Field(..., ge=1900, le=2100)
    jumlah_cluster: int = Field(..., ge=2, le=8)
    pseudocount: float = Field(0.5, gt=0)
    n_init: int = Field(50, ge=1)
    random_state: int = 42


class RefItem(BaseModel):
    nomor_cluster: int = Field(..., ge=0)
    nama_cluster: str = Field(..., min_length=1)
    deskripsi: str = ""


class RefUpdate(BaseModel):
    ref_cluster: list[RefItem]


def _galat(status_code: int, kode: str, pesan: str) -> None:
    raise HTTPException(
        status_code=status_code, detail={"kode": kode, "pesan": pesan}
    )


def _proses_atau_404(session: Session, id_proses: int) -> ProsesCluster:
    proses = session.get(ProsesCluster, id_proses)
    if proses is None:
        _galat(404, "proses_tidak_ditemukan", "Proses klaster tidak ditemukan")
    return proses


def _ringkas(proses: ProsesCluster) -> dict:
    return {
        "id_proses": proses.id_proses,
        "tahun": proses.tahun,
        "jumlah_cluster": proses.jumlah_cluster,
        "status": proses.status,
        "variansi_pca": proses.variansi_pca,
        "silhouette": proses.silhouette,
        "pseudocount": proses.pseudocount,
        "n_init": proses.n_init,
        "random_state": proses.random_state,
        "tanggal_proses": proses.tanggal_proses.isoformat()
        if proses.tanggal_proses
        else None,
        "diterbitkan_pada": proses.diterbitkan_pada.isoformat()
        if proses.diterbitkan_pada
        else None,
        "pesan_galat": proses.pesan_galat,
    }


def _rinci(session: Session, proses: ProsesCluster) -> dict:
    refs = (
        session.query(RefCluster)
        .filter(RefCluster.id_proses == proses.id_proses)
        .order_by(RefCluster.nomor_cluster)
        .all()
    )
    sebaran = sebaran_proses(session, proses.id_proses)
    return {
        **_ringkas(proses),
        "algoritma": proses.algoritma,
        "jumlah_kecamatan": sum(
            item["jumlah_kecamatan"] for item in sebaran
        ),
        "sebaran": sebaran,
        "ref_cluster": [
            {
                "nomor_cluster": ref.nomor_cluster,
                "nama_cluster": ref.nama_cluster,
                "deskripsi": ref.deskripsi,
            }
            for ref in refs
        ],
        "nama_disalin": nama_disalin(session, proses),
    }


@router_klaster.get("")
@router_klaster.get("/")
def daftar_proses(
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> list[dict]:
    rows = (
        session.query(ProsesCluster)
        .order_by(
            ProsesCluster.tahun.desc(),
            ProsesCluster.tanggal_proses.desc(),
            ProsesCluster.id_proses.desc(),
        )
        .all()
    )
    return [_ringkas(proses) for proses in rows]


@router_klaster.post("/jalankan")
def jalankan(
    payload: JalankanRequest,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    try:
        jumlah_cluster = validasi_jumlah_cluster(payload.jumlah_cluster)
        data = ambil_data_tahun(session, payload.tahun)
    except GalatDataTahun as exc:
        _galat(422, exc.kode, exc.pesan)

    if len(data.kode_wilayah) < jumlah_cluster:
        _galat(
            422,
            "jumlah_cluster_melebihi_kecamatan",
            (
                f"jumlah_cluster {jumlah_cluster} melebihi jumlah kecamatan "
                f"{len(data.kode_wilayah)}"
            ),
        )

    berjalan = (
        session.query(ProsesCluster)
        .filter(
            ProsesCluster.tahun == payload.tahun,
            ProsesCluster.status == "berjalan",
        )
        .one_or_none()
    )
    if berjalan is not None:
        _galat(
            409,
            "proses_berjalan",
            f"Sudah ada proses klaster berjalan untuk tahun {payload.tahun}",
        )

    proses = ProsesCluster(
        id_sumber=data.id_sumber,
        tahun=payload.tahun,
        jumlah_cluster=jumlah_cluster,
        algoritma=ALGORITMA,
        variansi_pca=0.0,
        silhouette=0.0,
        pseudocount=payload.pseudocount,
        n_init=payload.n_init,
        random_state=payload.random_state,
        tanggal_proses=datetime.now(),
        status="berjalan",
        pesan_galat=None,
    )
    session.add(proses)
    try:
        session.flush()
    except IntegrityError:
        session.rollback()
        _galat(
            409,
            "proses_berjalan",
            f"Sudah ada proses klaster berjalan untuk tahun {payload.tahun}",
        )
    session.commit()

    catat_aksi_admin(
        "jalankan",
        admin.username,
        id_proses=proses.id_proses,
        tahun=proses.tahun,
        jumlah_cluster=proses.jumlah_cluster,
    )
    background_tasks.add_task(jalankan_proses_latar, proses.id_proses)
    return {
        "id_proses": proses.id_proses,
        "tahun": proses.tahun,
        "jumlah_cluster": proses.jumlah_cluster,
        "status": proses.status,
        "pesan": "Proses klaster dijadwalkan",
    }


@router_klaster.get("/{id_proses}")
def rinci_proses(
    id_proses: int,
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    return _rinci(session, _proses_atau_404(session, id_proses))


@router_klaster.patch("/{id_proses}/ref")
def sunting_ref(
    id_proses: int,
    payload: Union[RefUpdate, list[RefItem]],
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    proses = _proses_atau_404(session, id_proses)
    if proses.status == "terbit":
        _galat(
            409,
            "status_terbit",
            "Ref klaster proses terbit tidak boleh disunting",
        )

    items = payload.ref_cluster if isinstance(payload, RefUpdate) else payload
    nomor_dilihat: set[int] = set()
    for item in items:
        if item.nomor_cluster in nomor_dilihat:
            _galat(
                422,
                "ref_ganda",
                f"nomor_cluster {item.nomor_cluster} muncul lebih dari sekali",
            )
        nomor_dilihat.add(item.nomor_cluster)

    refs = {
        ref.nomor_cluster: ref
        for ref in session.query(RefCluster)
        .filter(RefCluster.id_proses == proses.id_proses)
        .all()
    }
    for item in items:
        ref = refs.get(item.nomor_cluster)
        if ref is None:
            _galat(
                422,
                "ref_tidak_ditemukan",
                f"nomor_cluster {item.nomor_cluster} tidak ditemukan",
            )
        ref.nama_cluster = item.nama_cluster.strip()
        ref.deskripsi = item.deskripsi.strip()

    session.commit()
    return _rinci(session, proses)


@router_klaster.post("/{id_proses}/terbitkan")
def terbitkan(
    id_proses: int,
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    proses = _proses_atau_404(session, id_proses)
    if proses.status != "selesai":
        _galat(
            409,
            "status_tidak_valid",
            "Hanya proses berstatus selesai yang dapat diterbitkan",
        )

    session.execute(
        update(ProsesCluster)
        .where(
            ProsesCluster.tahun == proses.tahun,
            ProsesCluster.status == "terbit",
            ProsesCluster.id_proses != proses.id_proses,
        )
        .values(status="selesai")
    )
    session.flush()

    proses.status = "terbit"
    proses.diterbitkan_pada = datetime.now()
    session.flush()
    session.commit()
    catat_aksi_admin(
        "terbitkan",
        admin.username,
        id_proses=proses.id_proses,
        tahun=proses.tahun,
    )
    return _rinci(session, proses)


@router_klaster.delete("/{id_proses}")
def hapus_proses(
    id_proses: int,
    session: Session = Depends(get_db),
    admin: PenggunaAdmin = Depends(wajib_admin),
) -> dict:
    proses = _proses_atau_404(session, id_proses)
    if proses.status not in {"draft", "gagal", "selesai"}:
        _galat(
            409,
            "status_tidak_valid",
            (
                "Proses berstatus terbit atau berjalan tidak boleh dihapus"
            ),
        )

    tahun_proses = proses.tahun
    session.query(HasilCluster).filter(
        HasilCluster.id_proses == proses.id_proses
    ).delete(synchronize_session=False)
    session.query(RefCluster).filter(
        RefCluster.id_proses == proses.id_proses
    ).delete(synchronize_session=False)
    session.delete(proses)
    session.commit()
    catat_aksi_admin(
        "hapus",
        admin.username,
        id_proses=id_proses,
        tahun=tahun_proses,
    )
    return {"id_proses": id_proses, "dihapus": True}
