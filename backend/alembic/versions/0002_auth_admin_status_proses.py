"""Tabel admin, CHECK status proses_cluster, dan penerbitan proses 2023.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "pengguna_admin",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("username", sa.String(), nullable=False),
        sa.Column("hash_sandi", sa.String(), nullable=False),
        sa.Column("aktif", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "dibuat_pada",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("username", name="uq_pengguna_admin_username"),
    )
    op.add_column(
        "proses_cluster",
        sa.Column("diterbitkan_pada", sa.DateTime(), nullable=True),
    )
    op.create_check_constraint(
        "ck_proses_cluster_status",
        "proses_cluster",
        "status IN ('draft', 'berjalan', 'selesai', 'terbit', 'gagal')",
    )
    op.create_index(
        "uq_proses_cluster_terbit_per_tahun",
        "proses_cluster",
        ["tahun"],
        unique=True,
        postgresql_where=sa.text("status = 'terbit'"),
    )
    op.execute(
        "UPDATE proses_cluster "
        "SET status = 'terbit', "
        "diterbitkan_pada = COALESCE(diterbitkan_pada, now()) "
        "WHERE tahun = 2023 AND status = 'selesai'"
    )


def downgrade() -> None:
    op.execute(
        "UPDATE proses_cluster "
        "SET status = 'selesai' "
        "WHERE tahun = 2023 AND status = 'terbit'"
    )
    op.drop_index(
        "uq_proses_cluster_terbit_per_tahun",
        table_name="proses_cluster",
        postgresql_where=sa.text("status = 'terbit'"),
    )
    op.drop_constraint(
        "ck_proses_cluster_status", "proses_cluster", type_="check"
    )
    op.drop_column("proses_cluster", "diterbitkan_pada")
    op.drop_table("pengguna_admin")
