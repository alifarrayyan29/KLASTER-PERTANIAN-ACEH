# Panduan Admin — Empat Karakter Pertanian Aceh

Panduan operasional panel admin (`/admin`). Panel ini hanya dapat diakses
setelah login dengan akun admin yang tersimpan di tabel `pengguna_admin`
(hash Argon2id). Tidak ada fitur pendaftaran mandiri; akun dibuat lewat
terminal dengan `scripts/buat_admin.py` (lihat bagian Akun admin).

## 1. Masuk, sesi, dan keluar

1. Buka tautan **Admin** di navigasi atas aplikasi atau langsung ke
   `/admin/masuk`.
2. Isi **Username** dan **Kata sandi**, lalu klik **Masuk**.
3. Setelah berhasil Anda dibawa ke halaman **Ringkasan** (`/admin`).
4. Klik **Keluar** di kanan atas untuk menghapus sesi dan token lalu
   kembali ke halaman masuk.

Ketentuan sesi dan autentikasi:

- Token yang diterbitkan adalah JWT HS256 berumur **15 menit**
  (`expires_in: 900`). Token disimpan di memori dan `sessionStorage`
  browser; menutup tab atau keluar menghapus sesi.
- Bila token kedaluwarsa atau tidak valid, permintaan admin dibalas `401`
  dan aplikasi menghapus sesi lalu mengalihkan ke `/admin/masuk` dengan
  pesan bahwa sesi berakhir.
- Percobaan login gagal dibatasi **5 kali per alamat IP dalam 5 menit**.
  Setelah batas tercapai, halaman menampilkan pesan "Terlalu banyak
  percobaan…" (HTTP `429`).
- Jangan berbagi akun atau menempelkan token di tempat umum. Untuk produksi,
  `JWT_SECRET` wajib berupa string acak panjang dan hanya disimpan di
  lingkungan server/`.env` (tidak pernah di-commit).

## 2. Ringkasan admin

Halaman `/admin` menampilkan:

- **Proses klaster terbaru per status** (`berjalan`, `selesai`, `gagal`,
  `terbit`, `draft`) beserta tahun, jumlah klaster, metrik, dan tanggalnya.
- **Riwayat impor terakhir** (nama berkas, tahun, jumlah baris, sumber, dan
  pengguna).

Tombol **Muat ulang** memuat data terbaru. Kartu proses dapat diklik untuk
membuka rincian proses.

## 3. Impor data CSV

Halaman `/admin/impor` mengunggah data `DATA_USAHA_PERTANIAN` baru.

### 3.1 Format berkas

- Hanya **CSV UTF-8** (BOM UTF-8 diterima), pemisah koma, baris pertama
  header, ukuran maksimal **10 MB**. Berkas `.xlsx`/`.xls` atau ekstensi
  lain ditolak (HTTP `400`); berkas terlalu besar ditolak (HTTP `413`).
- Format **panjang**: satu baris per `(wilayah, subsektor, tahun)`.
- Kolom wajib dengan nama persis:

```csv
kode_wilayah,subsektor,tahun,jumlah_usaha,jumlah_gurem
1101010,Tanaman Pangan,2024,1200,540
1101010,Hortikultura,2024,300,65
```

| Kolom | Aturan |
|---|---|
| `kode_wilayah` | Teks 7 digit kode kecamatan yang ada di `WILAYAH` tingkat `kecamatan`; tidak pernah dikonversi ke angka |
| `subsektor` | Nama persis salah satu `JENIS_SUBSEKTOR`: Tanaman Pangan, Hortikultura, Perkebunan, Peternakan, Perikanan |
| `tahun` | Bilangan bulat |
| `jumlah_usaha` | Bilangan bulat ≥ 0 |
| `jumlah_gurem` | Bilangan bulat ≥ 0 dan ≤ `jumlah_usaha` |

Aturan tambahan: nilai kosong pada kolom wajib adalah galat; duplikat
`(kode_wilayah, subsektor, tahun)` dalam berkas ditolak; kolom tambahan
diabaikan; berkas tanpa baris data ditolak. Berkas diproses di memori dan
tidak disimpan ke disk.

### 3.2 Langkah impor

1. Pilih berkas `.csv` (opsional isi **Mode**: `tolak` atau `timpa`).
2. Klik **Pratinjau**. Pratinjau memvalidasi berkas **tanpa menulis apa pun
   ke database** dan menampilkan jumlah baris, tahun terdeteksi, kode
   kecamatan tidak dikenal, serta daftar galat per baris/kolom (maksimal 20
   galat ditampilkan di antarmuka).
3. Bila pratinjau `valid`, pilih sumber data:
   - **Sumber yang sudah ada** — pilih salah satu baris `SUMBER_DATA`; atau
   - **Sumber baru** — isi `nama_dataset`, `instansi`, dan opsional
     `url_sumber`. Baris `SUMBER_DATA` baru dibuat dengan tanggal akses hari
     komit dalam transaksi yang sama.
4. Klik **Komit**. Komit hanya aktif bila pratinjau valid dan sumber siap.

### 3.3 Mode `tolak` dan `timpa`

- **`tolak` (bawaan)** — ditolak (HTTP `409`) bila tahun mana pun dalam
  berkas sudah memiliki baris `DATA_USAHA_PERTANIAN`.
- **`timpa`** — ditolak (HTTP `409`) bila tahun mana pun dalam berkas sudah
  memiliki proses klaster berstatus **`terbit`** (tahun terkunci). Bila
  tidak terkunci, seluruh baris tahun tersebut dihapus lalu diganti baris
  baru dari berkas, termasuk memperbarui `id_sumber`-nya.
- Komit berjalan dalam **satu transaksi**. Bila gagal sebagian, seluruh
  perubahan rollback (tidak ada data, sumber baru, maupun riwayat yang
  tertinggal).
- Satu berkas boleh memuat lebih dari satu tahun; setiap tahun dicatat
  sebagai satu baris riwayat impor.

Setelah komit berhasil, jumlah baris, tahun, mode, dan `id_sumber` yang
dipakai ditampilkan, dan tabel **Riwayat impor** dimuat ulang.

## 4. Menjalankan proses klaster

Halaman `/admin/klaster` dipakai untuk menjalankan resep klaster pada data
yang sudah diimpor.

1. Buka `/admin/klaster`.
2. Isi **Tahun** (bilangan bulat 1900–2100) dan **Jumlah klaster**
   (bilangan bulat 2–8).
3. Parameter resep ditampilkan tetapi tidak dapat diubah dari antarmuka:
   `pseudocount = 0,5`, `n_init = 50`, `random_state = 42`.
4. Klik **Jalankan proses klaster**.

Syarat yang diperiksa server sebelum proses dibuat:

- Harus ada data `DATA_USAHA_PERTANIAN` untuk tahun tersebut.
- Setiap kecamatan yang muncul pada tahun itu harus memiliki kelima
  subsektor.
- Jumlah kecamatan minimal sama dengan jumlah klaster.
- Tidak boleh ada proses lain berstatus `berjalan` untuk tahun yang sama
  (HTTP `409`).

Setelah diterima, proses dibuat berstatus `berjalan` dan perhitungan
berjalan di latar belakang. Halaman memuat ulang daftar setiap 3 detik
selama ada proses berjalan. Hasil akhir berstatus `selesai`, atau `gagal`
dengan `pesan_galat` bila terjadi kesalahan (mis. data tidak lengkap atau
server dimatikan saat proses berjalan, yang ditandai pesan "terhenti saat
server dimatikan").

Rincian hasil menampilkan metrik (variansi PCA, silhouette, jumlah
kecamatan, sebaran per klaster) dan daftar nama/deskripsi klaster.

### 4.1 Nama dan deskripsi klaster

- Bila tahun dan jumlah klaster sama dengan proses terbit sebelumnya, nama
  dan deskripsi klaster disalin dari proses terbit itu (`nama_disalin:
  true`) dan antarmuka menampilkan peringatan agar diperiksa kembali.
- Bila tidak ada proses terbit yang sepadan, aplikasi membuat nama
  sementara `Klaster 0`, `Klaster 1`, … beserta deskripsi dari subsektor
  dominan. Nama-nama ini **usulan**; tinjau dan sunting sebelum terbit.
- Satu nama klaster tidak boleh kosong. Nama dan deskripsi proses berstatus
  `terbit` tidak dapat disunting (HTTP `409`); terbitkan ulang proses baru
  bila perlu perubahan.

### 4.2 Menerbitkan proses

- Hanya proses berstatus **`selesai`** yang dapat diterbitkan (HTTP `409`
  untuk status lain).
- Klik **Terbitkan**, baca dialog konfirmasi, lalu konfirmasi.
- Saat diterbitkan, proses lain berstatus `terbit` pada **tahun yang sama**
  otomatis diturunkan menjadi `selesai`, sehingga hanya ada satu proses
  terbit per tahun. Proses terbit tahun lain tidak diubah.
- Dashboard publik hanya membaca proses `terbit`; tanpa parameter tahun,
  dashboard memakai proses terbit dengan **tahun terbaru**. Setelah
  menerbitkan tahun 2024 misalnya, dashboard langsung menampilkan tahun
  2024.

### 4.3 Menghapus proses

- Proses berstatus **`draft`, `gagal`, atau `selesai`** boleh dihapus
  beserta `HASIL_CLUSTER` dan `REF_CLUSTER` miliknya.
- Proses berstatus **`terbit` atau `berjalan`** tidak boleh dihapus
  (HTTP `409`).
- Penghapusan memakai dialog konfirmasi dan tidak dapat dibatalkan.

## 5. Log audit aksi admin

Backend mencatat aksi admin penting ke logger `app.audit` (keluaran stdout
proses backend) dengan format kunci–nilai:

```text
2026-12-16 22:43:55,123 INFO app.audit aksi=impor pengguna=admin waktu=2026-12-16T15:43:55+00:00 berkas=data_2024.csv id_sumber=2 jumlah_baris=1450 mode=tolak tahun=2024
```

Aksi yang dicatat:

| `aksi` | Pemicu | Rincian |
|---|---|---|
| `login` | Login admin berhasil | `pengguna` |
| `impor` | Komit impor berhasil | `berkas`, `id_sumber`, `mode`, `tahun`, `jumlah_baris` |
| `jalankan` | Proses klaster dijadwalkan | `id_proses`, `tahun`, `jumlah_cluster` |
| `terbitkan` | Proses klaster diterbitkan | `id_proses`, `tahun` |
| `hapus` | Proses klaster dihapus | `id_proses`, `tahun` |

Setiap baris memuat `pengguna` dan `waktu` UTC ISO 8601. Token, kata sandi,
dan `DATABASE_URL` tidak pernah masuk log. Untuk menyimpan log audit di
produksi, arahkan stdout layanan backend ke berkas/jurnal sistem (mis.
`journald`, `pm2`, atau layanan Windows) atau kumpulkan lewat pengelola log
Anda.

## 6. Penanganan galat umum

| HTTP | Kemungkinan penyebab | Tindakan |
|---|---|---|
| `400` | Format/encoding berkas tidak sah, berkas biner berekstensi `.csv` | Periksa encoding UTF-8 dan isi CSV |
| `401` | Token tidak ada/kedaluwarsa, kredensial salah | Masuk kembali; periksa `JWT_SECRET` server |
| `409` | Konflik data impor, tahun terkunci, proses berjalan, status proses tidak mengizinkan aksi | Selesaikan proses berjalan, gunakan mode `tolak`/`timpa` yang sesuai, atau pilih proses lain |
| `413` | Berkas impor > 10 MB | Pecah berkas per tahun/bagian atau gunakan format yang lebih ringkas |
| `422` | Validasi impor gagal, jumlah klaster/tahun tidak sah, data tahun kosong/tidak lengkap | Perbaiki berkas/parameter sesuai pesan galat |
| `429` | Terlalu banyak percobaan login | Tunggu beberapa menit lalu coba lagi |
| `500` | Galat basis data saat komit (`komit_gagal`) atau server | Periksa log backend/database; komit yang gagal sudah rollback total |

## 7. Akun admin

Buat atau perbarui akun (kata sandi diminta lewat prompt tersembunyi dan
hanya disimpan sebagai hash Argon2id):

```powershell
backend\.venv\Scripts\python.exe scripts\buat_admin.py
```

Jika kata sandi akun perlu diganti, jalankan skrip yang sama dengan username
yang sama; skrip memperbarui hash dan mengaktifkan kembali akun.
