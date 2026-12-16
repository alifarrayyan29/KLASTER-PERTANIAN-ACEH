"""Pesan galat proses dan indeks unik proses berjalan per tahun.

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "proses_cluster",
        sa.Column("pesan_galat", sa.Text(), nullable=True),
    )
    op.create_index(
        "uq_proses_cluster_berjalan_per_tahun",
        "proses_cluster",
        ["tahun"],
        unique=True,
        postgresql_where=sa.text("status = 'berjalan'"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_proses_cluster_berjalan_per_tahun",
        table_name="proses_cluster",
        postgresql_where=sa.text("status = 'berjalan'"),
    )
    op.drop_column("proses_cluster", "pesan_galat")
