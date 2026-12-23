"""Titik masuk FastAPI: kesehatan, konfigurasi, dan router API dashboard."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.admin import router_admin, router_login
from app.admin_impor import router_impor
from app.admin_klaster import router_klaster
from app.api import router as api_router
from app.core.config import config, load_config
from app.services_klaster import tandai_proses_berjalan_tertinggal

DEFAULT_CORS_ORIGINS = "http://localhost:5173"

# CSP minimal untuk respons backend. Aset Swagger UI bawaan FastAPI (/docs)
# berasal dari jsDelivr dan memakai skrip/gaya inline; bila /docs dinonaktifkan
# di produksi, kebijakan ini dapat diperketat.
CSP_KEAMANAN = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "img-src 'self' data: https://fastapi.tiangolo.com; "
    "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
)


def get_cors_origins() -> list[str]:
    """Origin CORS dari ``CORS_ORIGINS`` (dipisah koma), bawaan pengembangan."""
    raw = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    if not origins:
        origins = [DEFAULT_CORS_ORIGINS]
    if "*" in origins:
        raise RuntimeError(
            "CORS_ORIGINS tidak boleh memakai wildcard '*'; daftar origin secara eksplisit."
        )
    return origins


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Tandai proses klaster yang tertinggal saat server dimatikan."""
    tandai_proses_berjalan_tertinggal()
    yield


app = FastAPI(title=config.app_title, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.middleware("http")
async def cache_batas_statis(request: Request, call_next):
    """GeoJSON batas tidak berubah antar permintaan: beri header cache."""
    response = await call_next(request)
    if request.url.path == "/api/batas" and request.method == "GET":
        response.headers["Cache-Control"] = (
            "public, max-age=3600, stale-while-revalidate=86400"
        )
    return response


@app.middleware("http")
async def tambah_header_keamanan(request: Request, call_next):
    """Tambahkan header keamanan pada seluruh respons backend."""
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = CSP_KEAMANAN
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


def _pesan_validasi(error: dict) -> str:
    loc = error.get("loc", ())
    field = str(loc[-1]) if loc else ""
    messages = {
        "klaster": "Nilai klaster harus 0 sampai 3",
        "page": "Nilai page harus bilangan bulat mulai dari 1",
        "per_halaman": "Nilai per_halaman harus bilangan bulat 1 sampai 100",
        "urut": (
            "Nilai urut tidak dikenal; pilihan: nama, kabupaten, klaster, "
            "total_usaha, persen_gurem_pangan, kategori_gurem"
        ),
        "arah": "Nilai arah harus asc atau desc",
        "kategori_gurem": "Nilai kategori_gurem harus Rendah, Sedang, atau Tinggi",
        "tahun": "Nilai tahun harus bilangan bulat 1900 sampai 2100",
    }
    if field in messages:
        return messages[field]
    return f"Nilai {field} tidak valid" if field else "Permintaan tidak valid"


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    pesan = list(
        dict.fromkeys(_pesan_validasi(error) for error in exc.errors())
    )
    return JSONResponse(
        status_code=422,
        content={"detail": pesan, "pesan": pesan[0] if pesan else "Permintaan tidak valid"},
    )

app.include_router(api_router)
app.include_router(router_login)
app.include_router(router_impor)
app.include_router(router_klaster)
app.include_router(router_admin)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/config")
def get_config() -> dict:
    cfg = load_config()
    return {
        "appTitle": cfg.app_title,
        "namaPenyusun": cfg.nama_penyusun,
        "ambangGuremPangan": {
            "rendahMax": cfg.ambang_gurem_pangan.rendah_max,
            "sedangMax": cfg.ambang_gurem_pangan.sedang_max,
        },
        "batasAtribusi": cfg.batas_atribusi,
    }
