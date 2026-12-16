"""Pengujian migrasi Alembic 0002 (upgrade, downgrade, migrasi data)."""

from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError

from app.core.database import get_test_database_url

REPO_ROOT = Path(__file__).resolve().parents[2]
ALEMBIC_INI = REPO_ROOT / "backend" / "alembic.ini"
SCHEMA = "uji_migrasi_0002"


def _jalankan(engine, fungsi, revisi: str) -> None:
    with engine.begin() as connection:
        cfg = Config(str(ALEMBIC_INI))
        cfg.attributes["connection"] = connection
        fungsi(cfg, revisi)


def _tabel(connection, schema: str) -> set[str]:
    return set(
        connection.execute(
            text(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = :schema"
            ),
            {"schema": schema},
        ).scalars()
    )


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


def test_migrasi_0002_naik_turun_dan_migrasi_data(test_engine) -> None:
    with test_engine.begin() as connection:
        connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
        connection.execute(text(f"CREATE SCHEMA {SCHEMA}"))

    engine = create_engine(
        get_test_database_url(),
        connect_args={"options": f"-csearch_path={SCHEMA}"},
    )
    try:
        _jalankan(engine, command.upgrade, "0001")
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

        _jalankan(engine, command.upgrade, "head")
        with engine.begin() as connection:
            assert "pengguna_admin" in _tabel(connection, SCHEMA)
            assert _kolom(connection, SCHEMA, "pengguna_admin") == {
                "id",
                "username",
                "hash_sandi",
                "aktif",
                "dibuat_pada",
            }
            assert "diterbitkan_pada" in _kolom(
                connection, SCHEMA, "proses_cluster"
            )
            status, diterbitkan = connection.execute(
                text("SELECT status, diterbitkan_pada FROM proses_cluster")
            ).one()
            assert status == "terbit"
            assert diterbitkan is not None

            constraints = set(
                connection.execute(
                    text(
                        "SELECT con.conname FROM pg_constraint con "
                        "JOIN pg_namespace ns ON ns.oid = con.connamespace "
                        "WHERE ns.nspname = :schema "
                        "AND con.conname = 'ck_proses_cluster_status'"
                    ),
                    {"schema": SCHEMA},
                ).scalars()
            )
            assert constraints == {"ck_proses_cluster_status"}

            with pytest.raises(IntegrityError):
                with connection.begin_nested():
                    connection.execute(
                        text("UPDATE proses_cluster SET status = 'status-asing'")
                    )

            with pytest.raises(IntegrityError):
                with connection.begin_nested():
                    connection.execute(
                        text(
                            "INSERT INTO pengguna_admin "
                            "(username, hash_sandi, aktif) VALUES ('a', 'x', true), "
                            "('a', 'y', true)"
                        )
                    )

        _jalankan(engine, command.downgrade, "0001")
        with engine.begin() as connection:
            assert "pengguna_admin" not in _tabel(connection, SCHEMA)
            assert "diterbitkan_pada" not in _kolom(
                connection, SCHEMA, "proses_cluster"
            )
            assert (
                set(
                    connection.execute(
                        text(
                            "SELECT con.conname FROM pg_constraint con "
                            "JOIN pg_namespace ns ON ns.oid = con.connamespace "
                            "WHERE ns.nspname = :schema "
                            "AND con.conname = 'ck_proses_cluster_status'"
                        ),
                        {"schema": SCHEMA},
                    ).scalars()
                )
                == set()
            )
            status = connection.execute(
                text("SELECT status FROM proses_cluster")
            ).scalar_one()
            assert status == "selesai"

        _jalankan(engine, command.upgrade, "head")
        _jalankan(engine, command.downgrade, "base")
        with engine.begin() as connection:
            sisa = _tabel(connection, SCHEMA)
            assert sisa <= {"alembic_version"}
        _jalankan(engine, command.upgrade, "head")
    finally:
        engine.dispose()
        with test_engine.begin() as connection:
            connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
