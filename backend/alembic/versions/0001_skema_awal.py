"""Skema awal: 7 tabel sesuai AGENTS.md.

Revision ID: 0001
Revises:
Create Date: 2026-12-15
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "sumber_data",
        sa.Column("id_sumber", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("nama_dataset", sa.String(), nullable=False),
        sa.Column("instansi", sa.String(), nullable=False),
        sa.Column("url_sumber", sa.String(), nullable=True),
        sa.Column("tanggal_akses", sa.Date(), nullable=False),
        sa.PrimaryKeyConstraint("id_sumber"),
    )
    op.create_table(
        "jenis_subsektor",
        sa.Column("id_subsektor", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("nama_subsektor", sa.String(), nullable=False),
        sa.PrimaryKeyConstraint("id_subsektor"),
    )
    op.create_table(
        "wilayah",
        sa.Column("kode_wilayah", sa.String(), nullable=False),
        sa.Column("nama_wilayah", sa.String(), nullable=False),
        sa.Column("tingkat", sa.String(), nullable=False),
        sa.Column("kode_induk", sa.String(), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("batas_wilayah", JSONB(), nullable=True),
        sa.ForeignKeyConstraint(["kode_induk"], ["wilayah.kode_wilayah"]),
        sa.PrimaryKeyConstraint("kode_wilayah"),
    )
    op.create_index("ix_wilayah_kode_induk", "wilayah", ["kode_induk"])
    op.create_table(
        "proses_cluster",
        sa.Column("id_proses", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_sumber", sa.Integer(), nullable=False),
        sa.Column("tahun", sa.Integer(), nullable=False),
        sa.Column("jumlah_cluster", sa.Integer(), nullable=False),
        sa.Column("algoritma", sa.String(), nullable=False),
        sa.Column("variansi_pca", sa.Float(), nullable=False),
        sa.Column("silhouette", sa.Float(), nullable=False),
        sa.Column("tanggal_proses", sa.DateTime(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.ForeignKeyConstraint(["id_sumber"], ["sumber_data.id_sumber"]),
        sa.PrimaryKeyConstraint("id_proses"),
    )
    op.create_index("ix_proses_cluster_tahun", "proses_cluster", ["tahun"])
    op.create_table(
        "data_usaha_pertanian",
        sa.Column("id_data_usaha", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("kode_wilayah", sa.String(), nullable=False),
        sa.Column("id_subsektor", sa.Integer(), nullable=False),
        sa.Column("tahun", sa.Integer(), nullable=False),
        sa.Column("jumlah_usaha", sa.Integer(), nullable=False),
        sa.Column("jumlah_gurem", sa.Integer(), nullable=False),
        sa.Column("id_sumber", sa.Integer(), nullable=False),
        sa.CheckConstraint("jumlah_gurem <= jumlah_usaha", name="ck_data_usaha_gurem_le_usaha"),
        sa.ForeignKeyConstraint(["id_subsektor"], ["jenis_subsektor.id_subsektor"]),
        sa.ForeignKeyConstraint(["id_sumber"], ["sumber_data.id_sumber"]),
        sa.ForeignKeyConstraint(["kode_wilayah"], ["wilayah.kode_wilayah"]),
        sa.PrimaryKeyConstraint("id_data_usaha"),
        sa.UniqueConstraint(
            "kode_wilayah", "id_subsektor", "tahun", name="uq_data_usaha_wilayah_subsektor_tahun"
        ),
    )
    op.create_index("ix_data_usaha_pertanian_tahun", "data_usaha_pertanian", ["tahun"])
    op.create_table(
        "ref_cluster",
        sa.Column("id_ref", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_proses", sa.Integer(), nullable=False),
        sa.Column("nomor_cluster", sa.Integer(), nullable=False),
        sa.Column("nama_cluster", sa.String(), nullable=False),
        sa.Column("deskripsi", sa.String(), nullable=False),
        sa.ForeignKeyConstraint(["id_proses"], ["proses_cluster.id_proses"]),
        sa.PrimaryKeyConstraint("id_ref"),
    )
    op.create_table(
        "hasil_cluster",
        sa.Column("id_hasil", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_proses", sa.Integer(), nullable=False),
        sa.Column("kode_wilayah", sa.String(), nullable=False),
        sa.Column("nomor_cluster", sa.Integer(), nullable=False),
        sa.Column("jarak_cluster", sa.Float(), nullable=False),
        sa.ForeignKeyConstraint(["id_proses"], ["proses_cluster.id_proses"]),
        sa.ForeignKeyConstraint(["kode_wilayah"], ["wilayah.kode_wilayah"]),
        sa.PrimaryKeyConstraint("id_hasil"),
        sa.UniqueConstraint("id_proses", "kode_wilayah", name="uq_hasil_cluster_proses_wilayah"),
    )
    op.create_index("ix_hasil_cluster_nomor_cluster", "hasil_cluster", ["nomor_cluster"])


def downgrade() -> None:
    op.drop_index("ix_hasil_cluster_nomor_cluster", table_name="hasil_cluster")
    op.drop_table("hasil_cluster")
    op.drop_table("ref_cluster")
    op.drop_index("ix_data_usaha_pertanian_tahun", table_name="data_usaha_pertanian")
    op.drop_table("data_usaha_pertanian")
    op.drop_index("ix_proses_cluster_tahun", table_name="proses_cluster")
    op.drop_table("proses_cluster")
    op.drop_index("ix_wilayah_kode_induk", table_name="wilayah")
    op.drop_table("wilayah")
    op.drop_table("jenis_subsektor")
    op.drop_table("sumber_data")
