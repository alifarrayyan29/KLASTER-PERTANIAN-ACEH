"""Tabel riwayat impor data admin.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "riwayat_impor",
        sa.Column("id_impor", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("berkas", sa.String(), nullable=False),
        sa.Column("tahun", sa.Integer(), nullable=False),
        sa.Column("jumlah_baris", sa.Integer(), nullable=False),
        sa.Column("id_sumber", sa.Integer(), nullable=False),
        sa.Column("pengguna", sa.String(), nullable=False),
        sa.Column(
            "waktu",
            sa.DateTime(),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(
            ["id_sumber"], ["sumber_data.id_sumber"]
        ),
        sa.PrimaryKeyConstraint("id_impor"),
    )


def downgrade() -> None:
    op.drop_table("riwayat_impor")
