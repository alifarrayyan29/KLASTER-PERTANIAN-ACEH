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

function aksenKartuStatus(status: string): string {
  switch (status) {
    case "terbit":
      return "border-l-hijauTua";
    case "selesai":
      return "border-l-emerald-500";
    case "berjalan":
      return "border-l-blue-500";
    case "gagal":
      return "border-l-red-600";
    default:
      return "border-l-beige";
  }
}

function IkonKpi({ jenis }: { jenis: "proses" | "terbit" | "siap" | "impor" }) {
  const props = {
    viewBox: "0 0 24 24",
    className: "h-5 w-5 text-hijauTua",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (jenis === "proses") {
    return (
      <svg {...props}>
        <circle cx="8" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.5" />
        <circle cx="12" cy="17" r="3" />
      </svg>
    );
  }
  if (jenis === "terbit") {
    return (
      <svg {...props}>
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  }
  if (jenis === "siap") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z" />
    </svg>
  );
}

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
  const prosesTerbit = (proses ?? []).filter((p) => p.status === "terbit");
  const terbitTerbaru = prosesTerbit[0] ?? null;
  const siapAtauJalan = (proses ?? []).filter(
    (p) => p.status === "berjalan" || p.status === "selesai",
  ).length;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-hijauTua to-hijauMenengah p-6 text-white shadow-md">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emas">
            Ikhtisar Operasional
          </p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            Ringkasan Admin
          </h1>
          <p className="mt-1 text-sm text-white/85">
            Status proses klaster terbaru per status dan impor data terakhir.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/impor"
            className="rounded-xl bg-emas px-4 py-2 text-sm font-bold text-hijauTua shadow-sm transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            + Impor CSV
          </Link>
          <Link
            to="/admin/klaster"
            className="rounded-xl border border-white/35 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            Kelola Klaster
          </Link>
          <button
            type="button"
            onClick={() => setUlang((n) => n + 1)}
            className="rounded-xl border border-white/35 px-3.5 py-2 text-sm font-bold text-white/95 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            Muat ulang
          </button>
        </div>
      </section>

      {galat && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-sm"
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

      <section aria-label="Ringkasan metrik admin" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Total Proses Klaster
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-latarPucat">
              <IkonKpi jenis="proses" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-hijauTua">
            {proses === null ? "—" : formatAngkaId(proses.length)}
          </p>
          <p className="mt-1 text-xs text-hijauMenengah">
            {proses === null
              ? "Memuat data…"
              : `${formatAngkaId(prosesTerbit.length)} proses berstatus terbit`}
          </p>
        </div>

        <div className="rounded-2xl border border-hijauMenengah/15 bg-gradient-to-br from-beige to-beige/70 p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Tahun Terbit Aktif
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/80">
              <IkonKpi jenis="terbit" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-hijauTua">
            {terbitTerbaru ? terbitTerbaru.tahun : "—"}
          </p>
          <p className="mt-1 text-xs text-hijauMenengah">
            {terbitTerbaru
              ? `PCA ${formatDesimalId(terbitTerbaru.variansi_pca * 100, 1)}% · Sil. ${formatDesimalId(terbitTerbaru.silhouette, 3)}`
              : "Belum ada proses terbit"}
          </p>
        </div>

        <div className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Menunggu / Berjalan
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-latarPucat">
              <IkonKpi jenis="siap" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-hijauTua">
            {proses === null ? "—" : formatAngkaId(siapAtauJalan)}
          </p>
          <p className="mt-1 text-xs text-hijauMenengah">
            Proses selesai siap tinjau atau sedang berjalan
          </p>
        </div>

        <div className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
              Riwayat Impor CSV
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-latarPucat">
              <IkonKpi jenis="impor" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-hijauTua">
            {riwayat === null ? "—" : formatAngkaId(riwayat.length)}
          </p>
          <p className="mt-1 text-xs text-hijauMenengah">
            {imporTerakhir
              ? `Terakhir tahun ${imporTerakhir.tahun}`
              : "Belum ada impor tambahan"}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="judul-proses-terbaru"
          className="space-y-3 lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2
              id="judul-proses-terbaru"
              className="text-lg font-extrabold text-hijauTua"
            >
              Proses klaster terbaru per status
            </h2>
            <Link
              to="/admin/klaster"
              className="text-xs font-bold text-hijauMenengah hover:text-hijauTua hover:underline"
            >
              Semua proses →
            </Link>
          </div>

          {memuat && proses === null ? (
            <p role="status" className="rounded-2xl bg-white p-5 text-sm text-hijauMenengah shadow-sm">
              Memuat proses klaster…
            </p>
          ) : statusTersedia.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-hijauMenengah/30 bg-white p-6 text-sm text-hijauMenengah">
              Belum ada proses klaster.{" "}
              <Link
                to="/admin/klaster"
                className="font-bold text-hijauTua underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                Buka halaman Klaster
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {statusTersedia.map((status) => {
                const item = terbaruPerStatus.get(status)!;
                return (
                  <article
                    key={status}
                    className={`flex flex-col justify-between rounded-2xl border border-hijauMenengah/15 border-l-4 ${aksenKartuStatus(item.status)} bg-white p-5 shadow-sm transition hover:shadow-md`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${kelasStatus(item.status)}`}
                        >
                          {labelStatus(item.status)}
                        </span>
                        <span className="rounded-md bg-latarPucat px-2 py-0.5 text-xs font-bold text-hijauTua">
                          Tahun {item.tahun}
                        </span>
                      </div>
                      <p className="mt-3 text-base font-extrabold text-hijauTua">
                        Proses #{item.id_proses} · {formatAngkaId(item.jumlah_cluster)} klaster
                      </p>
                      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-latarPucat/60 p-2.5 text-sm">
                        <div>
                          <dt className="text-[11px] font-semibold text-hijauMenengah">
                            Variansi PCA
                          </dt>
                          <dd className="font-extrabold text-hijauTua">
                            {formatDesimalId(item.variansi_pca * 100, 2)}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-semibold text-hijauMenengah">
                            Silhouette
                          </dt>
                          <dd className="font-extrabold text-hijauTua">
                            {formatDesimalId(item.silhouette, 3)}
                          </dd>
                        </div>
                      </dl>
                      {item.status === "gagal" && item.pesan_galat && (
                        <p className="mt-3 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-900">
                          {item.pesan_galat}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-hijauMenengah/10 pt-3">
                      <span className="text-xs text-hijauMenengah">
                        {formatWaktuId(item.tanggal_proses)}
                      </span>
                      <Link
                        to={`/admin/klaster/${item.id_proses}`}
                        className="text-xs font-bold text-hijauTua underline hover:text-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                      >
                        Lihat rincian
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-5 lg:col-span-5">
          <section
            aria-labelledby="judul-impor-terakhir"
            className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hijauMenengah/10 pb-3">
              <h2
                id="judul-impor-terakhir"
                className="text-lg font-extrabold text-hijauTua"
              >
                Impor terakhir
              </h2>
              <Link
                to="/admin/impor"
                className="text-xs font-bold text-hijauMenengah underline hover:text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                Buka halaman Impor Data
              </Link>
            </div>
            {memuat && riwayat === null ? (
              <p role="status" className="mt-4 text-sm text-hijauMenengah">
                Memuat riwayat impor…
              </p>
            ) : imporTerakhir ? (
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2 rounded-xl bg-latarPucat/60 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-hijauMenengah">
                    Berkas
                  </dt>
                  <dd className="mt-0.5 truncate font-extrabold text-hijauTua">
                    {imporTerakhir.berkas}
                  </dd>
                </div>
                <div className="rounded-xl bg-latarPucat/40 p-2.5">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-hijauMenengah">
                    Tahun
                  </dt>
                  <dd className="mt-0.5 font-bold text-hijauTua">
                    {imporTerakhir.tahun}
                  </dd>
                </div>
                <div className="rounded-xl bg-latarPucat/40 p-2.5">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-hijauMenengah">
                    Jumlah baris
                  </dt>
                  <dd className="mt-0.5 font-bold text-hijauTua">
                    {formatAngkaId(imporTerakhir.jumlah_baris)}
                  </dd>
                </div>
                <div className="rounded-xl bg-latarPucat/40 p-2.5">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-hijauMenengah">
                    Sumber data
                  </dt>
                  <dd className="mt-0.5 font-bold text-hijauTua">
                    #{imporTerakhir.id_sumber}
                  </dd>
                </div>
                <div className="rounded-xl bg-latarPucat/40 p-2.5">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-hijauMenengah">
                    Pengguna
                  </dt>
                  <dd className="mt-0.5 font-bold text-hijauTua">
                    {imporTerakhir.pengguna}
                  </dd>
                </div>
                <div className="col-span-2 text-xs text-hijauMenengah">
                  <span className="font-bold">Waktu: </span>
                  {formatWaktuId(imporTerakhir.waktu)}
                </div>
              </dl>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-hijauMenengah/25 bg-latarPucat/40 p-4 text-sm text-hijauMenengah">
                Belum ada impor data tambahan. Data awal 2023 berasal dari seed
                sistem.
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm">
            <h2 className="text-base font-extrabold text-hijauTua">
              Alur Pembaruan Dashboard
            </h2>
            <ol className="mt-3 space-y-2.5 text-xs text-hijauMenengah">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-hijauTua text-[11px] font-extrabold text-emas">
                  1
                </span>
                <span>
                  <strong className="text-hijauTua">Unggah &amp; Pratinjau CSV</strong>{" "}
                  di menu Impor Data untuk memvalidasi format serta sumber data.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-hijauTua text-[11px] font-extrabold text-emas">
                  2
                </span>
                <span>
                  <strong className="text-hijauTua">Jalankan Klaster</strong> (CLR +
                  PCA + K-Means) pada tahun target di menu Klaster.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-hijauTua text-[11px] font-extrabold text-emas">
                  3
                </span>
                <span>
                  <strong className="text-hijauTua">Tinjau &amp; Terbitkan</strong>{" "}
                  nama klaster agar langsung tampil di dashboard publik.
                </span>
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
