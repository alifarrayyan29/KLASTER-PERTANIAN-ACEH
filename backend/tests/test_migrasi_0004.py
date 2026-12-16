"""Pengujian migrasi Alembic 0004 (parameter klaster pada proses_cluster)."""

from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text

from app.core.database import get_test_database_url

REPO_ROOT = Path(__file__).resolve().parents[2]
ALEMBIC_INI = REPO_ROOT / "backend" / "alembic.ini"
SCHEMA = "uji_migrasi_0004"


def _jalankan(engine, fungsi, revisi: str) -> None:
    with engine.begin() as connection:
        cfg = Config(str(ALEMBIC_INI))
        cfg.attributes["connection"] = connection
        fungsi(cfg, revisi)


def _kolom(connection, schema: str, table: str) -> set[str]:
    return set(
        connection.execute(
            text(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_schema = :schema AND table_name = :table"
            ),
            {"schema": schema, "table": table},
        ).scalars()
    )


def test_migrasi_0004_naik_turun_dan_mengisi_baris_2023(test_engine) -> None:
    with test_engine.begin() as connection:
        connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
        connection.execute(text(f"CREATE SCHEMA {SCHEMA}"))

    engine = create_engine(
        get_test_database_url(),
        connect_args={"options": f"-csearch_path={SCHEMA}"},
    )
    try:
        _jalankan(engine, command.upgrade, "0003")
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO sumber_data "
                    "(nama_dataset, instansi, url_sumber, tanggal_akses) VALUES "
                    "('uji', 'uji', NULL, DATE '2026-01-01')"
                )
            )
            id_sumber = connection.execute(
                text("SELECT id_sumber FROM sumber_data")
            ).scalar_one()
            connection.execute(
                text(
                    "INSERT INTO proses_cluster "
                    "(id_sumber, tahun, jumlah_cluster, algoritma, variansi_pca, "
                    "silhouette, tanggal_proses, status) VALUES "
                    "(:id_sumber, 2023, 4, 'uji', 0.789, 0.321, now(), 'selesai')"
                ),
                {"id_sumber": id_sumber},
            )
            assert "pseudocount" not in _kolom(
                connection, SCHEMA, "proses_cluster"
            )

        _jalankan(engine, command.upgrade, "head")
        with engine.begin() as connection:
            kolom = _kolom(connection, SCHEMA, "proses_cluster")
            assert {"pseudocount", "n_init", "random_state"} <= kolom
            baris = connection.execute(
                text(
                    "SELECT pseudocount, n_init, random_state "
                    "FROM proses_cluster WHERE tahun = 2023"
                )
            ).one()
            assert float(baris.pseudocount) == pytest.approx(0.5)
            assert baris.n_init == 50
            assert baris.random_state == 42

        _jalankan(engine, command.downgrade, "0003")
        with engine.begin() as connection:
            kolom = _kolom(connection, SCHEMA, "proses_cluster")
            assert "pseudocount" not in kolom
            assert "n_init" not in kolom
            assert "random_state" not in kolom

        _jalankan(engine, command.upgrade, "head")
        _jalankan(engine, command.downgrade, "base")
        with engine.begin() as connection:
            assert _kolom(connection, SCHEMA, "proses_cluster") == set()
        _jalankan(engine, command.upgrade, "head")
    finally:
        engine.dispose()
        with test_engine.begin() as connection:
            connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
