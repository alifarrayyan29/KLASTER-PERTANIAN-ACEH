# Daftar Periksa — Empat Karakter Pertanian Aceh

Pemeriksaan Tahap 10 pada kondisi kode terakhir. Hasil pengujian saat
pemeriksaan: **backend pytest 41 lulus, frontend Vitest 54 lulus,
`npm run build` berhasil**. Nilai terukur diambil dari API/database
hasil seed yang sama dengan yang diuji.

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
- **CORS masih khusus pengembangan.** Origin yang diizinkan backend
  tertulis `http://localhost:5173` di kode; domain produksi harus
  disesuaikan sebelum deploy (dicatat juga di README).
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
- **Reprodusibilitas model.** Aplikasi tidak menjalankan ulang
  CLR/PCA/K-Means; kesesuaian label klaster dengan run model di platform
  asal tidak diverifikasi ulang (lihat `CATATAN_DATA.md`).
- **Versi PostgreSQL lain.** Pengujian memakai PostgreSQL lokal
  pengembangan; versi server lain dan PostGIS (tidak dipakai) tidak diuji.
