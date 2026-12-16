"""Buat pengguna & database khusus aplikasi di PostgreSQL lokal.

Jalankan di terminal Anda sendiri (kata sandi superuser diminta lewat
getpass dan tidak pernah disimpan ke berkas apa pun):

    backend\\.venv\\Scripts\\python.exe scripts\\bootstrap_db.py

Skrip ini membuat pengguna ``dashboard_pertanian_user`` dengan kata sandi
acak, database ``dashboard_pertanian`` dan ``dashboard_pertanian_test``
(keduanya milik pengguna itu), lalu menulis ``DATABASE_URL``,
``TEST_DATABASE_URL``, ``JWT_SECRET`` acak (bila belum ada), dan
``CORS_ORIGINS`` bawaan ke ``.env`` di root repo (tidak ter-commit).
Database lain di server tidak disentuh.
"""

from __future__ import annotations

import getpass
import re
import secrets
from pathlib import Path
from urllib.parse import quote

import psycopg
from psycopg import sql

HOST = "localhost"
PORT = 5432
APP_USER = "dashboard_pertanian_user"
APP_DB = "dashboard_pertanian"
TEST_DB = "dashboard_pertanian_test"
REPO_ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = REPO_ROOT / ".env"


def _validate_identifier(name: str) -> None:
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", name):
        raise ValueError(f"Identifier tidak valid: {name!r}")


def _write_env(app_password: str) -> None:
    quoted = quote(app_password, safe="")
    entries = {
        "DATABASE_URL": f"postgresql+psycopg://{APP_USER}:{quoted}@{HOST}:{PORT}/{APP_DB}",
        "TEST_DATABASE_URL": f"postgresql+psycopg://{APP_USER}:{quoted}@{HOST}:{PORT}/{TEST_DB}",
    }
    lines: dict[str, str] = {}
    if ENV_PATH.exists():
        for raw in ENV_PATH.read_text(encoding="utf-8").splitlines():
            if "=" in raw and not raw.startswith("#"):
                lines[raw.split("=", 1)[0].strip()] = raw
    if not lines.get("JWT_SECRET", "").split("=", 1)[-1].strip():
        entries["JWT_SECRET"] = f"JWT_SECRET={secrets.token_urlsafe(48)}"
    if not lines.get("CORS_ORIGINS", "").split("=", 1)[-1].strip():
        entries["CORS_ORIGINS"] = "CORS_ORIGINS=http://localhost:5173"
    for key, value in entries.items():
        lines[key] = f"{key}={value}"
    ENV_PATH.write_text("\n".join(lines.values()) + "\n", encoding="utf-8")


def main() -> None:
    for name in (APP_USER, APP_DB, TEST_DB):
        _validate_identifier(name)

    superuser = input("Pengguna superuser PostgreSQL [postgres]: ").strip() or "postgres"
    superuser_password = getpass.getpass("Kata sandi superuser (tidak disimpan): ")
    app_password = secrets.token_urlsafe(24)

    with psycopg.connect(
        host=HOST,
        port=PORT,
        dbname="postgres",
        user=superuser,
        password=superuser_password,
        connect_timeout=5,
        autocommit=True,
    ) as conn:
        exists = conn.execute(
            "SELECT 1 FROM pg_roles WHERE rolname = %s", (APP_USER,)
        ).fetchone()
        if exists:
            conn.execute(
                sql.SQL("ALTER USER {} WITH PASSWORD {}").format(
                    sql.Identifier(APP_USER), sql.Literal(app_password)
                )
            )
            print(f"Pengguna {APP_USER} sudah ada; kata sandinya diperbarui.")
        else:
            conn.execute(
                sql.SQL("CREATE USER {} WITH PASSWORD {}").format(
                    sql.Identifier(APP_USER), sql.Literal(app_password)
                )
            )
            print(f"Pengguna {APP_USER} dibuat.")

        for db_name in (APP_DB, TEST_DB):
            exists = conn.execute(
                "SELECT 1 FROM pg_database WHERE datname = %s", (db_name,)
            ).fetchone()
            if exists:
                print(f"Database {db_name} sudah ada; tidak diubah.")
            else:
                conn.execute(
                    sql.SQL("CREATE DATABASE {} OWNER {}").format(
                        sql.Identifier(db_name), sql.Identifier(APP_USER)
                    )
                )
                print(f"Database {db_name} dibuat (pemilik: {APP_USER}).")

    _write_env(app_password)
    print(f"Kredensial aplikasi ditulis ke {ENV_PATH} (tidak ter-commit).")


if __name__ == "__main__":
    main()
