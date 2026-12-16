"""Pengujian migrasi Alembic 0003 (tabel riwayat_impor)."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text

from app.core.database import get_test_database_url

REPO_ROOT = Path(__file__).resolve().parents[2]
ALEMBIC_INI = REPO_ROOT / "backend" / "alembic.ini"
SCHEMA = "uji_migrasi_0003"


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


def test_migrasi_0003_naik_turun(test_engine) -> None:
    with test_engine.begin() as connection:
        connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
        connection.execute(text(f"CREATE SCHEMA {SCHEMA}"))

    engine = create_engine(
        get_test_database_url(),
        connect_args={"options": f"-csearch_path={SCHEMA}"},
    )
    try:
        _jalankan(engine, command.upgrade, "0002")
        with engine.begin() as connection:
            assert "riwayat_impor" not in _tabel(connection, SCHEMA)

        _jalankan(engine, command.upgrade, "head")
        with engine.begin() as connection:
            assert "riwayat_impor" in _tabel(connection, SCHEMA)
            assert _kolom(connection, SCHEMA, "riwayat_impor") == {
                "id_impor",
                "berkas",
                "tahun",
                "jumlah_baris",
                "id_sumber",
                "pengguna",
                "waktu",
            }
            assert (
                connection.execute(
                    text(
                        "SELECT count(*) FROM information_schema.table_constraints "
                        "WHERE table_schema = :schema "
                        "AND table_name = 'riwayat_impor' "
                        "AND constraint_type = 'FOREIGN KEY'"
                    ),
                    {"schema": SCHEMA},
                ).scalar_one()
                == 1
            )

        _jalankan(engine, command.downgrade, "0002")
        with engine.begin() as connection:
            assert "riwayat_impor" not in _tabel(connection, SCHEMA)

        _jalankan(engine, command.upgrade, "head")
        _jalankan(engine, command.downgrade, "base")
        with engine.begin() as connection:
            assert _tabel(connection, SCHEMA) <= {"alembic_version"}
        _jalankan(engine, command.upgrade, "head")
    finally:
        engine.dispose()
        with test_engine.begin() as connection:
            connection.execute(text(f"DROP SCHEMA IF EXISTS {SCHEMA} CASCADE"))
