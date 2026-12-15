"""Titik masuk FastAPI: kesehatan, konfigurasi, dan router API dashboard."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api import router as api_router
from app.core.config import config, load_config

app = FastAPI(title=config.app_title)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["GET"],
    allow_headers=["*"],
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
    }
    if field in messages:
        return messages[field]
    return f"Nilai {field} tidak valid" if field else "Permintaan tidak valid"


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    pesan = [_pesan_validasi(error) for error in exc.errors()]
    return JSONResponse(
        status_code=422,
        content={"detail": pesan, "pesan": pesan[0] if pesan else "Permintaan tidak valid"},
    )

app.include_router(api_router)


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
