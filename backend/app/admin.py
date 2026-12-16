"""Router admin: login JWT dan dependency wajib_admin (Tahap 12)."""

import time
from collections import deque
from threading import Lock
from typing import Optional

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.audit import catat_aksi_admin
from app.core.database import get_db
from app.core.security import buat_token, dekode_token, verifikasi_sandi
from app.models import PenggunaAdmin

MAKS_PERCOBAAN_LOGIN = 5
JENDELA_PERCOBAAN_DETIK = 300

router_login = APIRouter(prefix="/api/admin", tags=["admin"])

_bearer = HTTPBearer(auto_error=False)

_percobaan_gagal: dict[str, deque[float]] = {}
_kunci_percobaan = Lock()


class LoginRequest(BaseModel):
    username: str
    password: Optional[str] = None
    sandi: Optional[str] = None
    kata_sandi: Optional[str] = None

    def sandi_efektif(self) -> str:
        for nilai in (self.password, self.sandi, self.kata_sandi):
            if nilai is not None:
                return nilai
        return ""


def _alamat_ip(request: Request) -> str:
    if request.client is None:
        return "tanpa-alamat"
    return request.client.host or "tanpa-alamat"


def _prune(entries: deque[float], now: float) -> None:
    while entries and now - entries[0] >= JENDELA_PERCOBAAN_DETIK:
        entries.popleft()


def _periksa_pembatas(ip: str) -> None:
    now = time.monotonic()
    with _kunci_percobaan:
        entries = _percobaan_gagal.get(ip)
        if not entries:
            return
        _prune(entries, now)
        if not entries:
            _percobaan_gagal.pop(ip, None)
            return
        if len(entries) >= MAKS_PERCOBAAN_LOGIN:
            sisa = max(1, int(JENDELA_PERCOBAAN_DETIK - (now - entries[0])))
            raise HTTPException(
                status_code=429,
                detail="Terlalu banyak percobaan login. Coba lagi nanti.",
                headers={"Retry-After": str(sisa)},
            )


def _catat_gagal(ip: str) -> None:
    now = time.monotonic()
    with _kunci_percobaan:
        entries = _percobaan_gagal.setdefault(ip, deque())
        _prune(entries, now)
        entries.append(now)


def _hapus_catatan(ip: str) -> None:
    with _kunci_percobaan:
        _percobaan_gagal.pop(ip, None)


def reset_pembatas_login() -> None:
    """Mengosongkan pencatat percobaan login (dipakai pengujian)."""
    with _kunci_percobaan:
        _percobaan_gagal.clear()


@router_login.post("/login")
def login(
    payload: LoginRequest,
    request: Request,
    session: Session = Depends(get_db),
) -> dict:
    ip = _alamat_ip(request)
    _periksa_pembatas(ip)

    username = payload.username.strip()
    admin = (
        session.query(PenggunaAdmin).filter_by(username=username).one_or_none()
    )
    benar = (
        admin is not None
        and bool(admin.aktif)
        and verifikasi_sandi(admin.hash_sandi, payload.sandi_efektif())
    )
    if not benar:
        _catat_gagal(ip)
        raise HTTPException(
            status_code=401,
            detail="Username atau kata sandi salah",
            headers={"WWW-Authenticate": "Bearer"},
        )

    _hapus_catatan(ip)
    token, expires_in = buat_token(admin.username)
    catat_aksi_admin("login", admin.username)
    return {
        "access_token": token,
        "token": token,
        "token_type": "bearer",
        "expires_in": expires_in,
    }


def wajib_admin(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    session: Session = Depends(get_db),
) -> PenggunaAdmin:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Token autentikasi diperlukan",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = dekode_token(credentials.credentials)
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=401,
            detail="Token tidak valid atau sudah kedaluwarsa",
            headers={"WWW-Authenticate": "Bearer"},
        )
    username = payload.get("sub")
    if not isinstance(username, str) or not username:
        raise HTTPException(
            status_code=401,
            detail="Token tidak valid",
            headers={"WWW-Authenticate": "Bearer"},
        )
    admin = (
        session.query(PenggunaAdmin).filter_by(username=username).one_or_none()
    )
    if admin is None or not admin.aktif:
        raise HTTPException(
            status_code=401,
            detail="Akun admin tidak ditemukan atau tidak aktif",
            headers={"WWW-Authenticate": "Bearer"},
        )
    request.state.admin = admin
    return admin


router_admin = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(wajib_admin)],
)


@router_admin.get("")
@router_admin.get("/")
@router_admin.get("/sesi")
def sesi_admin(request: Request) -> dict:
    admin: PenggunaAdmin = request.state.admin
    return {"username": admin.username, "aktif": admin.aktif}


@router_admin.api_route(
    "/{jalur:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    include_in_schema=False,
)
def rute_admin_tidak_dikenal(jalur: str) -> dict:
    raise HTTPException(status_code=404, detail="Rute admin tidak ditemukan")
