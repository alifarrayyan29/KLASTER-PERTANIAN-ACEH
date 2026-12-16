"""Model SQLAlchemy untuk 7 tabel pada AGENTS.md (nama tabel/kolom persis).

Kolom bertanda `null` pada skema adalah nullable; kolom lain NOT NULL.
"""

from datetime import date, datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Wilayah(Base):
    __tablename__ = "wilayah"
    __table_args__ = (Index("ix_wilayah_kode_induk", "kode_induk"),)

    kode_wilayah: Mapped[str] = mapped_column(String, primary_key=True)
    nama_wilayah: Mapped[str] = mapped_column(String, nullable=False)
    tingkat: Mapped[str] = mapped_column(String, nullable=False)
    kode_induk: Mapped[Optional[str]] = mapped_column(
        String, ForeignKey("wilayah.kode_wilayah"), nullable=True
    )
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    batas_wilayah: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)


class SumberData(Base):
    __tablename__ = "sumber_data"

    id_sumber: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nama_dataset: Mapped[str] = mapped_column(String, nullable=False)
    instansi: Mapped[str] = mapped_column(String, nullable=False)
    url_sumber: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    tanggal_akses: Mapped[date] = mapped_column(Date, nullable=False)


class JenisSubsektor(Base):
    __tablename__ = "jenis_subsektor"

    id_subsektor: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nama_subsektor: Mapped[str] = mapped_column(String, nullable=False)


class DataUsahaPertanian(Base):
    __tablename__ = "data_usaha_pertanian"
    __table_args__ = (
        UniqueConstraint(
            "kode_wilayah",
            "id_subsektor",
            "tahun",
            name="uq_data_usaha_wilayah_subsektor_tahun",
        ),
        CheckConstraint(
            "jumlah_gurem <= jumlah_usaha",
            name="ck_data_usaha_gurem_le_usaha",
        ),
        Index("ix_data_usaha_pertanian_tahun", "tahun"),
    )

    id_data_usaha: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kode_wilayah: Mapped[str] = mapped_column(
        String, ForeignKey("wilayah.kode_wilayah"), nullable=False
    )
    id_subsektor: Mapped[int] = mapped_column(
        Integer, ForeignKey("jenis_subsektor.id_subsektor"), nullable=False
    )
    tahun: Mapped[int] = mapped_column(Integer, nullable=False)
    jumlah_usaha: Mapped[int] = mapped_column(Integer, nullable=False)
    jumlah_gurem: Mapped[int] = mapped_column(Integer, nullable=False)
    id_sumber: Mapped[int] = mapped_column(
        Integer, ForeignKey("sumber_data.id_sumber"), nullable=False
    )


class ProsesCluster(Base):
    __tablename__ = "proses_cluster"
    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'berjalan', 'selesai', 'terbit', 'gagal')",
            name="ck_proses_cluster_status",
        ),
        Index("ix_proses_cluster_tahun", "tahun"),
        Index(
            "uq_proses_cluster_terbit_per_tahun",
            "tahun",
            unique=True,
            postgresql_where=text("status = 'terbit'"),
        ),
        Index(
            "uq_proses_cluster_berjalan_per_tahun",
            "tahun",
            unique=True,
            postgresql_where=text("status = 'berjalan'"),
        ),
    )

    id_proses: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    id_sumber: Mapped[int] = mapped_column(
        Integer, ForeignKey("sumber_data.id_sumber"), nullable=False
    )
    tahun: Mapped[int] = mapped_column(Integer, nullable=False)
    jumlah_cluster: Mapped[int] = mapped_column(Integer, nullable=False)
    algoritma: Mapped[str] = mapped_column(String, nullable=False)
    variansi_pca: Mapped[float] = mapped_column(Float, nullable=False)
    silhouette: Mapped[float] = mapped_column(Float, nullable=False)
    pseudocount: Mapped[float] = mapped_column(
        Float, nullable=False, default=0.5, server_default=text("0.5")
    )
    n_init: Mapped[int] = mapped_column(
        Integer, nullable=False, default=50, server_default=text("50")
    )
    random_state: Mapped[int] = mapped_column(
        Integer, nullable=False, default=42, server_default=text("42")
    )
    tanggal_proses: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False)
    diterbitkan_pada: Mapped[Optional[datetime]] = mapped_column(
        DateTime, nullable=True
    )
    pesan_galat: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class PenggunaAdmin(Base):
    __tablename__ = "pengguna_admin"
    __table_args__ = (
        UniqueConstraint("username", name="uq_pengguna_admin_username"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String, nullable=False)
    hash_sandi: Mapped[str] = mapped_column(String, nullable=False)
    aktif: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    dibuat_pada: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.now
    )


class RiwayatImpor(Base):
    __tablename__ = "riwayat_impor"

    id_impor: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    berkas: Mapped[str] = mapped_column(String, nullable=False)
    tahun: Mapped[int] = mapped_column(Integer, nullable=False)
    jumlah_baris: Mapped[int] = mapped_column(Integer, nullable=False)
    id_sumber: Mapped[int] = mapped_column(
        Integer, ForeignKey("sumber_data.id_sumber"), nullable=False
    )
    pengguna: Mapped[str] = mapped_column(String, nullable=False)
    waktu: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.now
    )


class RefCluster(Base):
    __tablename__ = "ref_cluster"

    id_ref: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    id_proses: Mapped[int] = mapped_column(
        Integer, ForeignKey("proses_cluster.id_proses"), nullable=False
    )
    nomor_cluster: Mapped[int] = mapped_column(Integer, nullable=False)
    nama_cluster: Mapped[str] = mapped_column(String, nullable=False)
    deskripsi: Mapped[str] = mapped_column(String, nullable=False)


class HasilCluster(Base):
    __tablename__ = "hasil_cluster"
    __table_args__ = (
        UniqueConstraint(
            "id_proses",
            "kode_wilayah",
            name="uq_hasil_cluster_proses_wilayah",
        ),
        Index("ix_hasil_cluster_nomor_cluster", "nomor_cluster"),
    )

    id_hasil: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    id_proses: Mapped[int] = mapped_column(
        Integer, ForeignKey("proses_cluster.id_proses"), nullable=False
    )
    kode_wilayah: Mapped[str] = mapped_column(
        String, ForeignKey("wilayah.kode_wilayah"), nullable=False
    )
    nomor_cluster: Mapped[int] = mapped_column(Integer, nullable=False)
    jarak_cluster: Mapped[float] = mapped_column(Float, nullable=False)
