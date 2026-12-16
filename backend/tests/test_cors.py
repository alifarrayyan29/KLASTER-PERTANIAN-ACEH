"""Pengujian konfigurasi CORS Tahap 12."""

import pytest
from fastapi.testclient import TestClient

from app.main import app, get_cors_origins

ORIGIN_SAH = "http://localhost:5173"
ORIGIN_ASING = "http://evil.example"


def test_preflight_origin_diizinkan() -> None:
    client = TestClient(app)
    response = client.options(
        "/api/admin/login",
        headers={
            "Origin": ORIGIN_SAH,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Content-Type",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == ORIGIN_SAH
    assert "POST" in response.headers.get("access-control-allow-methods", "")
    allow_headers = response.headers.get("access-control-allow-headers", "").lower()
    assert "authorization" in allow_headers
    assert "content-type" in allow_headers


def test_preflight_origin_tidak_diizinkan() -> None:
    client = TestClient(app)
    response = client.options(
        "/api/ringkasan",
        headers={
            "Origin": ORIGIN_ASING,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_cors_origins_dibaca_dari_env_tanpa_wildcard(monkeypatch) -> None:
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    assert get_cors_origins() == ["http://localhost:5173"]

    monkeypatch.setenv(
        "CORS_ORIGINS", "https://dashboard.example, https://admin.example"
    )
    assert get_cors_origins() == [
        "https://dashboard.example",
        "https://admin.example",
    ]

    monkeypatch.setenv("CORS_ORIGINS", "*")
    with pytest.raises(RuntimeError):
        get_cors_origins()
