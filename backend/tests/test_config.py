from fastapi.testclient import TestClient

from app.core.config import load_config
from app.main import app

client = TestClient(app)


def test_config_pusat() -> None:
    cfg = load_config()
    assert cfg.app_title == "Empat Karakter Pertanian Aceh"
    assert cfg.ambang_gurem_pangan.rendah_max == 50.0
    assert cfg.ambang_gurem_pangan.sedang_max == 77.2
    assert cfg.batas_atribusi == "Batas wilayah: BIG, edisi Juni 2026 (disederhanakan)"


def test_health_dan_api_config() -> None:
    assert client.get("/health").json() == {"status": "ok"}
    body = client.get("/api/config").json()
    assert body["appTitle"] == "Empat Karakter Pertanian Aceh"
    assert body["ambangGuremPangan"] == {"rendahMax": 50.0, "sedangMax": 77.2}
    assert body["batasAtribusi"] == "Batas wilayah: BIG, edisi Juni 2026 (disederhanakan)"
    assert "basemap" not in body
