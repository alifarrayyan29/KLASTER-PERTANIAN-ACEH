"""Validasi murni berkas impor CSV (tanpa HTTP dan tanpa akses database).

Modul ini hanya memakai pandas dan pustaka standar yang sudah ada. Data
rujukan (kode kecamatan dan subsektor) diberikan pemanggil sebagai argumen
agar logika dapat diuji tanpa database maupun HTTP.
"""

from __future__ import annotations

import csv
import io
import re
from typing import Mapping

import pandas as pd

MAKS_UKURAN_BERKAS = 10 * 1024 * 1024
SKEMA_KOLOM_IMPOR = [
    {
        "nama": "kode_wilayah",
        "wajib": True,
        "tipe": "teks",
        "contoh": "1101010",
        "aturan": (
            "Kode kecamatan 7 digit yang ada di WILAYAH; baca sebagai teks "
            "tanpa membuang nol di depan"
        ),
    },
    {
        "nama": "subsektor",
        "wajib": True,
        "tipe": "teks",
        "contoh": "Tanaman Pangan",
        "aturan": "Nama subsektor sesuai tabel JENIS_SUBSEKTOR",
    },
    {
        "nama": "tahun",
        "wajib": True,
        "tipe": "bilangan bulat",
        "contoh": "2024",
        "aturan": "Bilangan bulat tahun data",
    },
    {
        "nama": "jumlah_usaha",
        "wajib": True,
        "tipe": "bilangan bulat",
        "contoh": "100",
        "aturan": "Bilangan bulat >= 0",
    },
    {
        "nama": "jumlah_gurem",
        "wajib": True,
        "tipe": "bilangan bulat",
        "contoh": "40",
        "aturan": "Bilangan bulat >= 0 dan <= jumlah_usaha",
    },
]
KOLOM_WAJIB = [
    kolom["nama"] for kolom in SKEMA_KOLOM_IMPOR if kolom["wajib"]
]
_NAMA_KOLOM_SKEMA = {kolom["nama"] for kolom in SKEMA_KOLOM_IMPOR}

_POLA_BULAT = re.compile(r"^[+-]?\d+$")
_TANDA_BINER = (
    b"PK\x03\x04",  # ZIP/XLSX
    b"\xd0\xcf\x11\xe0",  # OLE/XLS lama
    b"%PDF-",
)


class GalatBerkas(Exception):
    """Penolakan tingkat berkas (format, ukuran, atau encoding)."""

    def __init__(self, kode: str, pesan: str, status_code: int = 400) -> None:
        super().__init__(pesan)
        self.kode = kode
        self.pesan = pesan
        self.status_code = status_code


def nama_berkas_aman(nama: str | None) -> str:
    """Nama dasar berkas tanpa jalur direktori yang dikontrol pengguna."""
    dasar = (nama or "").replace("\\", "/").rsplit("/", 1)[-1].strip()
    return dasar


def baca_berkas_csv(nama_berkas: str | None, isi: bytes) -> tuple[str, str]:
    """Periksa keamanan berkas lalu kembalikan ``(nama_dasar, teks_utf8)``."""
    nama = nama_berkas_aman(nama_berkas)
    if not nama.lower().endswith(".csv"):
        raise GalatBerkas(
            "format_berkas",
            "Berkas harus berekstensi .csv (CSV UTF-8, pemisah koma)",
        )
    if len(isi) > MAKS_UKURAN_BERKAS:
        raise GalatBerkas(
            "berkas_terlalu_besar",
            "Ukuran berkas melebihi batas 10 MB",
            status_code=413,
        )
    if len(isi) == 0:
        raise GalatBerkas("berkas_kosong", "Berkas kosong")
    if any(isi.startswith(tanda) for tanda in _TANDA_BINER) or b"\x00" in isi:
        raise GalatBerkas(
            "format_berkas",
            "Isi berkas bukan teks CSV; berkas biner/XLSX ditolak",
        )
    try:
        teks = isi.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise GalatBerkas(
            "encoding_tidak_valid",
            "Berkas harus berupa teks UTF-8 yang valid",
        ) from exc
    if not teks.strip():
        raise GalatBerkas("berkas_kosong", "Berkas tidak memiliki isi")
    if any(ord(ch) < 32 and ch not in "\t\n\r" for ch in teks):
        raise GalatBerkas(
            "format_berkas",
            "Isi berkas mengandung karakter biner yang tidak diizinkan",
        )
    return nama, teks


def _galat(baris: int, kolom: str | None, kode: str, pesan: str) -> dict:
    return {"baris": baris, "kolom": kolom, "kode": kode, "pesan": pesan}


def _bulat_bebas(nilai: str) -> tuple[int | None, str | None]:
    if nilai == "":
        return None, "nilai_kosong"
    if not _POLA_BULAT.fullmatch(nilai):
        return None, "bukan_bilangan_bulat"
    return int(nilai), None


def _bulat_tak_negatif(nilai: str) -> tuple[int | None, str | None]:
    angka, kode = _bulat_bebas(nilai)
    if kode is not None:
        return None, kode
    if angka is not None and angka < 0:
        return None, "nilai_negatif"
    return angka, None


def _teks(nilai: object) -> str:
    if nilai is None:
        return ""
    return str(nilai).strip()


def _pesan_angka(baris: int, kolom: str, kode: str, nilai: str) -> dict:
    if kode == "nilai_kosong":
        pesan = f"Nilai {kolom} pada baris {baris} wajib diisi"
    elif kode == "nilai_negatif":
        pesan = f"Nilai {kolom} pada baris {baris} tidak boleh negatif"
    else:
        pesan = (
            f"Nilai {kolom} pada baris {baris} harus bilangan bulat "
            f"(diterima: '{nilai}')"
        )
    return _galat(baris, kolom, kode, pesan)


def _periksa_pemisah_bukan_koma(teks: str) -> None:
    """Tolak header yang jelas memakai pemisah ; atau tab, bukan koma."""
    header = ""
    for baris in teks.lstrip("\ufeff").splitlines():
        if baris.strip():
            header = baris
            break
    if not header:
        return
    try:
        kolom_koma = [sel.strip() for sel in next(csv.reader([header]))]
    except csv.Error:
        kolom_koma = [sel.strip() for sel in header.split(",")]
    if all(nama in kolom_koma for nama in KOLOM_WAJIB):
        return
    for pemisah, label in ((";", "titik koma"), ("\t", "tab")):
        if pemisah not in header:
            continue
        try:
            sel = [bagian.strip() for bagian in next(csv.reader([header], delimiter=pemisah))]
        except csv.Error:
            sel = [bagian.strip() for bagian in header.split(pemisah)]
        if len(sel) > 1 and any(nama in sel for nama in KOLOM_WAJIB):
            raise GalatBerkas(
                "pemisah_bukan_koma",
                f"Pemisah kolom terdeteksi {label}; simpan CSV dengan pemisah koma",
            )


def validasi_csv(
    teks: str,
    kode_kecamatan: set[str] | Mapping[str, object],
    nama_subsektor: Mapping[str, int],
) -> dict:
    """Validasi isi CSV dan kembalikan laporan lengkap.

    ``kode_kecamatan`` adalah himpunan kode wilayah tingkat kecamatan yang
    sah; ``nama_subsektor`` memetakan nama subsektor ke ``id_subsektor``.
    Hasil memuat kunci ``jumlah_baris``, ``tahun_terdeteksi``,
    ``kode_tidak_dikenal``, ``galat``, ``valid``, ``baris`` (baris
    ternormalisasi yang seluruh kolomnya sah, untuk dipakai saat komit),
    ``kolom``, ``contoh_baris``, ``kolom_hilang``, dan ``kolom_tambahan``.
    """
    galat: list[dict] = []
    tahun_terdeteksi: set[int] = set()
    kode_tidak_dikenal: set[str] = set()
    baris_valid: list[dict] = []

    _periksa_pemisah_bukan_koma(teks)

    try:
        data = pd.read_csv(
            io.StringIO(teks),
            sep=",",
            dtype=str,
            keep_default_na=False,
            na_filter=False,
        )
    except pd.errors.EmptyDataError as exc:
        raise GalatBerkas("berkas_kosong", "Berkas tidak memiliki isi") from exc
    except (pd.errors.ParserError, ValueError) as exc:
        raise GalatBerkas(
            "format_berkas", f"CSV tidak dapat dibaca: {exc}"
        ) from exc

    data.columns = [str(kolom).strip() for kolom in data.columns]
    kolom = [str(nama) for nama in data.columns]
    kolom_hilang = [nama for nama in KOLOM_WAJIB if nama not in kolom]
    kolom_tambahan = [nama for nama in kolom if nama not in _NAMA_KOLOM_SKEMA]
    contoh_baris = [
        [str(nilai)[:100] for nilai in baris]
        for baris in data.head(10).itertuples(index=False, name=None)
    ]
    if kolom_hilang:
        for kolom_wajib in kolom_hilang:
            galat.append(
                _galat(
                    1,
                    kolom_wajib,
                    "kolom_wajib_hilang",
                    f"Kolom wajib '{kolom_wajib}' tidak ditemukan pada header",
                )
            )
        return {
            "jumlah_baris": int(len(data)),
            "tahun_terdeteksi": [],
            "kode_tidak_dikenal": [],
            "galat": galat,
            "valid": False,
            "baris": [],
            "kolom": kolom,
            "contoh_baris": contoh_baris,
            "kolom_hilang": kolom_hilang,
            "kolom_tambahan": kolom_tambahan,
        }

    if len(data) == 0:
        galat.append(
            _galat(
                1,
                None,
                "tidak_ada_data",
                "Berkas tidak memiliki baris data setelah header",
            )
        )

    kunci_dilihat: dict[tuple, int] = {}
    for indeks, baris in data.iterrows():
        nomor = int(indeks) + 2
        galat_baris: list[dict] = []

        kode = _teks(baris["kode_wilayah"])
        subsektor = _teks(baris["subsektor"])
        teks_tahun = _teks(baris["tahun"])
        teks_usaha = _teks(baris["jumlah_usaha"])
        teks_gurem = _teks(baris["jumlah_gurem"])

        kode_ok = False
        if kode == "":
            galat_baris.append(
                _galat(
                    nomor,
                    "kode_wilayah",
                    "nilai_kosong",
                    f"Nilai kode_wilayah pada baris {nomor} wajib diisi",
                )
            )
        elif kode not in kode_kecamatan:
            kode_tidak_dikenal.add(kode)
            galat_baris.append(
                _galat(
                    nomor,
                    "kode_wilayah",
                    "kode_tidak_dikenal",
                    f"Kode wilayah '{kode}' tidak ada di WILAYAH tingkat kecamatan",
                )
            )
        else:
            kode_ok = True

        id_subsektor: int | None = None
        if subsektor == "":
            galat_baris.append(
                _galat(
                    nomor,
                    "subsektor",
                    "nilai_kosong",
                    f"Nilai subsektor pada baris {nomor} wajib diisi",
                )
            )
        else:
            id_subsektor = nama_subsektor.get(subsektor)
            if id_subsektor is None:
                galat_baris.append(
                    _galat(
                        nomor,
                        "subsektor",
                        "subsektor_tidak_dikenal",
                        f"Subsektor '{subsektor}' tidak ada di JENIS_SUBSEKTOR",
                    )
                )

        tahun, kode_galat = _bulat_bebas(teks_tahun)
        if kode_galat is not None:
            galat_baris.append(
                _pesan_angka(nomor, "tahun", kode_galat, teks_tahun)
            )
        else:
            tahun_terdeteksi.add(tahun)

        usaha, kode_galat = _bulat_tak_negatif(teks_usaha)
        if kode_galat is not None:
            galat_baris.append(
                _pesan_angka(nomor, "jumlah_usaha", kode_galat, teks_usaha)
            )

        gurem, kode_galat = _bulat_tak_negatif(teks_gurem)
        if kode_galat is not None:
            galat_baris.append(
                _pesan_angka(nomor, "jumlah_gurem", kode_galat, teks_gurem)
            )
        elif usaha is not None and gurem is not None and gurem > usaha:
            galat_baris.append(
                _galat(
                    nomor,
                    "jumlah_gurem",
                    "gurem_melebihi_usaha",
                    (
                        f"jumlah_gurem ({gurem}) pada baris {nomor} melebihi "
                        f"jumlah_usaha ({usaha})"
                    ),
                )
            )

        if kode != "" and subsektor != "" and tahun is not None:
            kunci = (
                kode,
                id_subsektor if id_subsektor is not None else f"nama:{subsektor}",
                tahun,
            )
            if kunci in kunci_dilihat:
                galat_baris.append(
                    _galat(
                        nomor,
                        "kode_wilayah,subsektor,tahun",
                        "duplikat",
                        (
                            f"Duplikat ({kode}, {subsektor}, {tahun}) pada "
                            f"baris {nomor}; kemunculan pertama baris "
                            f"{kunci_dilihat[kunci]}"
                        ),
                    )
                )
            else:
                kunci_dilihat[kunci] = nomor

        galat.extend(galat_baris)
        if (
            not galat_baris
            and kode_ok
            and id_subsektor is not None
            and tahun is not None
            and usaha is not None
            and gurem is not None
        ):
            baris_valid.append(
                {
                    "kode_wilayah": kode,
                    "id_subsektor": id_subsektor,
                    "tahun": tahun,
                    "jumlah_usaha": usaha,
                    "jumlah_gurem": gurem,
                }
            )

    return {
        "jumlah_baris": int(len(data)),
        "tahun_terdeteksi": sorted(tahun_terdeteksi),
        "kode_tidak_dikenal": sorted(kode_tidak_dikenal),
        "galat": galat,
        "valid": len(galat) == 0,
        "baris": baris_valid,
        "kolom": kolom,
        "contoh_baris": contoh_baris,
        "kolom_hilang": kolom_hilang,
        "kolom_tambahan": kolom_tambahan,
    }
