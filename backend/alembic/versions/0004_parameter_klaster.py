"""Kolom parameter klaster pada proses_cluster.

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "proses_cluster",
        sa.Column(
            "pseudocount",
            sa.Float(),
            nullable=False,
            server_default=sa.text("0.5"),
        ),
    )
    op.add_column(
        "proses_cluster",
        sa.Column(
            "n_init",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("50"),
        ),
    )
    op.add_column(
        "proses_cluster",
        sa.Column(
            "random_state",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("42"),
        ),
    )
    op.execute(
        "UPDATE proses_cluster "
        "SET pseudocount = 0.5, n_init = 50, random_state = 42 "
        "WHERE tahun = 2023"
    )


def downgrade() -> None:
    op.drop_column("proses_cluster", "random_state")
    op.drop_column("proses_cluster", "n_init")
    op.drop_column("proses_cluster", "pseudocount")
