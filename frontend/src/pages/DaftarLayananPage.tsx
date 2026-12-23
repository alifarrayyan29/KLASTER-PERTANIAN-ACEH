import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getMetode,
  getRingkasan,
  getTahun,
  type InfoTahun,
  type Metode,
  type Ringkasan,
} from "../api";
import ErrorBox from "../components/ErrorBox";
import { FILTER_AWAL } from "../lib/filters";
import { formatAngkaId } from "../lib/format";

export interface Layanan {
  id: string;
  nama: string;
  deskripsi: string;
  status: "aktif" | "segera";
  alamat?: string;
}

export const daftarLayanan: Layanan[] = [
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

function layananDashboard(
  tahun: number,
  ringkasan: Ringkasan,
  metode: Metode,
): Layanan {
  return {
    id: `dashboard-usaha-pertanian-${tahun}`,
    nama: `Dashboard Usaha Pertanian ${tahun}`,
    deskripsi: `Pengelompokan ${formatAngkaId(
      ringkasan.jumlah_kecamatan,
    )} kecamatan di ${formatAngkaId(
      ringkasan.jumlah_kabupaten,
    )} kabupaten/kota Aceh ke dalam ${formatAngkaId(
      metode.jumlah_cluster,
    )} klaster karakter pertanian tahun ${tahun} beserta tabel kecamatan dan bukti model.`,
    status: "aktif",
    alamat: `/layanan/pertanian?tahun=${tahun}`,
  };
}

export default function DaftarLayananPage() {
  const [layananAktif, setLayananAktif] = useState<Layanan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [muatUlang, setMuatUlang] = useState(0);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setLoading(true);
    getTahun(controller.signal)
      .then(async (data: InfoTahun) => {
        if (!aktif) return;
        const tahunTersedia = [...data.daftar_tahun].sort((a, b) => b - a);
        const daftar = await Promise.all(
          tahunTersedia.map(async (tahun) => {
            const [ringkasan, metode] = await Promise.all([
              getRingkasan(FILTER_AWAL, controller.signal, tahun),
              getMetode(controller.signal, tahun),
            ]);
            return layananDashboard(tahun, ringkasan, metode);
          }),
        );
        if (aktif) {
          setLayananAktif(daftar);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (aktif && !controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar layanan.",
          );
        }
      })
      .finally(() => {
        if (aktif) setLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [muatUlang]);

  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold text-hijauTua">Daftar Layanan</h1>
        <p className="mt-2 max-w-2xl text-hijauMenengah">
          Pilih layanan yang tersedia. Layanan lain sedang disiapkan dan akan
          tersedia pada tahap berikutnya.
        </p>
      </div>

      {error && (
        <ErrorBox
          message={error}
          onRetry={() => setMuatUlang((n) => n + 1)}
        />
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading && (
          <p
            role="status"
            className="rounded-3xl border border-hijauMenengah/20 bg-white p-6 text-sm text-hijauMenengah shadow-sm"
          >
            Memuat daftar tahun terbit…
          </p>
        )}

        {!loading && !error && layananAktif.length === 0 && (
          <p className="rounded-3xl border border-dashed border-hijauMenengah/30 bg-white/60 p-6 text-sm text-hijauMenengah">
            Belum ada dashboard usaha pertanian yang berstatus terbit.
          </p>
        )}

        {[...layananAktif, ...daftarLayanan].map((layanan) =>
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
