PRINSIP
Tata letak, komponen, dan perilaku mengikuti dashboard yang sudah dianalisis. Aset gambar dibuat sendiri (lihat aturan 8). Konstanta APP_TITLE = 'Empat Karakter Pertanian Aceh' (ubah di konfigurasi bila perlu).

PALET WARNA
- Hijau tua #1B4332 (header, banner, teks judul), hijau menengah #2D6A4F (garis tepi, tombol)
- Latar halaman hijau pucat #E9F0E1; kartu putih; kartu angka beige #D2CDB4 dengan teks hijau tua
- Emas #F4C430 (aksen teks kecil dan tombol Riset); sorotan kuning #FFE066 dengan teks gelap
- Subsektor: Pangan #FFC107, Horti #8BC34A, Kebun #1B4332, Ternak #B5714F, Ikan #14B8A6
- Klaster: 0 biru #2563EB, 1 oranye #F97316, 2 ungu #7C3AED, 3 merah #DC2626
- Jarak warna CIE76 antar 20 pasangan klaster-subsektor minimal 44,3 (ambang >= 30)
- Font sans-serif tegas (mis. Roboto atau Inter), judul besar tebal.

HALAMAN 1: 'Gambaran dan Klaster' (lebar acuan 1440 px)
1. HEADER (blok hijau tua bersudut membulat di kiri atas, sekitar 60% lebar): lambang bulat berbingkai emas berisi ikon tunas (SVG sendiri); baris kecil emas kapital 'DASHBOARD INTERAKTIF | SENSUS PERTANIAN {tahun}' (tahun dari `/api/metode`); judul putih besar APP_TITLE; subjudul putih '290 kecamatan, 4 karakter pertanian, 10 indikator'. Latar sisi kanan header: ilustrasi sawah sederhana buatan sendiri (gradien langit + bukit hijau SVG). Kanan atas: tombol 'Riset' emas di atas hijau tua, yang membuka tab 'Jelajah dan Bukti' pada bagian metode. Di sebelahnya tiga kotak placeholder berlabel 'Logo' (jangan pakai logo asli kecuali saya sediakan).
2. FILTER (dropdown putih, tepi dan bayangan hijau tua): 'Cari Kecamatan' (kotak cari dengan saran otomatis, di tengah atas), 'Kabupaten' dan 'Pilih Klaster' (kanan), 'Kategori Gurem Pangan' (di bawah tab kiri).
3. TAB: dua tombol putih bersudut membulat dengan garis bawah hijau: 'Gambaran dan Klaster' (aktif) dan 'Jelajah dan Bukti'.
4. KARTU ANGKA (4, sama lebar, beige): 'Kecamatan', 'Kabupaten', 'Rata-rata Petani Gurem' (persen, dua desimal), 'Usaha Tanaman Pangan'. Label kecil di atas, angka besar di bawah. Awal: 290, 23, 59,25%, 465.522.
5. ALUR METODE ANALISIS: judul berbentuk pil hijau tua di tengah garis atas kotak berbingkai hijau membulat; 5 langkah mendatar dengan lingkaran bernomor, ikon sederhana, judul tebal, dua baris keterangan, dipisah tanda panah. Isi (angka dibaca dari database): (1) Data ST2023: 290 kecamatan, 10 indikator; (2) CLR + PCA: reduksi dimensi, 3 komponen (variansi_pca, misal 78,9%); (3) Validasi: silhouette (misal 0,32); (4) K-Means: k = 4; (5) Hasil Klaster: 4 klaster kecamatan.
6. BARIS UTAMA, dua kolom (kira-kira 58% dan 42%):
   Kiri, kartu putih: judul 'Peta kecamatan: warna = klaster, ukuran = usaha' dan subteks 'Klik titik untuk memfilter'. Tipe peta: terang, tanpa label jalan.' Peta Leaflet dengan latar batas kecamatan dari data sendiri — GeoJSON `/api/batas` (seluruh kecamatan, dimuat sekali tanpa filter, isi koroplet lembut sesuai klaster kecamatan aktif dan abu terang untuk wilayah di luar filter, garis putih tipis, tanpa label, tidak interaktif, digambar di bawah titik), atribusi 'Batas wilayah: BIG, edisi Juni 2026 (disederhanakan)' wajib tampil pada kontrol atribusi, tinggi sekitar 360 px, terpusat pada Aceh. Tidak memakai tile eksternal; bila latar batas gagal dimuat, peta tetap tampil dengan titik di latar polos. Satu titik per kecamatan (latitude, longitude), warna sesuai klaster, radius sebanding akar total usaha. Klik titik = memilih kecamatan itu sebagai filter. Di bawah peta, legenda: 'Klaster' diikuti bulatan berwarna dan nama klaster. Nama dan deskripsi klaster: 0 'Lumbung Pangan' (sentra tanaman pangan), 1 'Pangan Campuran' (wilayah pangan campuran), 2 'Perkebunan Campuran' (perkebunan campuran), 3 'Perkebunan-Hortikultura Dataran Tinggi' (dataran tinggi). Di sisi kanan peta (dalam kartu yang sama): empat karakter, tiap baris berisi ikon bulat berwarna klaster, nama klaster berwarna, dan 'N kecamatan'. Ikon dipetakan menurut nomor klaster: 0 tunas/pangan, 1 traktor, 2 pohon kelapa, 3 gunung. Klik baris = filter klaster.
   Kanan, kartu putih: judul 'Apa yang diusahakan tiap klaster? (100%)'. Bar horizontal bertumpuk 100%, 4 baris (Klaster 0 sampai 3), segmen berwarna subsektor, label persen berformat koma di dalam segmen yang cukup lebar, legenda subsektor di atas, sumbu 0% sampai 100%. Keempat klaster selalu ditampilkan: grafik ini mengikuti filter lain (q/kabupaten/kategori gurem/kode) tetapi **tidak** disaring menurut klaster terpilih — baris klaster terpilih hanya disorot.
7. BARIS KEDUA, dua kartu: kiri 'Komposisi Klaster Kecamatan Menurut Kabupaten/Kota': bar horizontal bertumpuk jumlah kecamatan per klaster untuk 7 kabupaten dengan kecamatan terbanyak ditambah baris 'Lainnya', legenda klaster di atas. Kanan 'Subsektor yang paling dominan': donat persentase kecamatan menurut subsektor dominan, label persen di irisan besar, legenda di kanan.
8. BANNER 'TEMUAN UTAMA' (hijau tua, lebar penuh, sudut membulat): label emas kapital kecil; kalimat putih besar, nomor klaster dan angka disorot latar kuning. Template (dinamis): 'Pilih Klaster {n}: peta fokus ke {deskripsi} dan gurem pangan {turun|naik} jadi {x}%, {jauh di bawah|mendekati|jauh di atas} rata-rata {y}%.' Aturan: x = rata-rata persen gurem pangan klaster terpilih, y = rata-rata seluruh kecamatan; kata turun bila x < y, naik bila x > y; 'jauh' bila selisih >= 10 poin persen, selain itu 'mendekati'. {deskripsi} dari REF_CLUSTER.deskripsi. Bila tidak ada klaster dipilih: 'Pilih satu klaster untuk melihat temuan utamanya.'
9. FOOTER kecil (satu-satunya footer halaman): atribusi batas wilayah portal dan 'Sumber: BPS, Sensus Pertanian 2023 | Analisis: CLR + PCA + K-Means (k = {jumlah_cluster dari /api/metode}) | Disusun oleh {namaPenyusun}'. Nama penyusun diambil dari konfigurasi; nama penyusun tidak diulang.

INTERAKSI
- Filter global (kecamatan, kabupaten, klaster, kategori gurem) menyaring SEMUA komponen: kartu angka, peta, kedua bar, donat, dan banner. Klik titik peta memilih kecamatan. Tombol 'Atur ulang' mengosongkan semua filter. Kabupaten yang tidak punya kecamatan pada klaster terpilih tidak ditampilkan di bar komposisi.
- Filter disimpan di query string URL agar tautan dapat dibagikan.

HALAMAN 2: 'Jelajah dan Bukti' (halaman asli belum terlihat; ini rancangan sendiri)
(a) tabel kecamatan: kode, nama, kabupaten, klaster, total usaha, persen gurem pangan, kategori; ada pencarian, urut kolom, paginasi 20 baris, mengikuti filter global. Kolom Kode ditambahkan agar dua kecamatan bernama sama (mis. Sawang) tetap terbedakan lewat kabupaten dan kodenya. (b) kartu metrik model: algoritma, jumlah klaster, variansi PCA, silhouette, tanggal proses (dari PROSES_CLUSTER). (c) profil klaster: tabel komposisi usaha per subsektor dan rata-rata gurem pangan per klaster. (d) catatan metode dan keterbatasan (teks statis): struktur klaster lemah sampai sedang, data indikator 2023 sedangkan batas wilayah edisi 2026, nama klaster adalah usulan.

RESPONSIF DAN AKSESIBILITAS
- >= 1024 px: tata letak di atas. 640 sampai 1024 px: kolom ditumpuk. < 640 px: filter bertumpuk, peta 320 px, grafik lebar penuh.
- Kontras teks memadai, dropdown berlabel, grafik punya teks alternatif, seluruh kontrol dapat dioperasikan dengan keyboard.
- Tampilkan status memuat dan status galat yang jelas pada tiap komponen.

PORTAL
Peta rute:
- `/` — halaman portal (beranda).
- `/layanan` — daftar layanan.
- `/layanan/pertanian` — dashboard 'Empat Karakter Pertanian Aceh' (Halaman 1 dan Halaman 2 pada spesifikasi ini).
- `/panduan` — panduan penggunaan dashboard, arti klaster & gurem, alur ML, dan alur admin.
- `*` — halaman 404 untuk rute yang tidak dikenal.
Alihan: `/?tab=...` dialihkan ke `/layanan/pertanian?tab=...` (parameter `tab` dipertahankan).

ADMIN
Peta rute:
- `/admin/masuk` — halaman masuk admin.
- `/admin` — halaman utama admin.
- `/admin/impor` — halaman impor data.
- `/admin/klaster` — halaman pengelolaan klaster.
Tautan 'Admin' muncul di navigasi atas portal (sejajar Beranda dan Layanan), bukan di footer.

