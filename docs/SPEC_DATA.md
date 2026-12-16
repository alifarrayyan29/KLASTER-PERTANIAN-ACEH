BERKAS DATA (di data/raw)
1. pertanian_st2023_siap_upload.csv, 290 baris. Kolom: kode_kab (4 digit, teks), nama_kab (mis. 'Kabupaten Aceh Singkil' atau 'Kota Banda Aceh'), kode_kec (7 digit BPS, teks), nama_kec, latitude, longitude, luas_km2, usaha_tanaman_pangan, usaha_hortikultura, usaha_perkebunan, usaha_peternakan, usaha_perikanan, gurem_tanaman_pangan, gurem_hortikultura, gurem_perkebunan, gurem_peternakan, gurem_perikanan.
2. hasil_klaster_kmeans_k4.csv, 290 baris. Kolom: kode_kec, kode_kab, nama_kab, nama_kec, latitude, longitude, klaster (0 sampai 3), nama_klaster, pc1, pc2, pc3, persen_gurem_pangan, kategori_gurem_pangan.
3. aceh_kecamatan_290.geojson, 290 fitur (Polygon atau MultiPolygon, WGS84, sudah disederhanakan). Properti: kode_kec_bps (7 digit), kode_kab_bps, nama_kab, nama_kec, kode_pum.
4. data_pertanian_st2023_lengkap.xlsx: arsip. JANGAN dipakai aplikasi.
Kunci penghubung antarberkas: kode_kec (berkas 1 dan 2) = kode_kec_bps (berkas 3).

PENGISIAN DATABASE (scripts/seed.py, idempotent, aman dijalankan berulang)
- WILAYAH: 1 baris provinsi (kode_wilayah '11', nama 'Aceh', tingkat 'provinsi'); 23 baris kabupaten/kota (kode_wilayah = kode_kab, nama_wilayah = nama_kab tanpa awalan 'Kabupaten ', tingkat 'kabupaten' atau 'kota', kode_induk '11'); 290 baris kecamatan (kode_wilayah = kode_kec, tingkat 'kecamatan', kode_induk = kode_kab, latitude dan longitude dari berkas 1, batas_wilayah = geometri dari berkas 3 yang dicocokkan lewat kode_kec_bps).
- JENIS_SUBSEKTOR (id 1 sampai 5): Tanaman Pangan, Hortikultura, Perkebunan, Peternakan, Perikanan.
- SUMBER_DATA: 1 baris. nama_dataset 'Sensus Pertanian 2023: usaha dan usaha gurem per kecamatan', instansi 'BPS (klasifikasi sumber perlu dikonfirmasi pemilik data)', tanggal_akses hari seed dijalankan.
- DATA_USAHA_PERTANIAN: 1.450 baris (290 kecamatan x 5 subsektor), tahun 2023, dari kolom usaha_* dan gurem_* berkas 1.
- PROSES_CLUSTER: 1 baris. tahun 2023, jumlah_cluster 4, algoritma 'K-Means pada skor PCA hasil transformasi CLR', variansi_pca 0.789, silhouette 0.321, status 'selesai'.
- REF_CLUSTER (nomor_cluster, nama_cluster, deskripsi singkat untuk teks temuan):
  0, 'Lumbung Pangan', 'sentra tanaman pangan'
  1, 'Pangan-Peternakan-Perikanan', 'wilayah pangan, peternakan, dan perikanan'
  2, 'Perkebunan Campuran Pesisir Barat-Selatan dan Kepulauan', 'perkebunan pesisir barat-selatan dan kepulauan'
  3, 'Perkebunan-Hortikultura Dataran Tinggi', 'dataran tinggi'
- HASIL_CLUSTER: 290 baris. nomor_cluster dari kolom klaster berkas 2. jarak_cluster = jarak Euklides titik (pc1, pc2, pc3) kecamatan ke rata-rata (pc1, pc2, pc3) seluruh anggota klaster yang sama.

DEFINISI TURUNAN
- persen_gurem_pangan kecamatan = jumlah_gurem / jumlah_usaha subsektor Tanaman Pangan x 100; bernilai 0 bila jumlah_usaha nol.
- Kategori gurem pangan (ambang di konfigurasi): Rendah bila <= 50,0; Sedang bila > 50,0 sampai 77,2; Tinggi bila > 77,2.
- Total usaha kecamatan = jumlah_usaha seluruh 5 subsektor.
- Subsektor dominan kecamatan = subsektor dengan jumlah_usaha terbesar.
- Rata-rata petani gurem (kartu angka) = rata-rata persen_gurem_pangan kecamatan yang terpilih.

ANGKA ACUAN (jadikan pengujian otomatis)
- 290 kecamatan, 23 kabupaten/kota, 1.450 baris DATA_USAHA_PERTANIAN, 290 baris HASIL_CLUSTER.
- Total usaha tanaman pangan 465.522. Rata-rata gurem pangan 59,25%.
- Jumlah kecamatan per klaster: klaster 0 = 89, klaster 1 = 104, klaster 2 = 76, klaster 3 = 21.
- Rata-rata gurem pangan per klaster (%): 63,8 / 75,3 / 42,4 / 21,3 (toleransi 0,1).
- Komposisi usaha per klaster (% Pangan/Horti/Kebun/Ternak/Ikan, toleransi 0,1): klaster 0 = 50,5/10,4/24,7/14,0/0,3; klaster 1 = 45,9/11,6/17,8/18,0/6,8; klaster 2 = 18,2/14,0/47,0/14,9/5,8; klaster 3 = 2,0/39,9/54,4/3,2/0,4.
- Subsektor dominan: Tanaman Pangan 165 kecamatan (56,9%), Perkebunan 99 kecamatan (34,1%); total semua subsektor 290.
- Tujuh kabupaten dengan kecamatan terbanyak: Aceh Utara 27, Aceh Timur 24, Aceh Besar 23, Pidie 23, Aceh Selatan 18, Bireuen 17, Aceh Tenggara 16.
- Kecamatan per klaster (0/1/2/3) di tujuh kabupaten itu: Aceh Utara 17/9/0/1; Aceh Timur 10/11/3/0; Aceh Besar 12/9/2/0; Pidie 16/7/0/0; Aceh Selatan 5/4/9/0; Bireuen 5/12/0/0; Aceh Tenggara 8/4/4/0.
- PROSES_CLUSTER: variansi_pca 0,789 dan silhouette 0,321.

SIKLUS STATUS PROSES_CLUSTER
- Status yang sah: `draft`, `berjalan`, `selesai`, `terbit`, `gagal`.
- Dashboard publik hanya membaca proses berstatus `terbit`.
- Hanya boleh ada satu proses berstatus `terbit` per tahun.

IMPOR DATA
- Format unggahan: CSV UTF-8 saja (BOM diterima), pemisah koma, baris pertama header, maksimal 10 MB. XLSX dan format lain ditolak.
- Format panjang, satu baris per (wilayah, subsektor, tahun). Kolom wajib: kode_wilayah (teks), subsektor (nama sesuai JENIS_SUBSEKTOR), tahun (bilangan bulat), jumlah_usaha, jumlah_gurem.
- Aturan validasi: kode_wilayah harus ada di WILAYAH tingkat kecamatan; subsektor harus ada di JENIS_SUBSEKTOR; jumlah_usaha dan jumlah_gurem bilangan bulat >= 0; jumlah_gurem <= jumlah_usaha; tidak ada duplikat (kode_wilayah, id_subsektor, tahun) dalam berkas.
- Sumber data wajib: id_sumber di DATA_USAHA_PERTANIAN bersifat NOT NULL. Saat komit, admin menyertakan SALAH SATU: id_sumber yang sudah ada di SUMBER_DATA, atau sumber_baru (nama_dataset, instansi, url_sumber opsional) yang membuat baris SUMBER_DATA baru dengan tanggal_akses hari komit dalam transaksi yang sama. Keduanya kosong atau keduanya terisi ditolak.
- Konflik dengan data yang sudah ada: mode 'tolak' (bawaan) atau 'timpa'; 'timpa' ditolak bila tahun itu sudah punya proses klaster berstatus 'terbit'.
- Komit berjalan dalam satu transaksi; gagal sebagian berarti rollback total.

RESEP KLASTER
- Fitur: 10 indikator berurutan `usaha_tanaman_pangan`, `usaha_hortikultura`, `usaha_perkebunan`, `usaha_peternakan`, `usaha_perikanan`, lalu `gurem_tanaman_pangan`, `gurem_hortikultura`, `gurem_perkebunan`, `gurem_peternakan`, `gurem_perikanan`.
- Tambahkan pseudocount 0,5 pada seluruh 10 kolom, lalu normalisasi per baris (bagi tiap nilai dengan jumlah baris).
- CLR = ln(p) - rata-rata ln(p) per baris.
- PCA 3 komponen dijalankan langsung pada matriks CLR tanpa StandardScaler.
- KMeans(n_init=50, random_state=42) dijalankan pada skor PCA.
- `jarak_cluster` = jarak Euklides titik (pc1, pc2, pc3) ke rata-rata (pc1, pc2, pc3) anggota klaster yang sama.
- Hasil acuan 2023 (k = 4): jumlah kecamatan per klaster 89/104/76/21 (klaster 0/1/2/3), variansi_pca 0,789, silhouette 0,321.

