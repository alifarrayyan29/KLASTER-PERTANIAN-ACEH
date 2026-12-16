"""Log audit aksi admin (Tahap 15b).

Setiap aksi admin yang tercatat memuat ``aksi``, ``pengguna``, dan ``waktu``
(UTC, ISO 8601) beserta rincian yang aman ditulis ke log. Rahasia, token,
dan kata sandi tidak pernah dicatat.
"""

from __future__ import annotations

import json
import logging
import sys
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger("app.audit")
logger.setLevel(logging.INFO)


def _pasang_handler() -> None:
    if any(getattr(handler, "_handler_audit", False) for handler in logger.handlers):
        return
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(
        logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s")
    )
    setattr(handler, "_handler_audit", True)
    logger.addHandler(handler)


_pasang_handler()


def _nilai_aman(nilai: Any) -> str:
    if isinstance(nilai, (list, tuple)):
        teks = ",".join(str(item) for item in nilai)
    else:
        teks = str(nilai)
    teks = teks.replace("\r", " ").replace("\n", " ")
    if teks == "" or any(karakter.isspace() for karakter in teks):
        return json.dumps(teks, ensure_ascii=False)
    return teks


def catat_aksi_admin(aksi: str, pengguna: str, **rincian: Any) -> str:
    """Catat satu aksi admin ke logger ``app.audit`` dan kembalikan pesannya."""
    waktu = datetime.now(timezone.utc).isoformat(timespec="seconds")
    bagian = [
        f"aksi={_nilai_aman(aksi)}",
        f"pengguna={_nilai_aman(pengguna)}",
        f"waktu={waktu}",
    ]
    for kunci in sorted(rincian):
        nilai = rincian[kunci]
        if nilai is None:
            continue
        bagian.append(f"{kunci}={_nilai_aman(nilai)}")
    pesan = " ".join(bagian)
    logger.info(pesan)
    return pesan
