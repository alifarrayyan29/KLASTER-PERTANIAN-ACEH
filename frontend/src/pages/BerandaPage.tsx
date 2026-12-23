import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

import {
  getMetode,
  getProfilKlaster,
  getRingkasan,
  type Metode,
  type ProfilKlaster,
  type Ringkasan,
} from "../api";
import { config } from "../config";
import {
  WARNA_EMAS_AKSEN,
  WARNA_ILUSTRASI_SAWAH,
  WARNA_KLASTER,
  WARNA_KLASTER_DEFAULT,
  WARNA_TEKS_TERANG,
} from "../constants";
import { FILTER_AWAL } from "../lib/filters";
import { formatAngkaId, formatPersenId } from "../lib/format";

/** Ilustrasi hero portal: lanskap sawah terasering + konstelasi 4 klaster (SVG sendiri). */
function PortalHeroIllustration() {
  return (
    <svg
      viewBox="0 0 560 420"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="portalLangit" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={WARNA_ILUSTRASI_SAWAH.bukitDekat} />
          <stop offset="55%" stopColor={WARNA_ILUSTRASI_SAWAH.bukitTengah} />
          <stop offset="100%" stopColor={WARNA_ILUSTRASI_SAWAH.bukitJauh} />
        </linearGradient>
        <radialGradient id="cahayaEmas" cx="78%" cy="22%" r="48%">
          <stop offset="0%" stopColor={WARNA_EMAS_AKSEN} stopOpacity="0.45" />
          <stop offset="100%" stopColor={WARNA_EMAS_AKSEN} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="560" height="420" fill="url(#portalLangit)" />
      <rect width="560" height="420" fill="url(#cahayaEmas)" />

      {/* Matahari / aksen emas lembut */}
      <circle cx="436" cy="92" r="42" fill={WARNA_EMAS_AKSEN} fillOpacity="0.22" />
      <circle cx="436" cy="92" r="24" fill={WARNA_EMAS_AKSEN} fillOpacity="0.82" />

      {/* Lapisan bukit & sawah terasering */}
      <path
        d="M0 245 Q130 185 280 225 T560 205 V420 H0 Z"
        fill={WARNA_ILUSTRASI_SAWAH.bukitJauh}
        fillOpacity="0.7"
      />
      <path
        d="M0 295 Q170 245 345 286 T560 270 V420 H0 Z"
        fill={WARNA_ILUSTRASI_SAWAH.bukitTengah}
        fillOpacity="0.88"
      />
      <path
        d="M0 345 Q190 310 385 340 T560 328 V420 H0 Z"
        fill={WARNA_ILUSTRASI_SAWAH.bukitDekat}
      />

      {/* Garis kontur sawah halus */}
      <path
        d="M25 375 Q180 345 350 368 T540 358"
        fill="none"
        stroke={WARNA_ILUSTRASI_SAWAH.tunasPucat}
        strokeWidth="1.5"
        strokeOpacity="0.25"
      />
      <path
        d="M15 398 Q200 374 375 394 T545 386"
        fill="none"
        stroke={WARNA_ILUSTRASI_SAWAH.tunasPucat}
        strokeWidth="1.5"
        strokeOpacity="0.2"
      />

      {/* Konstelasi node 4 klaster pertanian */}
      <g
        stroke={WARNA_TEKS_TERANG}
        strokeOpacity="0.32"
        strokeWidth="1.5"
        strokeDasharray="5 5"
        fill="none"
      >
        <path d="M120 148 L235 102 L322 178 L192 214 Z" />
        <path d="M120 148 L322 178" />
      </g>

      <g>
        <circle cx="120" cy="148" r="22" fill={WARNA_KLASTER[0]} fillOpacity="0.22" />
        <circle cx="120" cy="148" r="11" fill={WARNA_KLASTER[0]} stroke={WARNA_TEKS_TERANG} strokeWidth="2.5" />

        <circle cx="235" cy="102" r="25" fill={WARNA_KLASTER[1]} fillOpacity="0.22" />
        <circle cx="235" cy="102" r="13" fill={WARNA_KLASTER[1]} stroke={WARNA_TEKS_TERANG} strokeWidth="2.5" />

        <circle cx="322" cy="178" r="21" fill={WARNA_KLASTER[2]} fillOpacity="0.24" />
        <circle cx="322" cy="178" r="11" fill={WARNA_KLASTER[2]} stroke={WARNA_TEKS_TERANG} strokeWidth="2.5" />

        <circle cx="192" cy="214" r="18" fill={WARNA_KLASTER[3]} fillOpacity="0.24" />
        <circle cx="192" cy="214" r="9" fill={WARNA_KLASTER[3]} stroke={WARNA_TEKS_TERANG} strokeWidth="2.5" />
      </g>
    </svg>
  );
}

function IkonRingkasan({ jenis }: { jenis: "kecamatan" | "kabupaten" | "gurem" | "pangan" }) {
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
  if (jenis === "kecamatan") {
    return (
      <svg {...props}>
        <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
        <circle cx="12" cy="11" r="2.2" />
      </svg>
    );
  }
  if (jenis === "kabupaten") {
    return (
      <svg {...props}>
        <rect x="3" y="4" width="8" height="7" rx="1.5" />
        <rect x="13" y="4" width="8" height="7" rx="1.5" />
        <rect x="3" y="13" width="8" height="7" rx="1.5" />
        <rect x="13" y="13" width="8" height="7" rx="1.5" />
      </svg>
    );
  }
  if (jenis === "gurem") {
    return (
      <svg {...props}>
        <path d="M19 5 5 19" />
        <circle cx="7.5" cy="7.5" r="2.5" />
        <circle cx="16.5" cy="16.5" r="2.5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M12 20V10" />
      <path d="M12 10C12 6 9 4 5 4c0 4 3 6 7 6Z" />
      <path d="M12 13c0-4 3-6 7-6 0 4-3 6-7 6Z" />
    </svg>
  );
}

function SorotanRingkasan({
  ringkasan,
  tahun,
  loading,
  error,
}: {
  ringkasan: Ringkasan | null;
  tahun?: number | null;
  loading: boolean;
  error: string | null;
}) {
  const kartu = ringkasan
    ? [
        {
          jenis: "kecamatan" as const,
          label: "Kecamatan",
          nilai: formatAngkaId(ringkasan.jumlah_kecamatan),
          keterangan: "Cakupan wilayah analisis",
        },
        {
          jenis: "kabupaten" as const,
          label: "Kabupaten/Kota",
          nilai: formatAngkaId(ringkasan.jumlah_kabupaten),
          keterangan: "Sebaran di Provinsi Aceh",
        },
        {
          jenis: "gurem" as const,
          label: "Rata-rata Petani Gurem",
          nilai: formatPersenId(ringkasan.rata_rata_persen_gurem_pangan),
          keterangan: "Pada subsektor tanaman pangan",
        },
        {
          jenis: "pangan" as const,
          label: "Usaha Tanaman Pangan",
          nilai: formatAngkaId(ringkasan.total_usaha_tanaman_pangan),
          keterangan: "Total unit usaha tercatat",
        },
      ]
    : [];

  return (
    <section
      aria-labelledby="judul-sorotan"
      className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
            Sorotan
          </p>
          <h2
            id="judul-sorotan"
            className="mt-1 text-2xl font-extrabold text-hijauTua"
          >
            Sekilas Sensus Pertanian{tahun ? ` ${tahun}` : ""}
          </h2>
        </div>
        <Link
          to="/layanan/pertanian?tab=jelajah"
          className="text-sm font-bold text-hijauMenengah transition hover:text-hijauTua hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
        >
          Lihat tabel &amp; bukti model →
        </Link>
      </div>

      {loading ? (
        <p role="status" className="mt-5 text-hijauMenengah">
          Memuat ringkasan…
        </p>
      ) : error ? (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : ringkasan ? (
        <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kartu.map((item) => (
            <div
              key={item.label}
              className="flex flex-col justify-between rounded-2xl border border-hijauMenengah/15 bg-gradient-to-br from-beige to-beige/75 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow"
            >
              <div className="flex items-start justify-between gap-3">
                <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                  {item.label}
                </dt>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/75 shadow-sm">
                  <IkonRingkasan jenis={item.jenis} />
                </span>
              </div>
              <dd className="mt-3 text-3xl font-extrabold tracking-tight text-hijauTua">
                {item.nilai}
              </dd>
              <p className="mt-1.5 text-xs text-hijauMenengah/90">
                {item.keterangan}
              </p>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

function PratinjauKlasterDanMetode({
  profil,
  metode,
  loading,
}: {
  profil: ProfilKlaster[];
  metode: Metode | null;
  loading: boolean;
}) {
  const totalKecamatan = profil.reduce(
    (acc, item) => acc + item.jumlah_kecamatan,
    0,
  );

  return (
    <section
      aria-label="Ringkasan karakter klaster dan fitur portal"
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      <div className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-7 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
              Tipologi Wilayah
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-hijauTua">
              Empat Karakter Pertanian Aceh
            </h2>
          </div>
          <span className="rounded-full bg-latarPucat px-3 py-1 text-xs font-bold text-hijauTua">
            Klik karakter untuk buka peta
          </span>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-hijauMenengah">
            Memuat profil karakter…
          </p>
        ) : profil.length === 0 ? (
          <p className="mt-4 text-sm text-hijauMenengah">
            Profil klaster belum tersedia.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {profil.map((item) => {
              const warna =
                WARNA_KLASTER[item.nomor_cluster] ?? WARNA_KLASTER_DEFAULT;
              const porsi =
                totalKecamatan > 0
                  ? Math.round((item.jumlah_kecamatan / totalKecamatan) * 100)
                  : 0;
              return (
                <li key={item.nomor_cluster}>
                  <Link
                    to={`/layanan/pertanian?klaster=${item.nomor_cluster}`}
                    className="group block rounded-2xl border border-hijauMenengah/15 bg-latarPucat/40 p-3.5 transition hover:border-hijauMenengah/50 hover:bg-latarPucat focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white"
                          style={{ backgroundColor: warna }}
                          aria-hidden="true"
                        />
                        <span className="font-bold text-hijauTua group-hover:text-hijauMenengah">
                          Klaster {item.nomor_cluster} — {item.nama_cluster}
                        </span>
                      </div>
                      <span className="text-sm font-extrabold text-hijauTua">
                        {formatAngkaId(item.jumlah_kecamatan)} kecamatan
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(4, porsi)}%`,
                            backgroundColor: warna,
                          }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-semibold text-hijauMenengah">
                        {porsi}%
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col justify-between rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm sm:p-7 lg:col-span-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
            Pendekatan Analitik
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-hijauTua">
            Apa yang Bisa Dieksplorasi?
          </h2>

          {metode && (
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-latarPucat/75 p-3 text-center">
              <div>
                <p className="text-[11px] font-semibold text-hijauMenengah">
                  Klaster
                </p>
                <p className="text-lg font-extrabold text-hijauTua">
                  k = {metode.jumlah_cluster}
                </p>
              </div>
              <div className="border-x border-hijauMenengah/15">
                <p className="text-[11px] font-semibold text-hijauMenengah">
                  Variansi PCA
                </p>
                <p className="text-lg font-extrabold text-hijauTua">
                  {formatPersenId(metode.persen_variansi_pca, 1)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-hijauMenengah">
                  Silhouette
                </p>
                <p className="text-lg font-extrabold text-hijauTua">
                  {metode.silhouette.toFixed(2).replace(".", ",")}
                </p>
              </div>
            </div>
          )}

          <ol className="mt-5 space-y-3 text-sm text-hijauMenengah">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hijauTua text-xs font-extrabold text-emas">
                1
              </span>
              <span>
                <strong className="text-hijauTua">Peta Kecamatan Interaktif:</strong>{" "}
                filter sebaran spasial berdasarkan klaster, kabupaten/kota, atau
                kategori gurem pangan.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hijauTua text-xs font-extrabold text-emas">
                2
              </span>
              <span>
                <strong className="text-hijauTua">Komposisi 5 Subsektor:</strong>{" "}
                bandingkan peran Tanaman Pangan, Hortikultura, Perkebunan,
                Peternakan, dan Perikanan.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hijauTua text-xs font-extrabold text-emas">
                3
              </span>
              <span>
                <strong className="text-hijauTua">Jelajah &amp; Bukti Model:</strong>{" "}
                telusuri tabel kecamatan lengkap beserta transparansi metrik dan
                keterbatasan data.
              </span>
            </li>
          </ol>
        </div>

        <Link
          to="/layanan/pertanian"
          className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-hijauTua px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
        >
          Mulai Eksplorasi Dashboard →
        </Link>
      </div>
    </section>
  );
}

export default function BerandaPage() {
  const location = useLocation();
  const [ringkasan, setRingkasan] = useState<Ringkasan | null>(null);
  const [loadingRingkasan, setLoadingRingkasan] = useState(true);
  const [errorRingkasan, setErrorRingkasan] = useState<string | null>(null);
  const [profil, setProfil] = useState<ProfilKlaster[]>([]);
  const [metode, setMetode] = useState<Metode | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();

    getRingkasan(FILTER_AWAL, controller.signal)
      .then((data) => {
        if (aktif) {
          setRingkasan(data);
          setErrorRingkasan(null);
        }
      })
      .catch((err: unknown) => {
        if (aktif) {
          setErrorRingkasan(
            err instanceof Error ? err.message : "Gagal memuat ringkasan.",
          );
        }
      })
      .finally(() => {
        if (aktif) setLoadingRingkasan(false);
      });

    Promise.allSettled([
      getProfilKlaster(FILTER_AWAL, controller.signal),
      getMetode(controller.signal),
    ])
      .then(([hasilProfil, hasilMetode]) => {
        if (!aktif) return;
        if (hasilProfil.status === "fulfilled") {
          setProfil(hasilProfil.value);
        }
        if (hasilMetode.status === "fulfilled") {
          setMetode(hasilMetode.value);
        }
      })
      .finally(() => {
        if (aktif) setLoadingDetail(false);
      });

    return () => {
      aktif = false;
      controller.abort();
    };
  }, []);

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
      <section className="relative overflow-hidden rounded-3xl bg-hijauTua text-white shadow-lg">
        <div className="grid items-stretch lg:grid-cols-[1.25fr_0.9fr]">
          <div className="relative z-10 flex flex-col justify-between px-6 py-9 sm:px-10 sm:py-11">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emas/40 bg-white/10 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-emas">
                <span
                  className="h-2 w-2 rounded-full bg-emas"
                  aria-hidden="true"
                />
                Portal Layanan Analitik
              </span>

              <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.65rem]">
                {config.portalNama}
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
                {config.portalDeskripsi}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/layanan"
                  className="inline-flex items-center rounded-xl bg-emas px-5 py-3 font-bold text-hijauTua shadow transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Lihat layanan
                </Link>
                <Link
                  to="/layanan/pertanian"
                  className="inline-flex items-center rounded-xl border border-white/35 bg-white/10 px-5 py-3 font-bold text-white backdrop-blur-sm transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
                >
                  Buka Dashboard Pertanian →
                </Link>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-2 border-t border-white/15 pt-5 text-xs text-white/85">
              <span className="rounded-lg bg-white/10 px-3 py-1.5 font-medium">
                {metode
                  ? `Sensus Pertanian ${metode.tahun} (BPS)`
                  : "Sensus Pertanian (BPS)"}
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1.5 font-medium">
                {metode
                  ? `CLR + PCA + K-Means (k = ${metode.jumlah_cluster})`
                  : "CLR + PCA + K-Means"}
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1.5 font-medium">
                Batas Wilayah BIG 2026
              </span>
            </div>
          </div>

          <div className="relative hidden min-h-[280px] lg:block">
            <PortalHeroIllustration />
            <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/20 bg-hijauTua/80 p-4 backdrop-blur-md">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emas">
                Pemetaan Spasial Aceh
              </p>
              <p className="mt-1 text-sm font-medium text-white/95">
                Menyatukan profil usaha tani lima subsektor, kerentanan petani
                gurem, dan klasterisasi kecamatan dalam satu antarmuka.
              </p>
            </div>
          </div>
        </div>
      </section>

      <SorotanRingkasan
        ringkasan={ringkasan}
        tahun={metode?.tahun}
        loading={loadingRingkasan}
        error={errorRingkasan}
      />

      <PratinjauKlasterDanMetode
        profil={profil}
        metode={metode}
        loading={loadingDetail}
      />
    </main>
  );
}
