# SPESIFIKASI IMPOR DATA ADMIN

Dokumen ini melengkapi bagian IMPOR DATA pada `docs/SPEC_DATA.md` untuk
Tahap 13. Seluruh endpoint impor wajib memakai autentikasi admin
(`wajib_admin`, token JWT Bearer) dan tidak mengubah `hasil_cluster` maupun
`proses_cluster`.

## 1. Berkas unggahan

- Hanya CSV UTF-8 (BOM UTF-8 diterima), pemisah koma, baris pertama header.
- Ukuran maksimal **10 MB** (`10 * 1024 * 1024` byte). Berkas lebih besar
  ditolak dengan HTTP `413`.
- Ekstensi wajib `.csv` (tidak peka huruf besar/kecil). Berkas `.xlsx`,
  `.xls`, atau ekstensi lain ditolak dengan HTTP `400`.
- Isi harus teks UTF-8 yang valid, bukan berkas biner. Tanda tangan biner
  (mis. ZIP/XLSX `PK`, OLE `D0 CF 11 E0`, byte NUL, karakter kontrol biner)
  ditolak dengan HTTP `400`, termasuk bila berkas biner diberi nama `.csv`.
- Berkas diproses di memori dan **tidak pernah disimpan ke disk**. Nama
  berkas dibersihkan (hanya nama dasar, tanpa jalur direktori) sebelum dicatat
  di riwayat.
- Pustaka yang dipakai hanya pandas dan pustaka standar yang sudah ada ditambah\n  `python-multipart` (versi terkunci) untuk parsing `multipart/form-data`; tidak\n  menambah openpyxl atau pustaka lain.

### Kolom wajib

Header (baris 1) wajib memuat kolom berikut, nama persis:

| Kolom | Aturan |
|---|---|
| `kode_wilayah` | Dibaca sebagai **teks** (tidak pernah dikonversi ke angka); harus ada di `WILAYAH` dengan `tingkat = 'kecamatan'` |
| `subsektor` | Nama subsektor sesuai `JENIS_SUBSEKTOR` |
| `tahun` | Bilangan bulat |
| `jumlah_usaha` | Bilangan bulat >= 0 |
| `jumlah_gurem` | Bilangan bulat >= 0 dan `jumlah_gurem <= jumlah_usaha` |

Kolom tambahan di luar daftar wajib diabaikan. Nilai kosong pada kolom wajib
adalah galat. Spasi di awal/akhir nilai teks (`kode_wilayah`, `subsektor`)
diabaikan saat pencocokan.

### Aturan validasi baris

- `kode_wilayah` tidak dikenal dicatat pada galat per baris dan pada daftar
  `kode_tidak_dikenal`.
- `subsektor` tidak dikenal menghasilkan galat pada kolom `subsektor`.
- Bilangan bulat tidak valid (mis. `10.5`, `abc`) atau negatif menghasilkan
  galat pada kolom terkait.
- `jumlah_gurem > jumlah_usaha` menghasilkan galat pada kolom `jumlah_gurem`.
- Duplikat `(kode_wilayah, id_subsektor, tahun)` di dalam berkas: kemunculan
  kedua dan seterusnya ditandai galat `duplikat` dengan `kolom` berupa kunci
  gabungan `kode_wilayah,subsektor,tahun`.
- Berkas tanpa baris data ditandai galat `tidak_ada_data`.
- Nomor baris memakai nomor baris CSV fisik: baris 1 = header, data pertama
  baris 2 dan seterusnya.

### Bentuk galat validasi

Setiap butir `galat` berbentuk:

```json
{
  "baris": 2,
  "kolom": "kode_wilayah",
  "kode": "kode_tidak_dikenal",
  "pesan": "Kode wilayah '9999999' tidak ada di WILAYAH tingkat kecamatan"
}
```

Kode galat yang dipakai: `kolom_wajib_hilang`, `tidak_ada_data`,
`nilai_kosong`, `kode_tidak_dikenal`, `subsektor_tidak_dikenal`,
`bukan_bilangan_bulat`, `nilai_negatif`, `gurem_melebihi_usaha`, `duplikat`.
Untuk `kolom_wajib_hilang`, `baris` = 1 dan `kolom` = nama kolom yang hilang.

Galat tingkat berkas memakai HTTP `400` dengan bentuk
`{"detail": {"kode": "...", "pesan": "..."}}`, dengan kode
`format_berkas`, `berkas_kosong`, `encoding_tidak_valid`,
`pemisah_bukan_koma`; berkas terlalu besar memakai HTTP `413` dengan kode
`berkas_terlalu_besar`.

`pemisah_bukan_koma` dikembalikan bila baris header mentah jelas memakai
pemisah selain koma (titik koma `;` atau tab `\t`) dan bukan CSV berkoma yang
valid; pesannya menyebut pemisah yang terdeteksi dan meminta berkas disimpan
ulang dengan pemisah koma. Pemeriksaan ini dilakukan sebelum pengecekan kolom
wajib hilang.

Daftar kolom kanonis impor didefinisikan satu kali di `app/impor.py`
(`SKEMA_KOLOM_IMPOR`) dengan bidang `nama`, `wajib`, `tipe`, `contoh`, dan
`aturan`; validator memakai daftar tersebut untuk menentukan kolom wajib.

## 2. Endpoint

Semua endpoint mengembalikan `401` bila token admin tidak ada/tidak valid.

### `POST /api/admin/impor/pratinjau`

- Request: `multipart/form-data` dengan field berkas `berkas` (alias `file`
  diterima). Parameter opsional `mode` tidak wajib untuk pratinjau.
- Memvalidasi berkas tanpa menulis apa pun ke database.
- HTTP `200` untuk CSV yang dapat dibaca (termasuk bila ada galat validasi
  baris/header), dengan bentuk:

```json
{
  "berkas": "data_2024.csv",
  "ukuran_byte": 1234,
  "jumlah_baris": 3,
  "tahun_terdeteksi": [2024],
  "kode_tidak_dikenal": ["9999999"],
  "galat": [],
  "valid": true,
  "kolom": ["kode_wilayah", "subsektor", "tahun", "jumlah_usaha", "jumlah_gurem"],
  "contoh_baris": [
    ["1101010", "Tanaman Pangan", "2024", "100", "40"]
  ],
  "kolom_hilang": [],
  "kolom_tambahan": []
}
```

`jumlah_baris` adalah banyak baris data (di luar header).
`tahun_terdeteksi` berisi tahun bulat unik yang berhasil dibaca, terurut naik.
`valid` bernilai `true` bila `galat` kosong.

Bidang pratinjau tambahan:

- `kolom`: nama kolom yang terbaca dari header (di-strip, urut sesuai berkas).
- `contoh_baris`: maksimal 10 baris data pertama, tiap baris berupa daftar teks
  sesuai urutan `kolom`; tiap sel dipotong maksimal 100 karakter.
- `kolom_hilang`: kolom wajib yang tidak ada pada header berkas.
- `kolom_tambahan`: kolom pada berkas yang berada di luar skema impor.

Keempat bidang tersebut tetap dikembalikan meskipun ada kolom wajib yang
hilang. Pratinjau bersifat hanya-baca dan tidak menulis ke database.

### `GET /api/admin/impor/skema`

Mengembalikan daftar kolom kanonis impor dari `SKEMA_KOLOM_IMPOR` (urut sesuai
tabel pada bagian 1): `nama`, `wajib`, `tipe`, `contoh`, dan `aturan`.

### `GET /api/admin/impor/template?jenis=kosong|contoh`

Mengembalikan berkas CSV UTF-8 dengan BOM (`utf-8-sig`), pemisah koma, header
sesuai skema impor, dengan `Content-Disposition: attachment;
filename="template_impor_pertanian.csv"`. Nilai `jenis` selain `kosong` atau
`contoh` ditolak HTTP `422`.

- `kosong` (bawaan): hanya baris header.
- `contoh`: header ditambah dua baris contoh memakai kode wilayah placeholder
  `0000000` sehingga tiap baris ditolak validator dengan `kode_tidak_dikenal`
  dan berkas tidak dapat dikomit apa adanya.
- Tidak ada sel yang diawali `=`, `+`, `-`, atau `@`.

### `GET /api/admin/impor/kode-wilayah`

Mengembalikan CSV UTF-8 dengan BOM berisi 290 kecamatan beserta kabupaten/kota
induknya, terurut `kode_kecamatan`, dengan header
`kode_kecamatan,nama_kecamatan,kode_kabupaten,nama_kabupaten`. Kode wilayah
ditulis sebagai teks sehingga nol di depan tidak hilang; tidak ada sel yang
diawali `=`, `+`, `-`, atau `@`. `Content-Disposition: attachment;
filename="daftar_kode_wilayah.csv"`.

### `GET /api/admin/sumber-data`

Mengembalikan daftar `SUMBER_DATA`, terurut `id_sumber` naik:

```json
[
  {
    "id_sumber": 1,
    "nama_dataset": "Sensus Pertanian 2023: usaha dan usaha gurem per kecamatan",
    "instansi": "BPS (klasifikasi sumber perlu dikonfirmasi pemilik data)",
    "tanggal_akses": "2026-12-16"
  }
]
```

### `POST /api/admin/impor/komit`

- Request: `multipart/form-data`:
  - `berkas` (wajib, alias `file` diterima)
  - `mode` opsional: `tolak` (bawaan) atau `timpa`
  - sumber data, **wajib salah satu**:
    - `id_sumber` (bilangan bulat yang sudah ada di `SUMBER_DATA`), atau
    - `sumber_baru`: objek JSON pada field form (`{"nama_dataset": "...",
      "instansi": "...", "url_sumber": null}`), atau field form terpisah
      `nama_dataset`, `instansi`, `url_sumber`.
- Bila keduanya kosong atau keduanya terisi, ditolak HTTP `422` dengan kode
  `sumber_tidak_valid`.
- Bila `id_sumber` tidak ditemukan, ditolak HTTP `422` dengan kode
  `id_sumber_tidak_dikenal`.
- Bila `sumber_baru` tidak memuat `nama_dataset`/`instansi` yang tidak kosong,
  ditolak HTTP `422` dengan kode `sumber_baru_tidak_valid`.
- `sumber_baru` membuat baris `SUMBER_DATA` baru dengan `tanggal_akses` hari
  komit di dalam transaksi yang sama. Seluruh baris yang ditulis memakai
  `id_sumber` terpilih.
- Validasi berkas dilakukan dengan aturan yang sama seperti pratinjau. Bila
  ada galat validasi, ditolak HTTP `422` dengan `detail` berisi laporan
  validasi (`kode: "validasi_gagal"`, `galat`, `tahun_terdeteksi`,
  `kode_tidak_dikenal`, `jumlah_baris`), tanpa menulis apa pun.

#### Konflik dan mode

- `mode` selain `tolak`/`timpa` ditolak HTTP `422` (`kode: "mode_tidak_valid"`).
- Mode `tolak` (bawaan): ditolak HTTP `409` (`kode: "konflik_data"`) bila
  sudah ada baris `DATA_USAHA_PERTANIAN` untuk tahun mana pun dalam berkas.
- Mode `timpa`: ditolak HTTP `409` (`kode: "tahun_terbit_terkunci"`) bila
  tahun mana pun dalam berkas sudah memiliki proses `PROSES_CLUSTER`
  berstatus `terbit`. Bila tidak, seluruh baris `DATA_USAHA_PERTANIAN` untuk
  tahun-tahun dalam berkas dihapus lalu diganti baris baru dengan `id_sumber`
  terpilih, sehingga `id_sumber` baris yang ditimpa ikut diperbarui.
- Komit berjalan dalam **satu transaksi**. Gagal sebagian (termasuk kegagalan
  basis data) melakukan rollback total: tidak ada baris data, sumber baru,
  maupun riwayat yang tertinggal. Kegagalan basis data dikembalikan sebagai
  HTTP `500` (`kode: "komit_gagal"`).

Respons sukses HTTP `200`:

```json
{
  "berkas": "data_2024.csv",
  "mode": "tolak",
  "tahun": 2024,
  "tahun_terdeteksi": [2024],
  "jumlah_baris": 1450,
  "baris_dihapus": 0,
  "id_sumber": 2
}
```

Bila berkas memuat lebih dari satu tahun, `tahun` berupa daftar tahun terurut
naik dan `tahun_terdeteksi` tetap daftar. Setiap tahun dicatat sebagai satu
baris `riwayat_impor` dengan `jumlah_baris` banyaknya baris tahun tersebut.

### `GET /api/admin/impor/riwayat`

Mengembalikan riwayat komit terbaru lebih dahulu (`waktu` turun, lalu
`id_impor` turun):

```json
[
  {
    "id_impor": 1,
    "berkas": "data_2024.csv",
    "tahun": 2024,
    "jumlah_baris": 1450,
    "id_sumber": 2,
    "pengguna": "admin",
    "waktu": "2026-12-16T15:30:00"
  }
]
```

## 3. Skema `riwayat_impor` (migrasi 0003)

Tabel `riwayat_impor`:

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id_impor` | integer PK autoincrement | kunci riwayat |
| `berkas` | varchar NOT NULL | nama dasar berkas yang diunggah |
| `tahun` | integer NOT NULL | tahun data yang diimpor |
| `jumlah_baris` | integer NOT NULL | banyak baris data untuk tahun tersebut |
| `id_sumber` | integer NOT NULL FK -> `sumber_data.id_sumber` | sumber yang dipakai |
| `pengguna` | varchar NOT NULL | username admin pelaku komit |
| `waktu` | timestamp NOT NULL | waktu komit |

Migrasi `0003_riwayat_impor` hanya membuat/menghapus tabel tersebut dan tidak
menyentuh `hasil_cluster` atau baris `proses_cluster`.
