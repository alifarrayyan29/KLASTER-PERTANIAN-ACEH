# Empat Karakter Pertanian Aceh

Dashboard web interaktif berbasis Sensus Pertanian 2023 (BPS): 290 kecamatan
di 23 kabupaten/kota Aceh dalam 4 klaster karakter pertanian.

Bahasa antarmuka: Bahasa Indonesia. Format angka id-ID (titik untuk ribuan,
koma untuk desimal). Spesifikasi: `docs/SPEC_DATA.md` dan
`docs/SPEC_TAMPILAN.md`.

## Konfigurasi

Judul aplikasi, ambang kategori gurem (Rendah ≤ 50,0; Sedang > 50,0–77,2;
Tinggi > 77,2), teks atribusi batas wilayah, dan nama penyusun berada di
satu berkas: `config/app_config.json`. Peta tidak memakai tile eksternal;
latarnya adalah batas kecamatan dari API sendiri.

## Menjalankan (Tahap 0: kerangka)

Prasyarat: Python 3.11+, Node.js, PostgreSQL lokal (target tahap berikutnya).

Backend:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000
pytest
```

Frontend:

```powershell
cd frontend
npm install
npm run dev
npm test
npm run build
```

Buka http://localhost:5173 (proxy Vite meneruskan `/api` ke port 8000).
Backend juga dapat dicek langsung di http://localhost:8000/health.

Salin `.env.example` menjadi `.env` dan sesuaikan `DATABASE_URL` bila perlu;
berkas `.env` tidak di-commit.
