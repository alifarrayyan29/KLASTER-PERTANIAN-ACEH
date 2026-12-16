# Daftar Periksa — Empat Karakter Pertanian Aceh

Pemeriksaan akhir Tahap 15b pada kondisi kode terakhir (v1.0.0). Hasil
pengujian saat pemeriksaan: **backend pytest 122 lulus** (termasuk 2 uji
hardening baru), **frontend Vitest 93 lulus**, **`npm run build` berhasil**.
Nilai terukur diambil dari API/database hasil seed yang sama dengan yang
diuji. Bagian A–C dipertahankan dari pemeriksaan Tahap 10 dan diperbarui
bila keadaan kode sudah berubah; bagian D–E ditambahkan pada Tahap 15b.

## A. Angka Acuan (SPEC_DATA)

| # | Angka Acuan | Nilai terukur | Status | Pengujian yang membuktikan |
|---|---|---|---|---|
| 1 | 290 kecamatan | 290 | Lulus | `test_seed.py::test_jumlah_baris_induk_dan_batas_wilayah`; `test_api.py::test_angka_acuan_ringkasan` |
| 2 | 23 kabupaten/kota | 23 | Lulus | sama seperti #1 |
| 3 | 1.450 baris DATA_USAHA_PERTANIAN | 1.450 | Lulus | `test_seed.py::test_jumlah_baris_induk_dan_batas_wilayah` |
| 4 | 290 baris HASIL_CLUSTER | 290 | Lulus | sama seperti #3; `test_data_raw.py::test_berkas_raw_290_baris` |
| 5 | Total usaha tanaman pangan 465.522 | 465.522 | Lulus | `test_seed.py::test_angka_acuan_total_dan_rata_rata_gurem`; `test_api.py::test_angka_acuan_ringkasan` |
| 6 | Rata-rata gurem pangan 59,25% | 59,25% (59,2457… sebelum pembulatan dua desimal) | Lulus | sama seperti #5 |
| 7 | Klaster 0 = 89 kecamatan | 89 | Lulus | `test_seed.py::test_angka_acuan_klaster`; `test_api.py::test_kecamatan_dan_batas_angka_acuan` |
| 8 | Klaster 1 = 104 kecamatan | 104 | Lulus | sama seperti #7 |
| 9 | Klaster 2 = 76 kecamatan | 76 | Lulus | sama seperti #7 |
| 10 | Klaster 3 = 21 kecamatan | 21 | Lulus | sama seperti #7 |
| 11 | Rata-rata gurem klaster 0 = 63,8% | 63,82% | Lulus (tol. 0,1) | `test_seed.py::test_angka_acuan_klaster`; `test_api.py::test_profil_rata_rata_gurem_per_klaster` |
| 12 | Rata-rata gurem klaster 1 = 75,3% | 75,32% | Lulus (tol. 0,1) | sama seperti #11 |
| 13 | Rata-rata gurem klaster 2 = 42,4% | 42,38% | Lulus (tol. 0,1) | sama seperti #11 |
| 14 | Rata-rata gurem klaster 3 = 21,3% | 21,32% | Lulus (tol. 0,1) | sama seperti #11 |
| 15 | Komposisi klaster 0 = 50,5/10,4/24,7/14,0/0,3 | 50,52/10,42/24,72/14,01/0,32 | Lulus (tol. 0,1) | `test_seed.py::test_angka_acuan_klaster`; `test_api.py::test_profil_klaster_angka_acuan` |
| 16 | Komposisi klaster 1 = 45,9/11,6/17,8/18,0/6,8 | 45,89/11,56/17,81/17,98/6,75 | Lulus (tol. 0,1) | sama seperti #15 |
| 17 | Komposisi klaster 2 = 18,2/14,0/47,0/14,9/5,8 | 18,25/14,03/47,02/14,90/5,80 | Lulus (tol. 0,1) | sama seperti #15 |
| 18 | Komposisi klaster 3 = 2,0/39,9/54,4/3,2/0,4 | 2,05/39,95/54,44/3,18/0,38 | Lulus (tol. 0,1) | sama seperti #15 |
| 19 | Dominan Tanaman Pangan 165 (56,9%) | 165 (56,90%) | Lulus | `test_seed.py::test_angka_acuan_subsektor_dominan`; `test_api.py::test_subsektor_dominan_angka_acuan` |
| 20 | Dominan Perkebunan 99 (34,1%) | 99 (34,14%) | Lulus | sama seperti #19 |
| 21 | Total dominan semua subsektor 290 | 290 | Lulus | sama seperti #19 |
| 22 | Aceh Utara 27 kecamatan | 27 | Lulus | `test_seed.py::test_angka_acuan_tujuh_kabupaten`; `test_api.py::test_komposisi_kabupaten_angka_acuan` |
| 23 | Aceh Timur 24 | 24 | Lulus | sama seperti #22 |
| 24 | Aceh Besar 23 | 23 | Lulus | sama seperti #22 |
| 25 | Pidie 23 | 23 | Lulus | sama seperti #22 |
| 26 | Aceh Selatan 18 | 18 | Lulus | sama seperti #22 |
| 27 | Bireuen 17 | 17 | Lulus | sama seperti #22 |
| 28 | Aceh Tenggara 16 | 16 | Lulus | sama seperti #22 |
| 29 | Matriks Aceh Utara 17/9/0/1 | 17/9/0/1 | Lulus | `test_seed.py::test_angka_acuan_tujuh_kabupaten`; `test_api.py::test_komposisi_kabupaten_angka_acuan` |
| 30 | Matriks Aceh Timur 10/11/3/0 | 10/11/3/0 | Lulus | sama seperti #29 |
| 31 | Matriks Aceh Besar 12/9/2/0 | 12/9/2/0 | Lulus | sama seperti #29 |
| 32 | Matriks Pidie 16/7/0/0 | 16/7/0/0 | Lulus | sama seperti #29 |
| 33 | Matriks Aceh Selatan 5/4/9/0 | 5/4/9/0 | Lulus | sama seperti #29 |
| 34 | Matriks Bireuen 5/12/0/0 | 5/12/0/0 | Lulus | sama seperti #29 |
| 35 | Matriks Aceh Tenggara 8/4/4/0 | 8/4/4/0 | Lulus | sama seperti #29 |
| 36 | Variansi PCA 0,789 | 0,789 | Lulus | `test_seed.py::test_angka_acuan_proses`; `test_api.py::test_metode` |
| 37 | Silhouette 0,321 | 0,321 | Lulus | sama seperti #36 |

Tambahan dari spesifikasi pengisian (bukan Angka Acuan, tetapi teruji):
batas wilayah terisi untuk 290 kecamatan dan `kode_induk='11'` untuk
23 kabupaten/kota (`test_seed.py::test_jumlah_baris_induk_dan_batas_wilayah`);
himpunan kode kecamatan identik antar tiga berkas raw
(`test_data_raw.py::test_himpunan_kode_kecamatan_identik_antarberkas`);
seed idempotent dua kali (`test_seed.py::test_seed_idempotent` dan
pengujian konsistensi lintas endpoint Tahap 7).

## B. Kesenjangan dan penyimpangan terhadap spesifikasi

### (i) Bar “Apa yang diusahakan tiap klaster” tidak disaring menurut klaster terpilih
Keputusan Tahap 9 (opsi 1): keempat klaster selalu ditampilkan; grafik
hanya mengikuti filter lain (q/kabupaten/kategori gurem/kode), baris
klaster terpilih hanya disorot. Alasan: pembandingan antar-karakter
tetap terbaca saat satu klaster dipilih, dan panggilan profil-klaster
frontend memang tanpa filter klaster sejak Tahap 6. Kalimat penjelas
sudah ada di `docs/SPEC_TAMPILAN.md` bagian Baris Utama.

### (ii) Kolom Kode tambahan di tabel Halaman 2
Kolom `Kode` ditambahkan di luar daftar kolom awal SPEC_TAMPILAN agar
dua kecamatan bernama sama (mis. Sawang di Aceh Selatan dan Aceh Utara)
tetap terbedakan lewat kabupaten dan kodenya. Sudah didokumentasikan di
`SPEC_TAMPILAN.md` Halaman 2(a) pada Tahap 9.

### (iii) Sinkronisasi URL memakai `replaceState`
Filter dan tab ditulis ke query string dengan `history.replaceState`
(bukan `pushState` per ketikan/perubahan filter), sesuai Tahap 7.
Akibatnya tombol Back browser **tidak** melangkah mundur per perubahan
filter; ia kembali ke halaman sebelum dashboard dibuka. Spesifikasi
hanya mensyaratkan filter tersimpan di URL agar tautan dapat dibagikan —
perilaku Back mundur-per-filter tidak dijanjikan.

### (iv) Lokasi folder frontend
Diperiksa: folder frontend berada di **root repo** (`frontend/`, sejajar
`backend/`), bukan `backend/frontend/`. Ini sesuai struktur AGENTS.md
(`/backend`, `/frontend`), jadi **bukan penyimpangan** — premis
“kenyataan: backend/frontend” tidak terjadi pada repo ini.

### (v) Endpoint/field di luar daftar Tahap 3
Tidak ada path endpoint data baru di luar daftar Tahap 3 (`filter-opsi`,
`ringkasan`, `kecamatan`, `batas`, `profil-klaster`,
`komposisi-kabupaten`, `subsektor-dominan`, `temuan`, `metode`,
`kecamatan/tabel`). Yang ditambahkan di luar daftar awal:

- Parameter filter **`kode`** (Tahap 5a) pada semua endpoint data —
  diperlukan agar klik titik/saran memilih kecamatan secara persis.
- Field **`rata_rata_persen_gurem_pangan`** pada respons
  `/api/profil-klaster` (Tahap 8) — diperlukan Halaman 2(c) dari endpoint
  yang sama.
- `GET /health` dan `GET /api/config` sudah ada sejak skeleton Tahap 0
  (bukan endpoint data Tahap 3).
- Header `Cache-Control` pada `/api/batas` (Tahap 9) — header, bukan
  field/endpoint.

### (vi) Aset gambar
Tidak ada aset dari dashboard referensi yang disalin. Bukti pemeriksaan:
`git ls-files` hanya menemukan `erd.png` (gambar ERD dari
spesifikasi/sumber kerja, bukan aset runtime aplikasi); `frontend/src`
tidak memuat elemen `<img>`/berkas gambar — seluruh ilustrasi adalah
SVG buatan sendiri di komponen (tunas header, sawah, ikon metode dan
klaster), logo berupa tiga kotak placeholder berlabel “Logo”, dan font
Inter dimuat lokal dari paket `@fontsource/inter`.

### (vii) Hal lain yang ditemukan
- **Nama penyusun masih placeholder.** `namaPenyusun` di
  `config/app_config.json` masih `"[NAMA PENYUSUN]"` karena nama belum
  diberikan pemilik; footer menampilkannya apa adanya. Harus diisi
  sebelum publikasi (bukan kegagalan pengujian — tidak ada nilai yang
  dapat diuji tanpa nama dari pemilik).
- **Teks AGENTS.md menyebut “URL basemap”** (aturan 10), yang sudah tidak
  berlaku setelah Tahap 5b menghapus tile eksternal; spesifikasi
  tampilan dan konfigurasi terkini memakai atribusi batas wilayah BIG.
  AGENTS.md tidak diubah pada tahap-tahap ini.
- **Bar klaster digambar dengan `stackOffset="expand"`** (Tahap 6b):
  lebar visual diskalakan Recharts ke 100%, sedangkan label tetap
  menampilkan persen API apa adanya (jumlah label dapat 99,99–100,01
  karena pembulatan API dua desimal).
- **CORS bawaan masih pengembangan.** Origin bawaan backend adalah
  `http://localhost:5173`; sejak Tahap 15b daftar origin dibaca dari
  variabel lingkungan `CORS_ORIGINS` (tanpa wildcard) sehingga domain
  produksi harus diisi sebelum deploy (lihat `docs/DEPLOY.md`).
- **Salinan data lama di luar `data/raw/`.** Folder `data/` memuat
  salinan berkas yang sudah ada sebelum inisialisasi git; aplikasi hanya
  membaca `data/raw/`. Salinan itu tidak dipakai dan berpotensi
  membingungkan — disarankan pemilik membersihkannya secara manual
  (tidak dilakukan pada tahap dokumentasi ini).
- **Endpoint profil-klaster sendiri tetap menerapkan filter klaster**
  bila dipanggil langsung dengan parameter itu; perilaku “selalu empat
  baris” dicapai karena klien frontend menghilangkan parameter klaster
  untuk endpoint ini (lihat (i)).

## C. Hal yang belum diverifikasi

Butir berikut **tidak** dinyatakan lulus karena tidak benar-benar diuji
dengan cara yang memadai:

- **Kontras warna dengan alat khusus.** Kontras label segmen dipilih
  secara algoritmik (uji unit `warnaTeksBerkontras`) dan tampilan
  diperiksa visual pada tangkapan layar; tidak ada audit WCAG dengan
  alat khusus atau pembaca layar.
- **Waktu muat build produksi.** Ukuran muatan dilaporkan dari output
  build (analisis statis) dan durasi navigasi lokal mode dev; tidak ada
  pengukuran Lighthouse, jaringan terbatas (throttling), atau server
  produksi.
- **Uji keyboard manual penuh.** Cakupan keyboard diuji lewat simulasi
  Vitest (saran kotak cari, tombol, paginasi adalah tombol natif);
  tidak ada penelusuran manual keyboard-penuh berturut-turut maupun uji
  pembaca layar (NVDA/JAWS/VoiceOver).
- **Perangkat/browser nyata.** Responsif diverifikasi pada emulasi
  Chrome headless (1440/768/390); tidak diuji pada perangkat fisik,
  Safari, atau Firefox.
- **Deploy produksi.** Reverse proxy, TLS, domain CORS produksi, dan
  variabel lingkungan hosting belum diuji (tidak ada target deploy).
- **Perilaku Back/Forward browser.** Sinkronisasi URL teruji pada level
  state/URL; navigasi Back yang sebenarnya tidak diuji manual (lihat B(iii)).
- **Reprodusibilitas model di platform asal.** Sejak Tahap 14 aplikasi dapat
  menjalankan ulang CLR/PCA/K-Means dari data database dan pengujian
  memastikan hasil 2023 cocok dengan berkas acuan pada versi terkunci
  (`numpy 2.5.5`, `scikit-learn 1.10.0`). Kesesuaian dengan lingkungan
  platform asal pembuatan berkas hasil 2023 tidak diverifikasi ulang, dan
  hasil pada versi pustaka lain dapat berbeda (lihat `CATATAN_DATA.md`).
- **Versi PostgreSQL lain.** Pengujian memakai PostgreSQL 17.3 lokal
  pengembangan; versi server lain dan PostGIS (tidak dipakai) tidak diuji.
  Backup/restore diuji pada PostgreSQL 17.3 yang sama.
- **E2E manual di browser untuk alur admin.** Alur impor → jalankan klaster
  → terbitkan → verifikasi dashboard tercakup oleh uji otomatis pytest
  (level API/database) dan Vitest (level komponen), serta tangkapan layar
  Tahap 15a; penelusuran manual ujung-ke-ujung di browser dengan data tahun
  baru belum dijalankan pada tahap ini (daftar periksa tersedia di bagian E).
- **Uji beban/keamanan formal.** Tidak ada uji penetrasi, pemindaian
  kerentanan runtime, atau uji beban; temuan `npm audit` dicatat di bagian D.

## D. Hardening, backup, dan audit (Tahap 15b)

### D.1 Header keamanan

`backend/app/main.py` menambahkan middleware yang memasang header berikut
pada seluruh respons backend:

- `Content-Security-Policy`: `default-src 'self'`; mengizinkan aset Swagger
  UI `/docs` (`cdn.jsdelivr.net`, gaya/skrip inline, gambar
  `fastapi.tiangolo.com`); `frame-ancestors 'none'`, `object-src 'none'`,
  `base-uri 'self'`.
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`

Dibuktikan oleh `backend/tests/test_hardening.py::test_header_keamanan_hadir_pada_respons_sukses_dan_galat`
pada respons sukses (`/health`, `/api/config`) dan galat (`/tidak-ada`).
Status: **lulus**.

### D.2 Log audit aksi admin

`backend/app/core/audit.py` (logger `app.audit` ke stdout) dipanggil pada
aksi `login` (`admin.py`), `impor` (`admin_impor.py`), serta `jalankan`,
`terbitkan`, dan `hapus` (`admin_klaster.py`). Setiap entri memuat `aksi`,
`pengguna`, `waktu` UTC ISO 8601, dan rincian aman tanpa token/kata sandi.
Dibuktikan oleh
`backend/tests/test_hardening.py::test_log_aksi_admin_login_impor_jalankan_terbitkan_hapus`
(termasuk pemeriksaan sandi dan token tidak muncul di log). Status:
**lulus**.

### D.3 Backup dan pemulihan database

- Skrip `scripts/backup_db.ps1` dan `scripts/backup_db.sh` menjalankan
  `pg_dump -Fc` ke `backups/` (sudah ditambahkan ke `.gitignore`).
  Kredensial dibaca dari `DATABASE_URL` (lingkungan atau `.env` root), atau
  `PGPASSWORD`/pgpass; skrip tidak memuat kredensial. Pada `.ps1`,
  `pg_dump.exe` dicari berurutan: `PG_BIN` → `PATH` →
  `C:\Program Files\PostgreSQL\<versi>\bin\pg_dump.exe`.
- **Hasil jalankan `backup_db.ps1`:** berhasil membuat
  `backups/dashboard_pertanian_20261216-224354.dump` (160.621 byte;
  `pg_restore --list` menunjukkan `Format: CUSTOM`, PostgreSQL 17.3).
- **Hasil uji pemulihan:** `pg_restore.exe` 17.3 memulihkan dump ke database
  uji `dashboard_pertanian_test` (setelah skema `public` dikosongkan) dengan
  `--exit-on-error` tanpa galat. Jumlah baris: `wilayah` 314, `sumber_data`
  1, `jenis_subsektor` 5, `data_usaha_pertanian` 1.450, `proses_cluster` 1,
  `ref_cluster` 4, `hasil_cluster` 290, `riwayat_impor` 0, `pengguna_admin`
  1, `alembic_version` `0005`.
- **Kebersihan database uji:** setelah uji restore, seluruh pytest
  dijalankan ulang: **122 passed, 1 warning**. Fixture pengujian melakukan
  `TRUNCATE` sebelum tiap uji dan `drop_all` pada akhir sesi sehingga
  database uji kembali bersih.
- Sintaks `scripts/backup_db.sh` diperiksa dengan
  `bash -n` (Git Bash): keluar 0. Eksekusi penuh `backup_db.sh` tidak
  dijalankan pada mesin Windows ini karena Bash/WSL tidak tersedia.
- Status: **backup `pg_dump -Fc` dan pemulihan `pg_restore` lulus**.

### D.4 Audit dependensi

Dijalankan pada 16 Desember 2026 dengan versi kunci proyek.

**`pip-audit` 2.10.1 (lingkungan venv backend):**

- Hasil: **tidak ada kerentanan diketahui** (`No known vulnerabilities
  found`).
- Paket proyek `dashboard-pertanian-aceh` dilewati (`Dependency not found
  on PyPI`) karena paket lokal tidak dipublikasikan; ini bukan temuan
  kerentanan. `pip-audit` hanya dipasang di venv lokal untuk audit dan tidak
  ditambahkan ke dependensi proyek.
- Versi utama yang terpasang: `fastapi 0.168.1`, `SQLAlchemy 2.1.10`,
  `numpy 2.5.5`, `scikit-learn 1.10.0`.

**`npm audit` (frontend):**

- Ringkasan seluruh dependensi: **8 kerentanan (4 moderate, 2 high, 2
  critical)** pada paket berikut:

| Paket | Tingkat | Jenis | Catatan |
|---|---|---|---|
| `vitest` (dan `tinypool`) | critical | dev | Rute/opsi worker Vitest; hanya alat uji lokal |
| `vite` | high | dev | Path traversal/berkas di luar `server.fs.allow`, terkait `launch-editor` Windows; hanya server pengembangan |
| `esbuild` | moderate | dev (transitif via `vite`) | Dev server menerima permintaan lintas origin |
| `@vitest/mocker`, `vite-node` | moderate | dev (transitif) | Path traversal/komponen uji Vitest |
| `react-router` | high | produksi (transitif via `react-router-dom`) | Open redirect `Link`/`useNavigate`/`redirect`, injeksi konstruktor SSR hydration, ReDoS `matchPath` |
| `react-router-dom` | moderate | produksi (langsung) | Bergantung pada `react-router` rentan |

- `npm audit --omit=dev`: **2 kerentanan (1 moderate, 1 high)** yaitu
  `react-router-dom`/`react-router` pada dependensi produksi.
- Perbaikan yang ditawarkan npm hanya lewat `npm audit fix --force` yang
  menaikkan versi mayor secara breaking (`react-router-dom@7.18.7`,
  `vite@6.4.6`, `vitest@4.1.12`). Stack proyek menetapkan
  `react-router-dom 6` dan Tahap 15b tidak mengubah dependensi/fitur,
  sehingga **perbaikan belum diterapkan**.
- Dampak dan mitigasi saat ini: aplikasi adalah SPA client-side (bukan SSR),
  seluruh tujuan navigasi berasal dari rute statis internal (tidak dari
  input pengguna), dan server pengembangan Vite/Vitest tidak boleh
  diekspos ke publik. Disarankan merencanakan tahap peningkatan dependensi
  terpisah dengan pengujian ulang penuh. Status: **temuan dicatat, belum
  diperbaiki**.

### D.5 Pemeriksaan rahasia di git

- `git ls-files` untuk pola `.env`: hanya `.env.example` dan
  `frontend/.env.example` yang terlacak; `.env` asli tidak pernah
  ter-commit.
- Pemindaian riwayat `git log --all -p` untuk pola URL database bersandi dan
  `JWT_SECRET` panjang hanya menemukan templat/placeholder di
  `.env.example`, contoh di `README.md`, dan f-string pembentuk URL di
  `scripts/bootstrap_db.py` — tidak ada sandi atau rahasia asli. Status:
  **tidak ada rahasia asli di riwayat git**.

## E. Alur uji manual ujung-ke-ujung (Tahap 15b)

Tujuan: memverifikasi alur admin **impor tahun baru → jalankan klaster →
terbitkan → verifikasi `/layanan/pertanian`** melalui browser. Gunakan
database pengembangan/staging dan cadangkan dulu dengan
`scripts/backup_db.ps1`; jangan jalankan di database produksi.

Persiapan:

1. Backend (`uvicorn app.main:app --reload --port 8000`) dan frontend
   (`npm run dev`, port 5173) berjalan; `.env` berisi `DATABASE_URL` dan
   `JWT_SECRET`; akun admin tersedia (`scripts/buat_admin.py`).
2. Buat CSV uji tahun 2024 dari data 2023 di `data/raw/` (nilai disalin
   sebagai data uji internal, bukan data resmi BPS). Jalankan dari root repo:

   ```powershell
   @'
   import pandas as pd
   raw = pd.read_csv("data/raw/pertanian_st2023_siap_upload.csv", dtype={"kode_kec": str})
   sub = [("Tanaman Pangan","tanaman_pangan"), ("Hortikultura","hortikultura"),
          ("Perkebunan","perkebunan"), ("Peternakan","peternakan"),
          ("Perikanan","perikanan")]
   rows = []
   for _, r in raw.iterrows():
       for nama, kol in sub:
           rows.append({"kode_wilayah": r["kode_kec"], "subsektor": nama,
                        "tahun": 2024, "jumlah_usaha": int(r[f"usaha_{kol}"]),
                        "jumlah_gurem": int(r[f"gurem_{kol}"])})
   out = pd.DataFrame(rows, columns=["kode_wilayah","subsektor","tahun","jumlah_usaha","jumlah_gurem"])
   out.to_csv(r"$env:TEMP\uji_2024.csv", index=False)
   print("baris", len(out))
   '@ | backend\.venv\Scripts\python.exe -
   ```

   Hasil yang diharapkan: `baris 1450` (290 kecamatan × 5 subsektor) dan
   berkas `%TEMP%\uji_2024.csv`.

Langkah:

- [ ] Buka `/layanan/pertanian`; pastikan dashboard menampilkan data tahun
      terbit terbaru saat ini (2023) tanpa galat.
- [ ] Buka `/admin/masuk`, login. Pastikan diarahkan ke `/admin` (Ringkasan)
      dan aksi `login` tercatat di log backend (`aksi=login
      pengguna=<username> waktu=...`).
- [ ] Buka `/admin/impor`; pilih `%TEMP%\uji_2024.csv`, mode **Tolak**,
      klik **Pratinjau**. Pastikan jumlah baris 1.450, tahun terdeteksi
      `[2024]`, tidak ada galat, dan status valid.
- [ ] Pilih **Sumber baru** (mis. nama_dataset "Uji manual 2024 (salinan
      ST2023)", instansi "Uji internal"), klik **Komit**. Pastikan pesan
      sukses menampilkan tahun 2024, 1.450 baris, mode `tolak`; riwayat
      impor memuat entri baru; log backend memuat `aksi=impor ...`.
- [ ] Sebelum proses 2024 diterbitkan, periksa
      `GET /api/tahun` atau `/api/kecamatan/tabel?tahun=2024`: tahun 2024
      belum berstatus terbit (permintaan dengan `tahun=2024` menghasilkan
      404 `tahun_tidak_tersedia`); dashboard default masih 2023.
- [ ] Buka `/admin/klaster`; isi Tahun `2024`, Jumlah klaster `4`, klik
      **Jalankan proses klaster**. Pastikan proses muncul berstatus
      `berjalan`, halaman memuat ulang otomatis, lalu berubah menjadi
      `selesai` (atau `gagal` dengan pesan yang jelas bila data bermasalah).
      Log memuat `aksi=jalankan ...`.
- [ ] Buka rincian proses 2024 (`/admin/klaster/<id_proses>`). Pastikan
      metrik dan sebaran tampil. Sunting nama dan deskripsi klaster (tidak
      boleh kosong), klik simpan. Pastikan data tersimpan.
- [ ] Klik **Terbitkan**, konfirmasi dialog. Pastikan status menjadi
      `terbit`, log memuat `aksi=terbitkan ...`, dan tidak ada proses 2024
      lain berstatus `terbit`.
- [ ] Verifikasi `/layanan/pertanian`: muat ulang halaman; dashboard
      menampilkan tahun terbit terbaru 2024 (cek `GET /api/tahun` →
      `tahun_bawaan: 2024` dan tab **Jelajah dan Bukti** menampilkan
      tanggal proses baru). Kartu angka 290 kecamatan, 23 kabupaten,
      59,25%, 465.522 (data uji salinan 2023), peta dan grafik tampil tanpa
      galat, tab/filter berfungsi, dan filter tersimpan di URL.
- [ ] Uji negatif (opsional): pada `/admin/impor`, komit ulang berkas 2024
      mode **Tolak** harus ditolak 409; mode **Timpa** untuk 2024 harus
      ditolak 409 `tahun_terbit_terkunci`. Proses 2024 berstatus terbit
      tidak boleh dihapus (409).
- [ ] Uji header keamanan di browser DevTools/`curl`: respons API memuat
      `Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
      `Referrer-Policy: no-referrer`.
- [ ] Bersihkan: hentikan layanan, pulihkan cadangan pra-uji ke database
      pengembangan sesuai `docs/DEPLOY.md` (atau gunakan database terpisah),
      lalu jalankan `pytest` untuk memastikan database uji bersih.

Catatan: langkah API/database di atas sudah tercakup oleh uji otomatis
(`backend/tests/test_impor.py`, `test_klaster_admin.py`,
`test_hardening.py`) dan komponen UI oleh Vitest; daftar periksa ini untuk
penelusuran manual di browser.
