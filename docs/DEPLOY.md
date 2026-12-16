# Panduan Deploy, Backup, dan Pemulihan — Empat Karakter Pertanian Aceh

Dokumen ini menjelaskan penyiapan produksi, build frontend, layanan backend,
reverse proxy, backup database dengan `pg_dump`, dan pemulihan dengan
`pg_restore`. Panduan operasional panel admin ada di `docs/PANDUAN_ADMIN.md`.

## 1. Prasyarat

- Python 3.11+ (dikembangkan dengan Python 3.12)
- Node.js 20+ dan npm (untuk build frontend)
- PostgreSQL 17 (server dan klien `pg_dump`/`pg_restore`; aplikasi tidak
  memerlukan PostGIS)
- Reverse proxy (contoh: Nginx) dengan sertifikat TLS

## 2. Variabel lingkungan produksi

Atur di lingkungan layanan atau berkas `.env` yang hanya dapat dibaca akun
layanan (jangan pernah di-commit; `.env` sudah di `.gitignore`):

| Variabel | Contoh/nilai produksi | Keterangan |
|---|---|---|
| `DATABASE_URL` | `postgresql+psycopg://USER:SANDI_URL_ENCODED@HOST:5432/dashboard_pertanian` | Kredensial database aplikasi; karakter khusus pada sandi harus di-URL-encode |
| `JWT_SECRET` | string acak panjang (mis. `secrets.token_urlsafe(48)`) | Wajib; tanpa nilai bawaan |
| `CORS_ORIGINS` | `https://dashboard.example.id` | Origin frontend dipisah koma, tanpa wildcard `*` |
| `VITE_API_BASE_URL` | `https://dashboard.example.id` atau kosong bila satu origin | Dibaca saat **build** frontend |

`TEST_DATABASE_URL` hanya untuk menjalankan pytest dan tidak diperlukan di
produksi.

## 3. Penyiapan database

1. Buat pengguna dan database (pengembangan: `scripts/bootstrap_db.py` dari
   root repo; produksi: buat manual dengan peran khusus aplikasi).
2. Jalankan migrasi dari `backend/`:

   ```bash
   .venv/bin/python -m alembic upgrade head
   ```

   Pastikan `alembic current` menunjukkan revisi terbaru (`0005`).
3. Isi data awal dari `data/raw/` (idempotent):

   ```bash
   .venv/bin/python scripts/seed.py
   ```

   Jumlah acuan setelah seed: wilayah 314, sumber_data 1, jenis_subsektor 5,
   data_usaha_pertanian 1.450, proses_cluster 1 (tahun 2023, status terbit),
   ref_cluster 4, hasil_cluster 290.
4. Buat akun admin pertama:

   ```bash
   .venv/bin/python scripts/buat_admin.py
   ```

## 4. Build frontend

```bash
cd frontend
npm ci
VITE_API_BASE_URL=https://dashboard.example.id npm run build
```

Hasil build berada di `frontend/dist/`. Bila frontend dan API disajikan pada
origin yang sama lewat reverse proxy, `VITE_API_BASE_URL` dapat dikosongkan
atau diarahkan ke origin tersebut. Perubahan nilai variabel memerlukan build
ulang karena Vite menyematkannya saat build.

Salin `frontend/dist/` ke direktori web server (mis. `/var/www/dashboard/`).

## 5. Menjalankan backend

Contoh layanan systemd (`/etc/systemd/system/dashboard-pertanian.service`):

```ini
[Unit]
Description=Dashboard Empat Karakter Pertanian Aceh API
After=network.target postgresql.service

[Service]
User=dashboard
WorkingDirectory=/opt/dashboard/backend
EnvironmentFile=/opt/dashboard/.env
ExecStart=/opt/dashboard/backend/.venv/bin/uvicorn app.main:app \
  --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Untuk Windows, jalankan proses yang sama lewat layanan Windows/NSSM atau
penjadwal proses pilihan Anda, dengan variabel lingkungan dari `.env` root
atau konfigurasi layanan.

Catatan operasional:

- **Satu proses worker** disarankan. Pembatas percobaan login disimpan di
  memori proses, dan eksekusi klaster latar belakang dijalankan oleh proses
  yang menerima permintaan; beberapa worker tetap berfungsi tetapi batas
  login berlaku per worker dan proses latar berjalan di worker tersebut.
- `--proxy-headers --forwarded-allow-ips=127.0.0.1` diperlukan agar alamat
  IP klien dari reverse proxy terbaca benar untuk pembatas login.
- Log aksi admin (`logger app.audit`) ditulis ke stdout; tangkap dengan
  jurnal sistem (mis. `journalctl -u dashboard-pertanian`) atau pengelola log
  Anda.

## 6. Reverse proxy (contoh Nginx)

```nginx
server {
    listen 443 ssl;
    server_name dashboard.example.id;

    ssl_certificate     /etc/ssl/certs/dashboard.crt;
    ssl_certificate_key /etc/ssl/private/dashboard.key;

    root /var/www/dashboard;
    index index.html;

    # Header keamanan untuk berkas statis frontend
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy no-referrer always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" always;

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Fallback SPA: semua rute non-API ke index.html
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Backend sendiri sudah menambahkan `Content-Security-Policy` minimal (yang
mengizinkan aset Swagger UI `/docs`), `X-Content-Type-Options: nosniff`, dan
`Referrer-Policy: no-referrer` pada semua respons API. Bila `/docs` tidak
diperlukan di produksi, nonaktifkan atau lindungi aksesnya.

Dengan frontend dan API satu origin, permintaan `/api` diteruskan ke backend
dan rute SPA lain jatuh ke `index.html`. Jika frontend dilayani origin
berbeda, isi `CORS_ORIGINS` dengan origin frontend dan `VITE_API_BASE_URL`
dengan origin backend.

## 7. Backup database

Skrip backup membuat cadangan format custom (`pg_dump -Fc`) ke folder
`backups/` di root repo (di-ignore git). Kredensial tidak ditulis di skrip:
skrip membaca `DATABASE_URL` dari lingkungan atau `.env` root repo, lalu
memasang sandi sementara lewat `PGPASSWORD` (atau memakai `pgpass` bila URL
tidak memuat sandi).

### Windows (PowerShell)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup_db.ps1
```

Pencarian `pg_dump.exe` berurutan:

1. Variabel lingkungan `PG_BIN` — boleh folder `bin` PostgreSQL atau path
   langsung ke `pg_dump.exe`;
2. `PATH`;
3. `C:\Program Files\PostgreSQL\<versi>\bin\pg_dump.exe` (versi tertinggi).

Bila `pg_dump.exe` tidak ada di `PATH`, atur misalnya:

```powershell
$env:PG_BIN = "C:\Program Files\PostgreSQL\17\bin"
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup_db.ps1
```

Hasil: `backups\dashboard_pertanian_YYYYMMDD-HHMMSS.dump`.

### Linux/macOS (Bash)

```bash
bash scripts/backup_db.sh
```

Urutan pencarian `pg_dump`: `PG_BIN` → `PATH` → lokasi umum distribusi
(`/usr/lib/postgresql/*/bin`, Homebrew, Postgres.app).

### Lokasi alat PostgreSQL di Windows

Pemasang PostgreSQL for Windows biasanya memasang klien di:

- `C:\Program Files\PostgreSQL\17\bin\pg_dump.exe`
- `C:\Program Files\PostgreSQL\17\bin\pg_restore.exe`
- `C:\Program Files\PostgreSQL\17\bin\psql.exe`

Folder `bin` tersebut sering tidak masuk `PATH`. Gunakan `PG_BIN` untuk
skrip backup atau panggil `pg_restore.exe` dengan path lengkap.

### Catatan ExecutionPolicy PowerShell

Bila menjalankan `.ps1` langsung ditolak dengan pesan "running scripts is
disabled on this system", periksa kebijakan dengan
`Get-ExecutionPolicy -List`, lalu gunakan salah satu:

- jalankan sekali tanpa mengubah kebijakan:
  `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup_db.ps1`;
- izinkan skrip lokal untuk pengguna saat ini:
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

Untuk penjadwalan (Task Scheduler Windows), gunakan aksi
`powershell.exe -NoProfile -ExecutionPolicy Bypass -File
"D:\path\repo\scripts\backup_db.ps1"`. Di Linux, jadwalkan lewat cron,
misalnya `0 2 * * * cd /opt/dashboard && bash scripts/backup_db.sh`.

Simpan salinan berkas dump di lokasi terpisah dari server aplikasi dan uji
pemulihan secara berkala.

## 8. Pemulihan dengan `pg_restore`

Contoh di Windows (PowerShell). Ganti nama database tujuan dan path sesuai
kebutuhan; sandi diberikan lewat `PGPASSWORD` atau `.pgpass`, jangan ditulis
di baris perintah:

```powershell
$env:PGPASSWORD = "<kata-sandi-database>"
& "C:\Program Files\PostgreSQL\17\bin\pg_restore.exe" `
  --no-password --exit-on-error `
  --host localhost --port 5432 --username dashboard_pertanian_user `
  --dbname dashboard_pertanian_baru `
  "backups\dashboard_pertanian_20261216-224354.dump"
Remove-Item Env:PGPASSWORD
```

Contoh di Linux/macOS:

```bash
PGPASSWORD='<kata-sandi>' pg_restore --no-password --exit-on-error \
  -h localhost -p 5432 -U dashboard_pertanian_user \
  -d dashboard_pertanian_baru \
  backups/dashboard_pertanian_20261216-224354.dump
```

Langkah aman:

1. Buat database kosong tujuan (atau hentikan akses aplikasi bila memulihkan
   ke database yang sama).
2. Periksa isi arsip tanpa memulihkan:
   `pg_restore --list backups/....dump`.
3. Pulihkan ke database kosong. Bila memulihkan ke database yang sudah
   berisi skema, gunakan opsi `--clean --if-exists` atau kosongkan skema
   `public` terlebih dahulu (`DROP SCHEMA public CASCADE; CREATE SCHEMA
   public;`) — pemulihan ke database kosong paling aman.
4. Verifikasi jumlah baris tabel utama dan revisi Alembic:

   ```sql
   SELECT (SELECT count(*) FROM wilayah) AS wilayah,
          (SELECT count(*) FROM sumber_data) AS sumber_data,
          (SELECT count(*) FROM jenis_subsektor) AS jenis_subsektor,
          (SELECT count(*) FROM data_usaha_pertanian) AS data_usaha,
          (SELECT count(*) FROM proses_cluster) AS proses_cluster,
          (SELECT count(*) FROM ref_cluster) AS ref_cluster,
          (SELECT count(*) FROM hasil_cluster) AS hasil_cluster;
   SELECT version_num FROM alembic_version;
   ```

   Acuan seed 2023: 314 / 1 / 5 / 1.450 / 1 / 4 / 290 dan revisi `0005`.

Gunakan versi `pg_restore` yang sama atau lebih baru daripada versi
`pg_dump` pembuat arsip; arsip dari PostgreSQL 17 dipulihkan dengan
`pg_restore` 17.

### Hasil uji pemulihan Tahap 15b

Pada 16 Desember 2026, `scripts/backup_db.ps1` menghasilkan
`backups/dashboard_pertanian_20261216-224354.dump` (160.621 byte,
format CUSTOM, PostgreSQL 17.3). Berkas itu dipulihkan dengan
`pg_restore.exe` 17.3 ke database uji `dashboard_pertanian_test` (skema
`public` dikosongkan lebih dulu) tanpa galat. Hasil verifikasi: wilayah 314,
sumber_data 1, jenis_subsektor 5, data_usaha_pertanian 1.450,
proses_cluster 1, ref_cluster 4, hasil_cluster 290, riwayat_impor 0,
pengguna_admin 1, alembic_version `0005`. Setelah itu seluruh 122 uji pytest
dijalankan ulang dan lulus untuk memastikan database uji tetap bersih.

## 9. Pemeriksaan pascadeploy

- `GET https://dashboard.example.id/health` mengembalikan
  `{"status":"ok"}`.
- Respons API memuat header `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, dan `Content-Security-Policy`.
- `/layanan/pertanian` memuat dashboard dengan tahun terbit terbaru; muat
  ulang langsung di rute tersebut tidak menghasilkan 404 (fallback SPA).
- `/admin/masuk` dapat login dengan akun hasil `scripts/buat_admin.py`, dan
  aksi login muncul di log backend.
- Muat ulang `/layanan/pertanian` dan halaman admin tidak menghasilkan
  campuran HTTP/HTTPS (campuran aktif akan diblokir CSP/browser).

## 10. Rollback

- Aplikasi: deploy ulang artefak/commit sebelumnya dan jalankan ulang
  layanan. Frontend dapat dikembalikan dengan menyalin build `dist/`
  sebelumnya.
- Database: hentikan layanan penulis, pulihkan cadangan terakhir ke
  database kosong, lalu arahkan `DATABASE_URL` atau tukar nama database
  setelah verifikasi jumlah baris. Jangan menjalankan `alembic downgrade`
  tanpa cadangan terbaru.
