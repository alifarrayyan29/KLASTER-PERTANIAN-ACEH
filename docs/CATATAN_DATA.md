# Catatan Data — Empat Karakter Pertanian Aceh

## Asal data

Seluruh angka pada dashboard berasal dari berkas di `data/raw/`:

| Berkas | Isi | Dipakai aplikasi? |
|---|---|---|
| `pertanian_st2023_siap_upload.csv` | 290 kecamatan; 5 indikator usaha dan 5 indikator usaha gurem per subsektor, koordinat, luas | Ya (seed) |
| `hasil_klaster_kmeans_k4.csv` | Keanggotaan klaster 0–3, skor PCA (`pc1`–`pc3`), persen dan kategori gurem pangan | Ya (seed) |
| `aceh_kecamatan_290.geojson` | Geometri batas 290 kecamatan (WGS84, disederhanakan) | Ya (seed, sebagai JSONB) |
| `data_pertanian_st2023_lengkap.xlsx` | Arsip | **Tidak** — hanya arsip; aplikasi tidak membacanya |

Sumber yang dinyatakan pada data yang di-seed adalah **BPS, Sensus
Pertanian 2023**. Perlu dicatat apa adanya: klasifikasi sumber data
(instansi) pada `SUMBER_DATA` tertulis
“BPS (klasifikasi sumber perlu dikonfirmasi pemilik data)” — klasifikasi
resmi sumber **perlu dikonfirmasi pemilik data** sebelum data dipakai
di luar konteks ini.

Kunci penghubung antarberkas adalah kode kecamatan 7 digit sebagai teks:
`kode_kec` (kedua CSV) = `kode_kec_bps` (GeoJSON). Kode wilayah selalu
dibaca sebagai teks, tidak pernah dikonversi ke angka.

## Proses analisis

Dataset indikator terdiri dari 10 indikator per kecamatan (jumlah usaha
dan jumlah usaha gurem untuk 5 subsektor: tanaman pangan, hortikultura,
perkebunan, peternakan, perikanan). Analisis yang menghasilkan klaster
2023 awalnya dilakukan **di luar aplikasi** (berkas hasil klaster menjadi
masukan seed), dengan alur:

1. **Transformasi CLR** (compositional log-ratio) atas komposisi usaha
   antar-subsektor.
2. **PCA** — reduksi dimensi; aplikasi memakai skor tiga komponen
   (`pc1`–`pc3`) dari berkas hasil. Variansi yang dijelaskan tercatat
   **0,789**.
3. **K-Means dengan k = 4** atas skor PCA, menghasilkan empat karakter
   pertanian. Validasi model tercatat **silhouette 0,321**.
4. Jarak suatu kecamatan ke pusat klasternya dihitung ulang saat seed
   sebagai jarak Euklides `(pc1, pc2, pc3)` ke rata-rata anggota klaster
   yang sama.

Sejak Tahap 14, aplikasi juga dapat **menjalankan ulang resep yang sama**
dari `DATA_USAHA_PERTANIAN` lewat panel admin (`/admin/klaster`):
pseudocount 0,5, normalisasi baris, CLR, PCA 3 komponen tanpa
StandardScaler, lalu `KMeans(n_init=50, random_state=42)`; nomor klaster
diurutkan deterministik menurut rata-rata persen usaha tanaman pangan.
Nilai hasil disimpan pada tabel `PROSES_CLUSTER`, `REF_CLUSTER`, dan
`HASIL_CLUSTER`; dashboard publik hanya membaca proses berstatus `terbit`.
Seed 2023 tetap berasal dari berkas hasil klaster di `data/raw/`.

## Keterbatasan

- **Struktur klaster lemah sampai sedang.** Dengan silhouette 0,321,
  pemisahan antar-klaster tidak tajam; batas antar-karakter bersifat
  gradasi, bukan garis tegas di lapangan.
- **Perbedaan tahun data dan batas wilayah.** Indikator pertanian
  berasal dari **2023**, sedangkan batas wilayah yang dipetakan adalah
  edisi **Juni 2026** (disederhanakan). Perubahan wilayah sesudah 2023
  tidak tercermin pada indikator.
- **Nama klaster adalah usulan.** Nama seperti “Lumbung Pangan” atau
  “Perkebunan-Hortikultura Dataran Tinggi” adalah usulan penamaan untuk
  memudahkan pembacaan hasil, bukan label resmi BPS. Proses klaster yang
  dijalankan ulang tanpa proses terbit sebelumnya yang sepadan (tahun dan
  jumlah klaster sama) memberi nama sementara `Klaster 0`, `Klaster 1`, …
  dan deskripsi dari subsektor dominan; admin wajib meninjau/menyunting
  nama dan deskripsi tersebut sebelum menerbitkan.
- **Hasil K-Means dapat berbeda antarversi scikit-learn.** Reproduksi
  angka acuan 2023 (sebaran 89/104/76/21, variansi PCA 0,789, silhouette
  0,321, dan label 290/290 kecamatan yang sama dengan berkas hasil) diuji
  dengan versi terkunci di `backend/pyproject.toml`: **numpy 2.5.5** dan
  **scikit-learn 1.10.0**. Versi numpy/scikit-learn lain dapat menghasilkan
  inisialisasi, batas klaster, atau metrik yang sedikit berbeda. Jangan
  mengganti versi pustaka tanpa menjalankan ulang `backend/tests/test_klaster.py`
  dan `backend/tests/test_klaster_admin.py`; hasil proses baru juga perlu
  **dibandingkan** dengan versi tersimpan sebelum diterbitkan.
- **Hasil klaster 2023 berasal dari model terpisah.** Label dan skor PCA
  seed 2023 berasal dari berkas hasil model yang dijalankan di luar
  aplikasi. Bila data, parameter, atau benih acak berbeda, keanggotaan dan
  metrik dapat berubah. Jangan mencampur label dari dua run model dalam
  satu database.
- **Pemilihan tahun oleh dashboard publik.** Tanpa parameter `tahun`,
  endpoint publik memakai proses `terbit` dengan tahun terbaru. Setelah
  menerbitkan proses tahun baru, dashboard akan menampilkan tahun itu.
- Satu kecamatan pangan tercatat dengan usaha tanaman pangan nol;
  sesuai definisi, persen gurem pangannya bernilai 0.

## Definisi turunan yang dipakai aplikasi

- Persen gurem pangan kecamatan = gurem tanaman pangan / usaha tanaman
  pangan × 100 (0 bila usaha nol).
- Kategori gurem pangan dari konfigurasi: Rendah ≤ 50,0; Sedang
  > 50,0–77,2; Tinggi > 77,2.
- Total usaha kecamatan = jumlah usaha kelima subsektor.
- Subsektor dominan = subsektor dengan jumlah usaha terbesar.
- Rata-rata gurem (kartu angka dan banner global) = rata-rata
  persen gurem pangan per kecamatan yang terpilih.
