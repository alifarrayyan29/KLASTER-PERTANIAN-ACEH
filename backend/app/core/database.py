"""Engine/session SQLAlchemy dari ``DATABASE_URL`` pada berkas ``.env``.

Kredensial hanya dibaca dari lingkungan (``.env`` di root repo), tidak pernah
ditulis di kode. Pembuatan engine bersifat malas (lazy) agar impor modul
tidak membutuhkan database yang tersedia.
"""

import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import Engine, create_engine, make_url
from sqlalchemy.orm import Session, sessionmaker

REPO_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(REPO_ROOT / ".env")


def get_database_url() -> str:
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError(
            "DATABASE_URL belum diatur. Salin .env.example menjadi .env "
            "atau jalankan scripts/bootstrap_db.py."
        )
    return url


def get_test_database_url() -> str:
    url = os.getenv("TEST_DATABASE_URL")
    if url:
        return url
    base = make_url(get_database_url())
    return base.set(database=f"{base.database}_test").render_as_string(
        hide_password=False
    )


_engines: dict[str, Engine] = {}


def get_engine(url: str | None = None) -> Engine:
    resolved = url or get_database_url()
    if resolved not in _engines:
        _engines[resolved] = create_engine(resolved, pool_pre_ping=True)
    return _engines[resolved]


def get_session_factory(url: str | None = None) -> sessionmaker[Session]:
    return sessionmaker(bind=get_engine(url), expire_on_commit=False)


def get_db():
    """Dependensi FastAPI: satu sesi database per permintaan."""
    factory = get_session_factory()
    with factory() as session:
        yield session
