import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

import { getRingkasan, type Ringkasan } from "../api";
import { config } from "../config";
import { FILTER_AWAL } from "../lib/filters";
import { formatAngkaId, formatPersenId } from "../lib/format";

function SorotanRingkasan() {
  const [ringkasan, setRingkasan] = useState<Ringkasan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    getRingkasan(FILTER_AWAL, controller.signal)
      .then((data) => {
        if (aktif) {
          setRingkasan(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (aktif) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat ringkasan.",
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
  }, []);

  return (
    <section
      aria-labelledby="judul-sorotan"
      className="rounded-3xl bg-white p-6 shadow-sm"
    >
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
        Sorotan
      </p>
      <h2
        id="judul-sorotan"
        className="mt-1 text-2xl font-extrabold text-hijauTua"
      >
        Sekilas Sensus Pertanian 2023
      </h2>
      {loading ? (
        <p role="status" className="mt-4 text-hijauMenengah">
          Memuat ringkasan…
        </p>
      ) : error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : ringkasan ? (
        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-beige p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Kecamatan
            </dt>
            <dd className="mt-1 text-3xl font-extrabold text-hijauTua">
              {formatAngkaId(ringkasan.jumlah_kecamatan)}
            </dd>
          </div>
          <div className="rounded-2xl bg-beige p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Kabupaten/Kota
            </dt>
            <dd className="mt-1 text-3xl font-extrabold text-hijauTua">
              {formatAngkaId(ringkasan.jumlah_kabupaten)}
            </dd>
          </div>
          <div className="rounded-2xl bg-beige p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Rata-rata Petani Gurem
            </dt>
            <dd className="mt-1 text-3xl font-extrabold text-hijauTua">
              {formatPersenId(ringkasan.rata_rata_persen_gurem_pangan)}
            </dd>
          </div>
          <div className="rounded-2xl bg-beige p-4">
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Usaha Tanaman Pangan
            </dt>
            <dd className="mt-1 text-3xl font-extrabold text-hijauTua">
              {formatAngkaId(ringkasan.total_usaha_tanaman_pangan)}
            </dd>
          </div>
        </dl>
      ) : null}
    </section>
  );
}

export default function BerandaPage() {
  const location = useLocation();

  // Tautan lama `/?tab=...` dialihkan ke dashboard dengan query string utuh.
  if (new URLSearchParams(location.search).has("tab")) {
    return (
      <Navigate
        to={{ pathname: "/layanan/pertanian", search: location.search }}
        replace
      />
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 lg:px-8">
      <section className="overflow-hidden rounded-3xl bg-hijauTua px-6 py-10 text-white shadow-lg sm:px-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emas">
          Portal Layanan
        </p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">
          {config.portalNama}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-white/90 sm:text-lg">
          {config.portalDeskripsi}
        </p>
        <Link
          to="/layanan"
          className="mt-6 inline-flex items-center rounded-lg bg-emas px-5 py-2.5 font-bold text-hijauTua shadow transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Lihat layanan
        </Link>
      </section>

      <SorotanRingkasan />
    </main>
  );
}
