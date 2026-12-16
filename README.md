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
  kesenjangan terhadap spesifikasi, temuan audit, alur uji manual, dan hal
  yang belum terverifikasi.
- `docs/PANDUAN_ADMIN.md` — panduan operasional panel admin (login, impor,
  klaster, terbitkan, hapus, log audit).
- `docs/DEPLOY.md` — panduan deploy produksi, backup, dan pemulihan
  database (`pg_restore`).

## Arsitektur

- **Backend (`backend/`)** — Python 3.11+, FastAPI, SQLAlchemy 2, Alembic,
  pandas. Semua angka publik dihitung dari database (PostgreSQL; geometri
  batas disimpan sebagai JSONB berisi GeoJSON, tanpa PostGIS). Modul utama:
  `app/main.py` (aplikasi, CORS, GZip, header keamanan), `app/api.py`
  (endpoint dashboard publik), `app/services.py` (kueri/filter dashboard),
  `app/admin.py` (login JWT HS256, Argon2id, rate limit), `app/admin_impor.py`
  + `app/impor.py` (validasi & komit impor CSV), `app/admin_klaster.py` +
  `app/services_klaster.py` + `app/klaster.py` (siklus proses klaster,
  resep CLR + PCA 3 komponen + K-Means), dan `app/core/audit.py` (log aksi
  admin).
- **Frontend (`frontend/`)** — React 18 + Vite 5 + TypeScript + Tailwind CSS;
  Leaflet untuk peta, Recharts untuk grafik, react-router-dom 6 untuk rute.
  Portal publik (`/`, `/layanan`, `/layanan/pertanian`) dan panel admin
  (`/admin/*`) berada dalam satu aplikasi SPA.
- **Konfigurasi pusat (`config/app_config.json`)** — judul, nama penyusun,
  ambang kategori gurem, dan teks atribusi batas wilayah.
- **Data (`data/raw/`)** — berkas sumber seed; tidak pernah diubah aplikasi.
- **Skrip (`scripts/`)** — bootstrap database, seed, pembuatan admin, dan
  backup database (PowerShell & Bash).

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

### Variabel lingkungan

| Variabel | Dibaca oleh | Wajib? | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | backend, seed, Alembic, skrip backup | Ya | URL PostgreSQL aplikasi (contoh driver: `postgresql+psycopg://...`) |
| `TEST_DATABASE_URL` | pytest | Hanya untuk pengujian | Database terpisah `dashboard_pertanian_test` |
| `JWT_SECRET` | backend | Ya untuk admin | Kunci penandatangan token admin HS256; tanpa nilai bawaan |
| `CORS_ORIGINS` | backend | Tidak | Daftar origin frontend dipisah koma, tanpa `*`; bawaan `http://localhost:5173` |
| `VITE_API_BASE_URL` | build frontend (Vite) | Tidak | Alamat API backend; bawaan `http://localhost:8000` |
| `PG_BIN` | `scripts/backup_db.ps1` / `.sh` | Tidak | Folder `bin` PostgreSQL (atau path langsung ke `pg_dump`) bila tidak ada di `PATH` |

Rahasia tidak pernah di-commit; `.env` dan `frontend/.env` sudah ada di
`.gitignore`. `.env.example` hanya berisi templat tanpa nilai rahasia.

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

### Reproduksi klaster

`backend/app/klaster.py` menyediakan fungsi murni `bangun_fitur` dan
`hitung_klaster` untuk resep CLR + PCA 3 komponen + K-Means pada data mentah.
Admin dapat menjalankan ulang proses ini dari antarmuka `/admin/klaster`
(memakai data `DATA_USAHA_PERTANIAN` tahun terpilih di database), lalu
memeriksa, menyunting nama/deskripsi klaster, dan menerbitkannya.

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
<http://localhost:8000/docs>.

### Peta rute frontend

| Rute | Halaman |
|---|---|
| `/` | Beranda portal |
| `/layanan` | Daftar layanan |
| `/layanan/pertanian` | Dashboard Empat Karakter Pertanian Aceh |
| `*` | Halaman 404 |
| `/admin/masuk` | Halaman masuk admin |
| `/admin` | Ringkasan admin |
| `/admin/impor` | Impor data CSV dan riwayat |
| `/admin/klaster` | Daftar & eksekusi proses klaster |
| `/admin/klaster/:idProses` | Rincian proses, sunting nama/deskripsi, terbitkan, hapus |

Tautan lama `/?tab=...` otomatis dialihkan ke `/layanan/pertanian?tab=...`
dengan query string utuh. Filter dan tab tersimpan di query string URL
sehingga tautan dapat dibagikan, misalnya
`http://localhost:5173/layanan/pertanian?kabupaten=Aceh+Selatan&klaster=2`.
Tautan "Admin" hanya muncul di footer.

### Endpoint API utama

- Publik: `GET /health`, `GET /api/config`, `GET /api/tahun`,
  `GET /api/filter-opsi`, `GET /api/ringkasan`, `GET /api/kecamatan`,
  `GET /api/kecamatan/tabel`, `GET /api/batas`, `GET /api/profil-klaster`,
  `GET /api/komposisi-kabupaten`, `GET /api/subsektor-dominan`,
  `GET /api/temuan`, `GET /api/metode`.
- Admin (Bearer JWT): `POST /api/admin/login`, `GET /api/admin/sesi`,
  `POST /api/admin/impor/pratinjau`, `POST /api/admin/impor/komit`,
  `GET /api/admin/impor/riwayat`, `GET /api/admin/sumber-data`,
  `GET /api/admin/cluster`, `POST /api/admin/cluster/jalankan`,
  `GET /api/admin/cluster/{id_proses}`,
  `PATCH /api/admin/cluster/{id_proses}/ref`,
  `POST /api/admin/cluster/{id_proses}/terbitkan`,
  `DELETE /api/admin/cluster/{id_proses}`.

### Hardening backend

- Semua respons backend membawa header `Content-Security-Policy` minimal
  (mengizinkan aset Swagger UI `/docs`), `X-Content-Type-Options: nosniff`,
  dan `Referrer-Policy: no-referrer`.
- Login gagal dibatasi 5 percobaan per IP per 5 menit; token admin HS256
  berlaku 15 menit dan hanya disimpan di memori + `sessionStorage` browser.
- Aksi admin `login`, `impor`, `jalankan`, `terbitkan`, dan `hapus` dicatat
  ke log aplikasi (`logger app.audit`) dengan `aksi`, `pengguna`, `waktu`
  UTC, dan rincian aman tanpa token/kata sandi.

## Backup database

Buat cadangan format custom (`pg_dump -Fc`) ke folder `backups/` (tidak
di-commit karena ada di `.gitignore`). Kredensial dibaca dari `DATABASE_URL`
(lingkungan atau `.env`), atau `PGPASSWORD`/pgpass; skrip tidak menyimpan
kredensial di dalam berkasnya.

```powershell
# Windows (PowerShell) — pencarian pg_dump: PG_BIN -> PATH -> C:\Program Files\PostgreSQL\<versi>\bin
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup_db.ps1

# Linux/macOS
bash scripts/backup_db.sh
```

Pemulihan dan langkah deploy lengkap ada di `docs/DEPLOY.md`; panduan
penggunaan panel admin ada di `docs/PANDUAN_ADMIN.md`.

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
  app/              main.py, api.py, services.py, admin.py, admin_impor.py,
                    admin_klaster.py, impor.py, klaster.py, services_klaster.py,
                    models.py, core/ (database, security, audit), dsb.
  alembic/          konfigurasi dan versi migrasi
  tests/            pengujian backend (pytest)
frontend/           aplikasi React + Vite + TypeScript + Tailwind (sejajar backend)
  src/api.ts        klien API publik tipis (AbortSignal)
  src/router.tsx    peta rute portal + admin (createBrowserRouter di main.tsx)
  src/admin/        API admin, sesi, RuteAdmin, AdminLayout, dialog, format
  src/layouts/      PortalLayout (header, navigasi, footer, Outlet)
  src/pages/        BerandaPage, DaftarLayananPage, DashboardPertanianPage, TidakDitemukanPage
    admin/          AdminMasukPage, AdminRingkasanPage, AdminImporPage,
                    AdminKlasterPage, AdminKlasterDetailPage
  src/components/   Header, FilterBar, peta, grafik, tabel Halaman 2, dsb.
  src/lib/          apiBase.ts, format.ts, filters.ts, charts.ts, map.ts, temuan.ts
  src/constants.ts  warna klaster/subsektor dan konstanta radius (satu sumber hex)
config/             app_config.json (konfigurasi pusat)
data/raw/           berkas sumber seed (CSV + GeoJSON; xlsx hanya arsip)
docs/               SPEC_*, CATATAN_DATA, DAFTAR_PERIKSA, PANDUAN_ADMIN, DEPLOY, erd.png
scripts/            bootstrap_db.py, seed.py, buat_admin.py,
                    backup_db.ps1, backup_db.sh
backups/            hasil cadangan database (lokal, di-ignore git)
```

Folder `frontend/` berada di root repo sejajar `backend/` (bukan di dalam
`backend/`). Berkas di luar `data/raw/` pada folder `data/` adalah salinan
lama di ruang kerja dan tidak dibaca aplikasi; sumber seed hanya `data/raw/`.

## Catatan deploy

Ringkasan; prosedur lengkap (termasuk `pg_restore`, lokasi `pg_dump.exe` /
`pg_restore.exe` di Windows, dan catatan `ExecutionPolicy` PowerShell) ada di
`docs/DEPLOY.md`.

- **Build frontend:** `npm run build` (`tsc -b && vite build`) menghasilkan
  `frontend/dist/` untuk disajikan server statis/reverse proxy. Tetapkan
  `VITE_API_BASE_URL` (URL publik API) **sebelum** build, atau sajikan
  frontend dan API satu origin lewat reverse proxy.
- **Fallback SPA:** router memakai `createBrowserRouter` dengan rute nyata
  (`/layanan`, `/layanan/pertanian`, `/admin/...`, dst.), jadi server
  produksi wajib mengarahkan semua rute non-`/api` ke `index.html` agar muat
  ulang halaman di rute mana pun tidak menghasilkan 404. Contoh aturan Nginx
  (setelah lokasi `/api` yang diteruskan ke backend):
  `location / { try_files $uri $uri/ /index.html; }`.
- **Backend:** jalankan dengan `uvicorn app.main:app` (di belakang proxy
  yang meneruskan HTTPS), dengan `DATABASE_URL` dan `JWT_SECRET` dari
  lingkungan server. Jalankan `alembic upgrade head` dan `scripts/seed.py`
  sekali saat penyiapan database. Pertimbangkan menonaktifkan `/docs` di
  produksi; CSP bawaan mengizinkan aset Swagger UI agar `/docs` tetap
  berfungsi.
- **GZip & header keamanan:** backend memakai `GZipMiddleware` dan
  menambahkan `Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
  serta `Referrer-Policy: no-referrer` pada semua respons. Header untuk
  berkas statis frontend (termasuk CSP yang sesuai aplikasi React) diatur di
  reverse proxy — lihat `docs/DEPLOY.md`.
- **Cache:** `/api/batas` memiliki `Cache-Control: public, max-age=3600,
  stale-while-revalidate=86400` karena geometri tidak berubah antar
  permintaan; frontend juga memuatnya sekali di memori.
- **CORS:** daftar origin dibaca dari `CORS_ORIGINS` di `.env` (dipisah
  koma, tanpa wildcard; bawaan hanya `http://localhost:5173`). Metode yang
  diizinkan: GET/POST/PUT/PATCH/DELETE; header: Authorization dan
  Content-Type. Untuk produksi, isi origin domain publik secara eksplisit.
- **Autentikasi admin:** isi `JWT_SECRET` acak dan panjang di lingkungan
  server; jangan pernah commit `.env` atau sandi admin. Token admin berumur
  15 menit. Akun admin dibuat lewat `scripts/buat_admin.py`.
- **Backup:** jadwalkan `scripts/backup_db.ps1` (Windows) atau
  `scripts/backup_db.sh` (Linux/macOS); simpan salinan di luar server dan
  uji pemulihan secara berkala.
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
