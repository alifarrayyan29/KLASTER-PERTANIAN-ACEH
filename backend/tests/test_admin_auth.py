"""Pengujian autentikasi admin Tahap 12 (JWT HS256, Argon2id, rate limit)."""

import secrets
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient

from app.admin import reset_pembatas_login
from app.core.database import get_db
from app.core.security import get_jwt_secret, hash_sandi
from app.main import app
from app.models import PenggunaAdmin

SECRET_UJI = secrets.token_urlsafe(48)
SANDI_UJI = secrets.token_urlsafe(16)


@pytest.fixture()
def admin_client(db_session, monkeypatch):
    monkeypatch.setenv("JWT_SECRET", SECRET_UJI)
    reset_pembatas_login()
    admin = PenggunaAdmin(
        username="admin",
        hash_sandi=hash_sandi(SANDI_UJI),
        aktif=True,
    )
    db_session.add(admin)
    db_session.commit()
    app.dependency_overrides[get_db] = lambda: db_session
    client = TestClient(app)
    try:
        yield client, db_session
    finally:
        reset_pembatas_login()
        app.dependency_overrides.pop(get_db, None)


def _login(client, username="admin", password=SANDI_UJI):
    return client.post(
        "/api/admin/login",
        json={"username": username, "password": password},
    )


def test_login_benar_menghasilkan_token_jwt(admin_client) -> None:
    client, _ = admin_client
    response = _login(client)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"] == body["token"]
    assert 0 < body["expires_in"] <= 15 * 60
    payload = jwt.decode(
        body["access_token"],
        SECRET_UJI,
        algorithms=["HS256"],
        options={"require": ["sub", "exp", "iat"]},
    )
    assert payload["sub"] == "admin"
    assert payload["exp"] > payload["iat"]


def test_login_salah_dan_akun_tidak_aktif_ditolak(admin_client) -> None:
    client, session = admin_client
    assert _login(client, password="salah").status_code == 401
    assert _login(client, username="tidak-ada").status_code == 401
    admin = session.query(PenggunaAdmin).filter_by(username="admin").one()
    admin.aktif = False
    session.commit()
    response = _login(client)
    assert response.status_code == 401


def test_token_kedaluwarsa_ditolak(admin_client) -> None:
    client, _ = admin_client
    now = datetime.now(timezone.utc)
    token = jwt.encode(
        {"sub": "admin", "iat": now - timedelta(hours=1), "exp": now - timedelta(minutes=1)},
        SECRET_UJI,
        algorithm="HS256",
    )
    response = client.get(
        "/api/admin/sesi", headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 401


def test_rute_admin_tanpa_token_401_dan_dengan_token_200(admin_client) -> None:
    client, _ = admin_client
    for path in ("/api/admin", "/api/admin/sesi"):
        response = client.get(path)
        assert response.status_code == 401, path
        assert response.headers.get("www-authenticate") == "Bearer"

    token = _login(client).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    response = client.get("/api/admin/sesi", headers=headers)
    assert response.status_code == 200
    assert response.json() == {"username": "admin", "aktif": True}


def test_batas_percobaan_login_per_ip(admin_client) -> None:
    client, _ = admin_client
    for _ in range(5):
        assert _login(client, password="salah").status_code == 401
    keenam = _login(client, password="salah")
    assert keenam.status_code == 429
    assert "Retry-After" in keenam.headers
    reset_pembatas_login()
    assert _login(client).status_code == 200


def test_jwt_secret_wajib_tanpa_nilai_bawaan(monkeypatch) -> None:
    monkeypatch.delenv("JWT_SECRET", raising=False)
    with pytest.raises(RuntimeError):
        get_jwt_secret()
