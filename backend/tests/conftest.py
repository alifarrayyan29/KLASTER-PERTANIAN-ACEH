"""Fixture database tes terpisah (``dashboard_pertanian_test``).

Tabel dibuat dari metadata model pada database tes, lalu seluruh isi
dibersihkan (TRUNCATE) sebelum tiap pengujian sehingga data uji tidak
mengotori database utama maupun antar pengujian.
"""

from collections.abc import Iterator

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_engine, get_test_database_url
from app.models import Base


@pytest.fixture(scope="session")
def test_engine():
    engine = get_engine(get_test_database_url())
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture()
def db_session(test_engine) -> Iterator[Session]:
    with test_engine.begin() as conn:
        tables = ", ".join(Base.metadata.tables)
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    session = Session(test_engine)
    try:
        yield session
    finally:
        session.rollback()
        session.close()
        with test_engine.begin() as conn:
            tables = ", ".join(Base.metadata.tables)
            conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
