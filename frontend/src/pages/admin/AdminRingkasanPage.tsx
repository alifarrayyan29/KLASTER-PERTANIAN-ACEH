import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  daftarProsesKlaster,
  pesanGalatAdmin,
  riwayatImpor,
  type ProsesClusterRingkas,
  type RiwayatImpor,
} from "../../admin/api";
import { formatWaktuId } from "../../admin/format";
import { kelasStatus, labelStatus } from "../../admin/status";
import { formatAngkaId, formatDesimalId } from "../../lib/format";

const URUTAN_STATUS = ["berjalan", "selesai", "gagal", "terbit", "draft"];

export default function AdminRingkasanPage() {
  const [proses, setProses] = useState<ProsesClusterRingkas[] | null>(null);
  const [riwayat, setRiwayat] = useState<RiwayatImpor[] | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [ulang, setUlang] = useState(0);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setMemuat(true);
    setGalat(null);
    Promise.all([
      daftarProsesKlaster(controller.signal),
      riwayatImpor(controller.signal),
    ])
      .then(([daftarProses, daftarRiwayat]) => {
        if (!aktif) return;
        setProses(daftarProses);
        setRiwayat(daftarRiwayat);
      })
      .catch((error: unknown) => {
        if (!aktif) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setGalat(pesanGalatAdmin(error));
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [ulang]);

  // Server sudah mengurutkan proses terbaru lebih dahulu; ambil satu per status.
  const terbaruPerStatus = new Map<string, ProsesClusterRingkas>();
  for (const item of proses ?? []) {
    if (!terbaruPerStatus.has(item.status)) {
      terbaruPerStatus.set(item.status, item);
    }
  }
  const statusTersedia = Array.from(terbaruPerStatus.keys()).sort((a, b) => {
    const ia = URUTAN_STATUS.indexOf(a);
    const ib = URUTAN_STATUS.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const imporTerakhir = riwayat && riwayat.length > 0 ? riwayat[0] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-hijauTua">Ringkasan Admin</h1>
          <p className="mt-1 text-sm text-hijauMenengah">
            Status proses klaster terbaru per status dan impor data terakhir.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUlang((n) => n + 1)}
          className="rounded-lg border-2 border-hijauMenengah px-4 py-2 text-sm font-bold text-hijauTua transition hover:bg-latarPucat focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
        >
          Muat ulang
        </button>
      </div>

      {galat && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {galat}{" "}
          <button
            type="button"
            onClick={() => setUlang((n) => n + 1)}
            className="font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Coba lagi
          </button>
        </div>
      )}

      <section aria-labelledby="judul-proses-terbaru" className="space-y-3">
        <h2 id="judul-proses-terbaru" className="text-lg font-extrabold text-hijauTua">
          Proses klaster terbaru per status
        </h2>
        {memuat && proses === null ? (
          <p role="status" className="rounded-2xl bg-white p-4 text-sm text-hijauMenengah">
            Memuat proses klaster…
          </p>
        ) : statusTersedia.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-hijauMenengah">
            Belum ada proses klaster.{" "}
            <Link
              to="/admin/klaster"
              className="font-bold text-hijauTua underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Buka halaman Klaster
            </Link>
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {statusTersedia.map((status) => {
              const item = terbaruPerStatus.get(status)!;
              return (
                <article
                  key={status}
                  className="rounded-2xl border border-hijauMenengah/15 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${kelasStatus(item.status)}`}
                    >
                      {labelStatus(item.status)}
                    </span>
                    <span className="text-xs text-hijauMenengah">
                      Tahun {item.tahun}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-hijauTua">
                    Proses #{item.id_proses} · {formatAngkaId(item.jumlah_cluster)} klaster
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-hijauMenengah">Variansi PCA</dt>
                      <dd className="font-bold">
                        {formatDesimalId(item.variansi_pca * 100, 2)}%
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-hijauMenengah">Silhouette</dt>
                      <dd className="font-bold">
                        {formatDesimalId(item.silhouette, 3)}
                      </dd>
                    </div>
                  </dl>
                  {item.status === "gagal" && item.pesan_galat && (
                    <p className="mt-3 rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-900">
                      {item.pesan_galat}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-hijauMenengah">
                    {formatWaktuId(item.tanggal_proses)}
                  </p>
                  <Link
                    to={`/admin/klaster/${item.id_proses}`}
                    className="mt-3 inline-block text-sm font-bold text-hijauMenengah underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                  >
                    Lihat rincian
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="judul-impor-terakhir"
        className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="judul-impor-terakhir" className="text-lg font-extrabold text-hijauTua">
            Impor terakhir
          </h2>
          <Link
            to="/admin/impor"
            className="text-sm font-bold text-hijauMenengah underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Buka halaman Impor Data
          </Link>
        </div>
        {memuat && riwayat === null ? (
          <p role="status" className="mt-3 text-sm text-hijauMenengah">
            Memuat riwayat impor…
          </p>
        ) : imporTerakhir ? (
          <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Berkas
              </dt>
              <dd className="mt-0.5 font-bold text-hijauTua">{imporTerakhir.berkas}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Tahun
              </dt>
              <dd className="mt-0.5 font-bold text-hijauTua">{imporTerakhir.tahun}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Jumlah baris
              </dt>
              <dd className="mt-0.5 font-bold text-hijauTua">
                {formatAngkaId(imporTerakhir.jumlah_baris)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Sumber data
              </dt>
              <dd className="mt-0.5 font-bold text-hijauTua">
                #{imporTerakhir.id_sumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Pengguna
              </dt>
              <dd className="mt-0.5 font-bold text-hijauTua">{imporTerakhir.pengguna}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Waktu
              </dt>
              <dd className="mt-0.5 font-bold text-hijauTua">
                {formatWaktuId(imporTerakhir.waktu)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-hijauMenengah">Belum ada impor data.</p>
        )}
      </section>
    </div>
  );
}
