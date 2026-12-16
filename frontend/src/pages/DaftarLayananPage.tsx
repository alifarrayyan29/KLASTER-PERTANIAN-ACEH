import { Link } from "react-router-dom";

export interface Layanan {
  id: string;
  nama: string;
  deskripsi: string;
  status: "aktif" | "segera";
  alamat?: string;
}

export const daftarLayanan: Layanan[] = [
  {
    id: "dashboard-usaha-pertanian",
    nama: "Dashboard Usaha Pertanian",
    deskripsi:
      "Pengelompokan 290 kecamatan di 23 kabupaten/kota Aceh ke dalam 4 klaster karakter pertanian beserta tabel kecamatan dan bukti model.",
    status: "aktif",
    alamat: "/layanan/pertanian",
  },
  {
    id: "peta-tematik-komoditas",
    nama: "Peta Tematik Komoditas",
    deskripsi: "Sebaran spasial komoditas pertanian per kecamatan.",
    status: "segera",
  },
  {
    id: "unduhan-data-statistik",
    nama: "Unduhan Data Statistik",
    deskripsi: "Berkas data dan tabel statistik pertanian yang siap diunduh.",
    status: "segera",
  },
];

export default function DaftarLayananPage() {
  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold text-hijauTua">Daftar Layanan</h1>
        <p className="mt-2 max-w-2xl text-hijauMenengah">
          Pilih layanan yang tersedia. Layanan lain sedang disiapkan dan akan
          tersedia pada tahap berikutnya.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {daftarLayanan.map((layanan) =>
          layanan.status === "aktif" && layanan.alamat ? (
            <Link
              key={layanan.id}
              to={layanan.alamat}
              aria-label={layanan.nama}
              className="group flex flex-col rounded-3xl border-2 border-hijauMenengah/20 bg-white p-6 shadow-sm transition hover:border-hijauMenengah hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              <span className="inline-flex w-fit rounded-full bg-hijauTua px-3 py-1 text-xs font-bold uppercase tracking-wide text-emas">
                Tersedia
              </span>
              <h2 className="mt-4 text-xl font-extrabold text-hijauTua group-hover:text-hijauMenengah">
                {layanan.nama}
              </h2>
              <p className="mt-2 flex-1 text-sm text-hijauMenengah">
                {layanan.deskripsi}
              </p>
              <span className="mt-5 font-bold text-hijauMenengah">
                Buka layanan →
              </span>
            </Link>
          ) : (
            <article
              key={layanan.id}
              aria-disabled="true"
              className="flex cursor-not-allowed flex-col rounded-3xl border border-dashed border-hijauMenengah/30 bg-white/60 p-6 text-hijauMenengah/80"
            >
              <span className="inline-flex w-fit rounded-full bg-beige px-3 py-1 text-xs font-bold uppercase tracking-wide text-hijauTua">
                Segera hadir
              </span>
              <h2 className="mt-4 text-xl font-extrabold">{layanan.nama}</h2>
              <p className="mt-2 flex-1 text-sm">{layanan.deskripsi}</p>
            </article>
          ),
        )}
      </div>
    </main>
  );
}
