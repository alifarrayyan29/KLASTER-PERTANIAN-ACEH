import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getMetode,
  getProfilKlaster,
  type Metode,
  type ProfilKlaster,
} from "../api";
import { config } from "../config";
import {
  URUTAN_SUBSEKTOR,
  WARNA_KLASTER,
  WARNA_KLASTER_DEFAULT,
  WARNA_SUBSEKTOR,
} from "../constants";
import { formatAngkaId, formatDesimalId } from "../lib/format";
import { FILTER_AWAL } from "../lib/filters";

const DESKRIPSI_SUBSEKTOR: Record<string, string> = {
  "Tanaman Pangan":
    "Usaha budi daya komoditas pangan pokok seperti padi dan palawija.",
  Hortikultura:
    "Usaha budi daya sayuran, buah-buahan, tanaman hias, dan biofarmaka.",
  Perkebunan:
    "Usaha tanaman perkebunan semusim maupun tahunan (kelapa sawit, kopi, kakao, karet, dan lainnya).",
  Peternakan:
    "Usaha pemeliharaan ternak besar, ternak kecil, dan unggas.",
  Perikanan:
    "Usaha penangkapan ikan di perairan umum/laut maupun budi daya perikanan.",
};

const LANGKAH_DASHBOARD = [
  {
    judul: "1. Gunakan Filter Global",
    isi: "Gunakan Cari Kecamatan (mendukung kecamatan bernama sama lewat saran kabupaten), Kabupaten, Pilih Klaster, dan Kategori Gurem Pangan. Seluruh kartu angka, peta, grafik, tabel, dan banner temuan akan tersaring serentak serta tersimpan di URL agar tautan bisa dibagikan.",
  },
  {
    judul: "2. Baca Peta & Daftar Karakter",
    isi: "Warna titik menunjukkan klaster kecamatan dan ukuran titik sebanding dengan akar total usaha. Arahkan kursor untuk ringkasan cepat, atau klik titik/daftar karakter di kanan peta untuk memfilter satu kecamatan atau klaster. Tombol Atur ulang mengembalikan tampilan ke seluruh wilayah.",
  },
  {
    judul: "3. Pahami Grafik Komposisi & Donat",
    isi: "Grafik batang bertumpuk 100% memakai warna subsektor (bukan warna klaster) untuk membandingkan bauran usaha tiap klaster. Grafik kabupaten menampilkan 7 kabupaten dengan kecamatan terbanyak + Lainnya. Arahkan kursor ke irisan donat untuk melihat jumlah kecamatan dan penjelasan subsektor dominan.",
  },
  {
    judul: "4. Buka Tab Jelajah dan Bukti",
    isi: "Tab Jelajah dan Bukti (atau tombol Riset di header) memuat tabel kecamatan per halaman lengkap dengan kolom Kode 7 digit, pencarian lokal, pengurutan kolom, tombol Unduh CSV, serta kartu Metrik Model dan Profil Tiap Klaster.",
  },
];

const LANGKAH_ML = [
  {
    nomor: "1",
    judul: "Pengumpulan & Validasi Data",
    ringkas:
      "Data dasar berasal dari Sensus Pertanian 2023 (BPS) dan geometri batas kecamatan BIG (data/raw/). Untuk pembaruan tahun berikutnya, pengelola mengunggah CSV UTF-8 via panel admin dengan pengecekan kode wilayah 7 digit sebagai teks dan aturan jumlah_gurem <= jumlah_usaha.",
  },
  {
    nomor: "2",
    judul: "10 Fitur & Pra-pemrosesan CLR",
    ringkas:
      "Setiap kecamatan diwakili 10 indikator (5 jumlah usaha + 5 jumlah usaha gurem per subsektor). Nilai mentah ditambah pseudocount 0,5 agar aman terhadap nilai nol, dinormalisasi menjadi proporsi per kecamatan, lalu ditransformasikan dengan Centered Log-Ratio (CLR).",
  },
  {
    nomor: "3",
    judul: "Reduksi Dimensi PCA (3 Komponen)",
    ringkas:
      "Principal Component Analysis (PCA) dengan 3 komponen dijalankan langsung pada matriks CLR tanpa StandardScaler untuk meringkas pola komposisi utama antar-kecamatan.",
  },
  {
    nomor: "4",
    judul: "Pengelompokan K-Means",
    ringkas:
      "Algoritma K-Means (bawaan k = 4, n_init = 50, random_state = 42) mengelompokkan skor PCA. Nomor klaster diurutkan secara deterministik menurut rata-rata persen usaha tanaman pangan menurun. Karena bersifat Unsupervised Learning, seluruh kecamatan dianalisis utuh tanpa pemisahan train/test.",
  },
  {
    nomor: "5",
    judul: "Evaluasi, Pelabelan & Publikasi",
    ringkas:
      "Kualitas model dievaluasi dengan variansi dijelaskan PCA dan Silhouette Score. Label karakter (mis. Lumbung Pangan) diberikan sesudah klaster terbentuk sebagai usulan penamaan agar mudah dibaca. Hasil baru hanya tampil di dashboard publik setelah diterbitkan admin.",
  },
];

const LANGKAH_ADMIN = [
  {
    langkah: "1. Masuk Panel Admin (/admin/masuk)",
    rincian:
      "Masuk memakai akun admin yang dibuat lewat terminal (sandi di-hash Argon2id). Sesi memakai token JWT berumur 15 menit (disimpan di sessionStorage, bukan localStorage) dan dibatasi 5 percobaan gagal per 5 menit.",
  },
  {
    langkah: "2. Unduh Template & Validasi CSV (/admin/impor)",
    rincian:
      "Unduh template kosong/contoh serta daftar kode wilayah 7 digit. Unggah CSV UTF-8 pemisah koma (maksimal 10 MB), lalu tekan Pratinjau untuk memeriksa 10 baris pertama dan menyorot baris/kolom yang bermasalah tanpa menulis ke database.",
  },
  {
    langkah: "3. Pilih Sumber Data & Komit (/admin/impor)",
    rincian:
      "Pilih sumber data yang ada atau buat sumber baru, pilih mode Tolak (aman untuk tahun baru) atau Timpa (ditolak otomatis bila tahun sudah punya klaster terbit), lalu tekan Komit. Semua baris disimpan dalam satu transaksi atomik.",
  },
  {
    langkah: "4. Latih Ulang, Sunting Label & Terbitkan (/admin/klaster)",
    rincian:
      "Pilih tahun data dan jumlah klaster (2–8) untuk menjalankan pipeline CLR + PCA + K-Means di server. Periksa metrik Silhouette/PCA serta sebaran klaster, sunting nama/deskripsi klaster bila perlu, lalu tekan Terbitkan agar tampil ke publik (hanya satu proses terbit per tahun).",
  },
];

export default function PanduanPage() {
  const [profil, setProfil] = useState<ProfilKlaster[]>([]);
  const [metode, setMetode] = useState<Metode | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    Promise.all([
      getProfilKlaster(FILTER_AWAL, controller.signal),
      getMetode(controller.signal),
    ])
      .then(([dataProfil, dataMetode]) => {
        if (!aktif) return;
        setProfil(dataProfil);
        setMetode(dataMetode);
        setGalat(null);
      })
      .catch((error: unknown) => {
        if (!aktif || controller.signal.aborted) return;
        setGalat(
          error instanceof Error
            ? error.message
            : "Data klaster dari server belum dapat dimuat.",
        );
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });

    return () => {
      aktif = false;
      controller.abort();
    };
  }, []);

  const rendahMax = formatDesimalId(config.ambangGuremPangan.rendahMax, 1);
  const sedangMax = formatDesimalId(config.ambangGuremPangan.sedangMax, 1);

  return (
    <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-8 lg:px-8">
      <section className="rounded-3xl bg-hijauTua p-6 text-white shadow-lg sm:p-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emas">
              Dokumentasi Pengguna &amp; Metodologi
            </p>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">
              Panduan Portal &amp; Dashboard Pertanian Aceh
            </h1>
            <p className="mt-3 text-base leading-relaxed text-white/90">
              Panduan ringkas cara membaca peta, grafik, dan filter pada{" "}
              <span className="font-semibold text-white">{config.appTitle}</span>
              , arti karakter klaster dan petani gurem, alur pengolahan data &amp;
              Machine Learning, hingga tata cara pembaruan data oleh admin.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/layanan/pertanian"
              className="rounded-xl bg-emas px-4 py-2.5 text-sm font-extrabold text-hijauTua shadow transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Buka Dashboard
            </Link>
            <Link
              to="/admin/masuk"
              className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
            >
              Masuk Admin
            </Link>
          </div>
        </div>

        <nav
          aria-label="Daftar isi panduan"
          className="mt-6 flex flex-wrap gap-2 border-t border-white/15 pt-4 text-xs font-bold sm:text-sm"
        >
          <a
            href="#cara-pakai"
            className="rounded-lg bg-white/10 px-3 py-1.5 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            1. Cara Pakai Dashboard
          </a>
          <a
            href="#klaster-istilah"
            className="rounded-lg bg-white/10 px-3 py-1.5 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            2. Klaster, Gurem &amp; Subsektor
          </a>
          <a
            href="#alur-ml"
            className="rounded-lg bg-white/10 px-3 py-1.5 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            3. Alur Data &amp; Machine Learning
          </a>
          <a
            href="#panduan-admin"
            className="rounded-lg bg-white/10 px-3 py-1.5 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            4. Panduan Alur Admin
          </a>
        </nav>
      </section>

      <section
        id="cara-pakai"
        aria-labelledby="judul-cara-pakai"
        className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-8"
      >
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
          Bagian 1 • Pengguna Publik
        </p>
        <h2
          id="judul-cara-pakai"
          className="mt-1 text-2xl font-extrabold text-hijauTua"
        >
          Cara Memakai Filter, Peta, Grafik, dan Tabel Dashboard
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {LANGKAH_DASHBOARD.map((butir) => (
            <article
              key={butir.judul}
              className="rounded-2xl border border-hijauMenengah/15 bg-latarPucat/45 p-5"
            >
              <h3 className="text-base font-extrabold text-hijauTua">
                {butir.judul}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-hijauMenengah">
                {butir.isi}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="klaster-istilah"
        aria-labelledby="judul-klaster-istilah"
        className="space-y-6 rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-8"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
            Bagian 2 • Interpretasi Hasil
          </p>
          <h2
            id="judul-klaster-istilah"
            className="mt-1 text-2xl font-extrabold text-hijauTua"
          >
            Arti Klaster, Kategori Gurem, dan Subsektor Usaha
          </h2>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold text-hijauTua">
              Karakter Klaster Pertanian{metode?.tahun ? ` (${metode.tahun})` : ""}
            </h3>
            <span className="rounded-full bg-latarPucat px-3 py-1 text-xs font-semibold text-hijauMenengah">
              Nama klaster adalah usulan interpretasi peneliti, bukan label resmi BPS
            </span>
          </div>

          {memuat ? (
            <p role="status" className="text-sm text-hijauMenengah">
              Memuat daftar klaster terbit…
            </p>
          ) : galat ? (
            <p
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              {galat} Buka dashboard secara langsung saat backend aktif untuk melihat
              profil klaster terbaru.
            </p>
          ) : profil.length === 0 ? (
            <p className="text-sm text-hijauMenengah">
              Belum ada proses klaster berstatus terbit.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {profil.map((item) => {
                const warna =
                  WARNA_KLASTER[item.nomor_cluster] ?? WARNA_KLASTER_DEFAULT;
                return (
                  <article
                    key={item.nomor_cluster}
                    className="rounded-2xl border border-hijauMenengah/15 bg-latarPucat/35 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full"
                          style={{ backgroundColor: warna }}
                          aria-hidden="true"
                        />
                        <h4 className="font-extrabold text-hijauTua">
                          Klaster {item.nomor_cluster} — {item.nama_cluster}
                        </h4>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-hijauTua shadow-sm">
                        {formatAngkaId(item.jumlah_kecamatan)} kec.
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-hijauMenengah">
                      Fokus wilayah: <span className="font-semibold text-hijauTua">{item.deskripsi}</span>
                      {item.rata_rata_persen_gurem_pangan !== undefined
                        ? ` • Rata-rata gurem pangan ${formatDesimalId(item.rata_rata_persen_gurem_pangan, 2)}%`
                        : ""}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-hijauMenengah/15 bg-beige/55 p-5">
            <h3 className="text-base font-extrabold text-hijauTua">
              Kategori Petani Gurem Pangan
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-hijauMenengah">
              <strong className="text-hijauTua">Persen gurem pangan</strong>{" "}
              dihitung per kecamatan dengan rumus{" "}
              <code className="rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-hijauTua">
                (jumlah_gurem / jumlah_usaha Tanaman Pangan) × 100
              </code>{" "}
              (bernilai 0 bila usaha tanaman pangan nol). Nilai tersebut
              dikelompokkan menjadi tiga kategori:
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-hijauTua">
              <li>
                • <strong>Rendah:</strong> ≤ {rendahMax}%
              </li>
              <li>
                • <strong>Sedang:</strong> &gt; {rendahMax}% sampai {sedangMax}%
              </li>
              <li>
                • <strong>Tinggi:</strong> &gt; {sedangMax}%
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-hijauMenengah/15 bg-latarPucat/40 p-5">
            <h3 className="text-base font-extrabold text-hijauTua">
              Lima Subsektor Pertanian &amp; Subsektor Dominan
            </h3>
            <p className="mt-2 text-sm text-hijauMenengah">
              <strong className="text-hijauTua">Subsektor dominan</strong> adalah
              subsektor dengan jumlah usaha paling besar pada suatu kecamatan:
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {URUTAN_SUBSEKTOR.map((nama) => (
                <li key={nama} className="flex items-start gap-2.5 text-hijauTua">
                  <span
                    className="mt-1.5 h-3 w-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: WARNA_SUBSEKTOR[nama] }}
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{nama}:</strong> {DESKRIPSI_SUBSEKTOR[nama]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section
        id="alur-ml"
        aria-labelledby="judul-alur-ml"
        className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
              Bagian 3 • Metodologi Analitik
            </p>
            <h2
              id="judul-alur-ml"
              className="mt-1 text-2xl font-extrabold text-hijauTua"
            >
              Alur Pengolahan Data &amp; Machine Learning
            </h2>
          </div>
          {metode && metode.variansi_pca !== null && metode.silhouette !== null && (
            <div className="flex flex-wrap gap-2 text-xs font-bold text-hijauTua">
              <span className="rounded-full bg-latarPucat px-3 py-1">
                Variansi PCA: {formatDesimalId(metode.variansi_pca, 3)}
              </span>
              <span className="rounded-full bg-latarPucat px-3 py-1">
                Silhouette: {formatDesimalId(metode.silhouette, 3)}
              </span>
              <span className="rounded-full bg-latarPucat px-3 py-1">
                k = {metode.jumlah_cluster} klaster
              </span>
            </div>
          )}
        </div>

        <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
          {LANGKAH_ML.map((tahap) => (
            <li
              key={tahap.nomor}
              className="flex flex-col rounded-2xl border border-hijauMenengah/15 bg-latarPucat/40 p-4"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-hijauTua text-xs font-extrabold text-emas">
                {tahap.nomor}
              </span>
              <h3 className="mt-3 text-sm font-extrabold text-hijauTua">
                {tahap.judul}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-hijauMenengah">
                {tahap.ringkas}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-5 rounded-2xl border border-hijauMenengah/20 bg-beige/45 p-4 text-sm text-hijauTua">
          <strong>Catatan keterbatasan:</strong> Batas wilayah menggunakan
          edisi Juni 2026 sedangkan indikator usaha tani merupakan data sensus
          tahun berjalan ({metode?.tahun ?? 2023}); nilai Silhouette menunjukkan
          struktur klaster lemah hingga sedang sehingga batas antarkarakter
          bersifat gradasi, bukan pemisah mutlak di lapangan.
        </div>
      </section>

      <section
        id="panduan-admin"
        aria-labelledby="judul-panduan-admin"
        className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
              Bagian 4 • Pengelola Data
            </p>
            <h2
              id="judul-panduan-admin"
              className="mt-1 text-2xl font-extrabold text-hijauTua"
            >
              Panduan Alur Admin (Impor, Klasterisasi &amp; Penerbitan)
            </h2>
          </div>
          <Link
            to="/admin/masuk"
            className="rounded-xl bg-hijauTua px-4 py-2 text-sm font-bold text-white transition hover:bg-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Buka Panel Admin →
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {LANGKAH_ADMIN.map((item) => (
            <article
              key={item.langkah}
              className="rounded-2xl border border-hijauMenengah/15 bg-latarPucat/35 p-5"
            >
              <h3 className="text-base font-extrabold text-hijauTua">
                {item.langkah}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-hijauMenengah">
                {item.rincian}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

