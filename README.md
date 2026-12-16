# Empat Karakter Pertanian Aceh

Dashboard web interaktif berbasis **Sensus Pertanian 2023 (BPS)** yang
menampilkan pengelompokan 290 kecamatan di 23 kabupaten/kota Aceh ke dalam
4 klaster karakter pertanian (K-Means pada skor PCA dari transformasi CLR).

Bahasa antarmuka: Bahasa Indonesia. Format angka id-ID (titik untuk ribuan,
koma untuk desimal).

Dokumentasi pendamping:

- `docs/SPEC_DATA.md` — spesifikasi data dan Angka Acuan.
- `docs/SPEC_TAMPILAN.md` — spesifikasi tampilan dan interaksi.
- `docs/CATATAN_DATA.md` — asal data, proses analisis, dan keterbatasan.
- `docs/DAFTAR_PERIKSA.md` — hasil pemeriksaan terhadap Angka Acuan,
  kesenjangan terhadap spesifikasi, dan hal yang belum terverifikasi.

## Prasyarat

- **Python 3.11+** (pengembangan memakai Python 3.12) untuk backend dan seed.
- **Node.js** (pengembangan memakai Node 20) dan npm untuk frontend.
- **PostgreSQL lokal** yang berjalan dan dapat dihubungi di port 5432.
  Aplikasi hanya memakai JSONB untuk geometri; PostGIS tidak diperlukan.

## Instalasi

Backend (sekali, membuat virtual environment):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
```

Frontend:

```powershell
cd frontend
npm install
```

## Konfigurasi

### Basis data (`.env` di root repo)

Kredensial hanya disimpan di berkas `.env` pada root repo (tidak di-commit).
Cara termudah: jalankan skrip bootstrap dari root repo — skrip meminta
kata sandi superuser lewat prompt tersembunyi (tidak disimpan), membuat
pengguna khusus `dashboard_pertanian_user` dan database
`dashboard_pertanian` + `dashboard_pertanian_test`, lalu menulis `.env`
(termasuk `JWT_SECRET` acak dan `CORS_ORIGINS` bawaan bila belum ada):

```powershell
backend\.venv\Scripts\python.exe scripts\bootstrap_db.py
```

Cara manual: salin `.env.example` menjadi `.env` dan isi kata sandi asli
serta rahasia JWT (jangan memakai nilai contoh):

```dotenv
DATABASE_URL=postgresql+psycopg://dashboard_pertanian_user:<kata-sandi>@localhost:5432/dashboard_pertanian
TEST_DATABASE_URL=postgresql+psycopg://dashboard_pertanian_user:<kata-sandi>@localhost:5432/dashboard_pertanian_test
JWT_SECRET=<string-acak-panjang>
CORS_ORIGINS=http://localhost:5173
```

- `JWT_SECRET` **wajib** diisi dan tidak memiliki nilai bawaan; dipakai untuk
  menandatangani token admin HS256.
- `CORS_ORIGINS` berisi daftar origin frontend dipisah koma **tanpa wildcard**
  `*`; bila tidak diatur, bawaannya hanya `http://localhost:5173`.

### Frontend (`frontend/.env`)

Alamat API dibaca dari variabel lingkungan Vite:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

Salin `frontend/.env.example` menjadi `frontend/.env` bila alamat backend
berbeda. Bawaannya (tanpa `.env`) adalah `http://localhost:8000`.
Perubahan variabel ini memerlukan restart `npm run dev` (atau build ulang
untuk produksi, karena Vite menyematkannya saat build).

### Konfigurasi aplikasi (`config/app_config.json`)

Satu berkas pusat untuk:

- `appTitle` — judul aplikasi.
- `ambangGuremPangan` — kategori gurem: Rendah ≤ 50,0; Sedang > 50,0–77,2;
  Tinggi > 77,2.
- `namaPenyusun` — nama penyusun pada footer (`Cynthia Efendi`).
- `batasAtribusi` — teks atribusi batas wilayah pada kontrol atribusi peta.

Peta **tidak** memakai tile eksternal; latarnya adalah batas kecamatan
dari API sendiri (`/api/batas`), jadi tidak ada URL basemap.

## Menjalankan PostgreSQL lokal

Pastikan server PostgreSQL lokal berjalan dan port 5432 dapat dihubungi,
misalnya melalui layanan PostgreSQL pada sistem operasi atau alat bantu
`pg_ctl`. Pada Windows, `psql` mungkin tidak ada di `PATH` — tidak masalah,
karena pembuatan pengguna/database cukup lewat `scripts/bootstrap_db.py`
(driver Python `psycopg`).

## Migrasi dan seed

Jalankan migrasi dari direktori `backend/` (membaca `DATABASE_URL` dari
`.env` root):

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic downgrade base   # bila perlu rollback
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Isi data dari berkas di `data/raw/` (idempotent — aman dijalankan berulang;
kode wilayah selalu dibaca sebagai teks):

```powershell
# dari root repo
backend\.venv\Scripts\python.exe scripts\seed.py
```

Seed mencetak jumlah baris tiap tabel (wilayah 314, sumber 1, subsektor 5,
data usaha 1.450, proses 1, ref klaster 4, hasil klaster 290). Pada database
baru proses 2023 dibuat berstatus `terbit` dengan `diterbitkan_pada` terisi;
menjalankan seed ulang tidak menimpa status/`diterbitkan_pada` proses yang
sudah ada dan jumlah barisnya tetap sama (idempotent).

Dashboard publik hanya membaca proses berstatus `terbit`. Proses berstatus
lain (`draft`, `berjalan`, `selesai`, `gagal`) diabaikan endpoint publik;
bila belum ada proses terbit, endpoint publik mengembalikan respons kosong
terstruktur (bukan galat 500).

### Reproduksi klaster (Tahap 14A)

`backend/app/klaster.py` menyediakan fungsi murni `bangun_fitur` dan
`hitung_klaster` untuk resep CLR + PCA 3 komponen + K-Means pada data mentah.
Versi pustaka dikunci di `backend/pyproject.toml`: **numpy 2.5.5** dan
**scikit-learn 1.10.0**. Hasil K-Means dapat berbeda pada versi lain; jangan
mengganti versi tanpa menjalankan ulang `backend/tests/test_klaster.py`
(acuan 290/290 kecamatan, sebaran 89/104/76/21, variansi PCA 0,789,
silhouette 0,321).

### Membuat akun admin

Setelah `alembic upgrade head`, buat atau perbarui akun admin lewat prompt
(username dan kata sandi tidak disimpan di repo maupun seed; hash Argon2id
masuk tabel `pengguna_admin`):

```powershell
backend\.venv\Scripts\python.exe scripts\buat_admin.py
```

Endpoint autentikasi admin:

- `POST /api/admin/login` dengan JSON `{"username": "...", "password": "..."}`
  mengembalikan token JWT HS256 berumur pendek (`access_token`, `token_type:
  bearer`, `expires_in`). Percobaan gagal dibatasi per IP (maksimal 5 kali
  dalam 5 menit; berikutnya 429).
- Semua rute `/api/admin/*` lainnya (mis. `GET /api/admin/sesi`) wajib memakai
  header `Authorization: Bearer <token>`; tanpa token/token tidak valid atau
  kedaluwarsa menghasilkan 401.

## Menjalankan aplikasi

Backend (FastAPI di port 8000):

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

Frontend (Vite di port 5173):

```powershell
cd frontend
npm run dev
```

Buka <http://localhost:5173>. Pemeriksaan cepat backend:
<http://localhost:8000/health>; dokumentasi API interaktif:
<http://localhost:8000/docs>. Portal memiliki rute `/` (beranda),
`/layanan` (daftar layanan), dan `/layanan/pertanian` (dashboard). Tautan
lama `/?tab=...` otomatis dialihkan ke `/layanan/pertanian?tab=...` dengan
query string utuh. Filter dan tab tersimpan di query string URL sehingga
tautan dapat dibagikan, misalnya
`http://localhost:5173/layanan/pertanian?kabupaten=Aceh+Selatan&klaster=2`.

## Menjalankan pengujian

Backend (memakai database tes terpisah `dashboard_pertanian_test`):

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
```

Frontend dan build produksi:

```powershell
cd frontend
npm test
npm run build
```

## Struktur proyek

```text
backend/            API FastAPI, model SQLAlchemy, migrasi Alembic, pengujian pytest
  app/              main.py, api.py (endpoint), services.py, models.py, core/
  alembic/          konfigurasi dan versi migrasi
  tests/            pengujian backend
frontend/           aplikasi React + Vite + TypeScript + Tailwind (sejajar backend)
  src/api.ts        klien API tipis (AbortSignal)
  src/router.tsx    peta rute portal (createBrowserRouter di main.tsx)
  src/layouts/      PortalLayout (header, navigasi, footer, Outlet)
  src/pages/        BerandaPage, DaftarLayananPage, DashboardPertanianPage, TidakDitemukanPage
  src/components/   Header, FilterBar, peta, grafik, tabel Halaman 2, dsb.
  src/lib/          format.ts, filters.ts, charts.ts, map.ts, temuan.ts
  src/constants.ts  warna klaster/subsektor dan konstanta radius (satu sumber hex)
config/             app_config.json (konfigurasi pusat)
data/raw/           berkas sumber seed (CSV + GeoJSON; xlsx hanya arsip)
docs/               SPEC_DATA, SPEC_TAMPILAN, CATATAN_DATA, DAFTAR_PERIKSA, erd.png
scripts/            bootstrap_db.py, seed.py, buat_admin.py
```

Folder `frontend/` berada di root repo sejajar `backend/` (bukan di dalam
`backend/`). Berkas di luar `data/raw/` pada folder `data/` adalah salinan
lama di ruang kerja dan tidak dibaca aplikasi; sumber seed hanya `data/raw/`.

## Catatan deploy

- **Build frontend:** `npm run build` menghasilkan `frontend/dist/` untuk
  disajikan server statis/reverse proxy. Tetapkan `VITE_API_BASE_URL`
  (URL publik API) **sebelum** build, atau sajikan frontend dan API satu
  origin lewat reverse proxy.
- **Fallback SPA:** router memakai `createBrowserRouter` dengan rute nyata
  (`/layanan`, `/layanan/pertanian`, dst.), jadi server produksi wajib
  mengarahkan semua rute non-`/api` ke `index.html` agar muat ulang halaman
  di rute mana pun tidak menghasilkan 404. Contoh aturan Nginx (setelah
  lokasi `/api` yang diteruskan ke backend):
  `location / { try_files $uri $uri/ /index.html; }`.
- **Backend:** jalankan dengan `uvicorn app.main:app` (di belakang proxy
  yang meneruskan HTTPS), dengan `DATABASE_URL` dari lingkungan server.
  Jalankan `alembic upgrade head` dan `scripts/seed.py` sekali saat
  penyiapan database.
- **GZip:** backend memakai `GZipMiddleware` (respons besar seperti
  `/api/batas` terkompresi).
- **Cache:** `/api/batas` memiliki `Cache-Control: public, max-age=3600,
  stale-while-revalidate=86400` karena geometri tidak berubah antar
  permintaan; frontend juga memuatnya sekali di memori.
- **CORS:** daftar origin dibaca dari `CORS_ORIGINS` di `.env` (dipisah
  koma, tanpa wildcard; bawaan hanya `http://localhost:5173`). Metode yang
  diizinkan: GET/POST/PUT/PATCH/DELETE; header: Authorization dan
  Content-Type. Untuk produksi, isi origin domain publik secara eksplisit.
- **Autentikasi admin:** isi `JWT_SECRET` acak dan panjang di lingkungan
  server; jangan pernah commit `.env` atau sandi admin. Token admin berumur
  15 menit.
- **Lazy loading:** Leaflet dan Recharts dimuat sebagai chunk terpisah
  (`React.lazy`) sehingga muatan awal lebih kecil.

## Lisensi dan atribusi

Tidak ada berkas lisensi yang menyertai repositori ini; status lisensi
kode dan data harus dikonfirmasi pemilik sebelum penggunaan di luar
lingkungan pengembangan.

- **Data:** BPS, Sensus Pertanian 2023 — dicantumkan pada footer aplikasi
  (“Sumber: BPS, Sensus Pertanian 2023”). Klasifikasi sumber data perlu
  dikonfirmasi pemilik data (lihat `docs/CATATAN_DATA.md`).
- **Batas wilayah:** atribusi “Batas wilayah: BIG, edisi Juni 2026
  (disederhanakan)” tampil pada kontrol atribusi peta.
- **Peta:** tidak memakai tile/basemap eksternal; pustaka Leaflet
  menampilkan atribusi bawaannya pada kontrol peta.
- Font Inter disajikan lokal lewat paket `@fontsource/inter` (tanpa CDN).
