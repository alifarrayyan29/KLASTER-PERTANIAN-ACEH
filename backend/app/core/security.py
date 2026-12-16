"""Utilitas autentikasi admin: JWT HS256 dan hash sandi Argon2id.

``JWT_SECRET`` wajib dibaca dari ``.env``/lingkungan dan tidak memiliki nilai
bawaan. Token berumur pendek; tidak ada sandi/rahasia yang ditulis di kode.
"""

import os
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher

ALGORITMA_JWT = "HS256"
UMUR_TOKEN_DETIK = 15 * 60

_hasher = PasswordHasher()


def get_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET", "").strip()
    if not secret:
        raise RuntimeError(
            "JWT_SECRET belum diatur di .env (wajib, tanpa nilai bawaan)."
        )
    return secret


def hash_sandi(sandi: str) -> str:
    return _hasher.hash(sandi)


def verifikasi_sandi(hash: str, sandi: str) -> bool:
    try:
        return _hasher.verify(hash, sandi)
    except Exception:
        return False


def buat_token(username: str) -> tuple[str, int]:
    sekarang = datetime.now(timezone.utc)
    payload = {
        "sub": username,
        "iat": sekarang,
        "exp": sekarang + timedelta(seconds=UMUR_TOKEN_DETIK),
    }
    token = jwt.encode(payload, get_jwt_secret(), algorithm=ALGORITMA_JWT)
    if isinstance(token, bytes):
        token = token.decode("utf-8")
    return token, UMUR_TOKEN_DETIK


def dekode_token(token: str) -> dict:
    return jwt.decode(
        token,
        get_jwt_secret(),
        algorithms=[ALGORITMA_JWT],
        options={"require": ["exp", "sub"]},
    )
