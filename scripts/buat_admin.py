"""Buat atau perbarui akun admin dashboard lewat prompt terminal.

Username dan kata sandi diminta lewat prompt (kata sandi memakai getpass,
tidak ditampilkan dan tidak pernah disimpan ke repo/seed). Hash sandi
disimpan sebagai Argon2id di tabel ``pengguna_admin``.

Jalankan dari root repo setelah migrasi:

    backend\\.venv\\Scripts\\python.exe scripts\\buat_admin.py
"""

from __future__ import annotations

import getpass
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy.orm import Session  # noqa: E402

from app.core.database import (  # noqa: E402
    get_database_url,
    get_session_factory,
)
from app.core.security import hash_sandi  # noqa: E402
from app.models import PenggunaAdmin  # noqa: E402


def buat_atau_perbarui_admin(session: Session, username: str, sandi: str) -> PenggunaAdmin:
    username = username.strip()
    if not username:
        raise ValueError("Username tidak boleh kosong")
    if not sandi:
        raise ValueError("Kata sandi tidak boleh kosong")
    admin = (
        session.query(PenggunaAdmin).filter_by(username=username).one_or_none()
    )
    if admin is None:
        admin = PenggunaAdmin(
            username=username,
            hash_sandi=hash_sandi(sandi),
            aktif=True,
        )
        session.add(admin)
    else:
        admin.hash_sandi = hash_sandi(sandi)
        admin.aktif = True
    session.flush()
    return admin


def main() -> None:
    username = input("Username admin: ").strip()
    sandi = getpass.getpass("Kata sandi admin (tidak ditampilkan): ")
    if not username:
        raise SystemExit("Username tidak boleh kosong.")
    if not sandi:
        raise SystemExit("Kata sandi tidak boleh kosong.")

    factory = get_session_factory(get_database_url())
    with factory() as session:
        try:
            admin = buat_atau_perbarui_admin(session, username, sandi)
            session.commit()
        except Exception:
            session.rollback()
            raise
    print(f"Akun admin '{admin.username}' siap digunakan.")


if __name__ == "__main__":
    main()
