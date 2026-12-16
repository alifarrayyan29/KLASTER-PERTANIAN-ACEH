"""Pengujian migrasi Alembic 0005 (pesan_galat dan indeks proses berjalan)."""

from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError

from app.core.database import get_test_database_url

REPO_ROOT = Path(__file__).resolve().parents[2]
ALEMBIC_INI = REPO_ROOT / "backend" / "alembic.ini"
SCHEMA = "uji_migrasi_0005"
INDEKS = "uq_proses_cluster_berjalan_per_tahun"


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


def _definisi_indeks(connection, schema: str) -> str | None:
    return connection.execute(
        text(
            "SELECT indexdef FROM pg_indexes "
            "WHERE schemaname = :schema AND tablename = 'proses_cluster' "
            "AND indexname = :indeks"
        ),
        {"schema": schema, "indeks": INDEKS},
    ).scalar_one_or_none()


def _sisip_proses(connection, id_sumber: int, tahun: int, status: str) -> None:
    connection.execute(
        text(
            "INSERT INTO proses_cluster "
            "(id_sumber, tahun, jumlah_cluster, algoritma, variansi_pca, "
            "silhouette, pseudocount, n_init, random_state, tanggal_proses, "
            "status) VALUES "
            "(:id_sumber, :tahun, 4, 'uji', 0.789, 0.321, 0.5, 50, 42, "
            "now(), :status)"
        ),
        {"id_sumber": id_sumber, "tahun": tahun, "status": status},
    )


def test_migrasi_0005_naik_turun_dan_indeks_berjalan(test_engine) -> None:
    with test_engine.begin() as connection:
        connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
        connection.execute(text(f"CREATE SCHEMA {SCHEMA}"))

    engine = create_engine(
        get_test_database_url(),
        connect_args={"options": f"-csearch_path={SCHEMA}"},
    )
    try:
        _jalankan(engine, command.upgrade, "0004")
        with engine.begin() as connection:
            assert "pesan_galat" not in _kolom(connection, SCHEMA, "proses_cluster")
            assert _definisi_indeks(connection, SCHEMA) is None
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

        _jalankan(engine, command.upgrade, "head")
        with engine.begin() as connection:
            assert "pesan_galat" in _kolom(connection, SCHEMA, "proses_cluster")
            definisi = _definisi_indeks(connection, SCHEMA)
            assert definisi is not None
            assert "UNIQUE" in definisi.upper()
            assert "WHERE" in definisi.upper()
            assert "'berjalan'" in definisi
            _sisip_proses(connection, id_sumber, 2025, "berjalan")
            # Status lain pada tahun yang sama tetap diizinkan.
            _sisip_proses(connection, id_sumber, 2025, "selesai")

        with engine.connect() as connection:
            transaksi = connection.begin()
            with pytest.raises(IntegrityError):
                _sisip_proses(connection, id_sumber, 2025, "berjalan")
            transaksi.rollback()

        _jalankan(engine, command.downgrade, "0004")
        with engine.begin() as connection:
            assert "pesan_galat" not in _kolom(connection, SCHEMA, "proses_cluster")
            assert _definisi_indeks(connection, SCHEMA) is None

        _jalankan(engine, command.upgrade, "head")
        _jalankan(engine, command.downgrade, "base")
        with engine.begin() as connection:
            assert _kolom(connection, SCHEMA, "proses_cluster") == set()
        _jalankan(engine, command.upgrade, "head")
    finally:
        engine.dispose()
        with test_engine.begin() as connection:
            connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
