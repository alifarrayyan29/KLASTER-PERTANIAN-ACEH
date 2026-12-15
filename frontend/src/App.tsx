import { useEffect, useState } from "react";

import {
  getBatas,
  getFilterOpsi,
  getKecamatan,
  getKomposisiKabupaten,
  getMetode,
  getProfilKlaster,
  getRingkasan,
  getSubsektorDominan,
  getTemuan,
  type BatasFeatureCollection,
  type FilterOpsi,
  type FilterState,
  type KomposisiKabupaten,
  type Metode,
  type ProfilKlaster,
  type Ringkasan,
  type SubsektorDominan,
  type Temuan,
  type TitikKecamatan,
} from "./api";
import ClusterStackCard from "./components/ClusterStackCard";
import DominantDonutCard from "./components/DominantDonutCard";
import EvidenceNotes from "./components/EvidenceNotes";
import KecamatanTable from "./components/KecamatanTable";
import FilterBar from "./components/FilterBar";
import Footer from "./components/Footer";
import Header from "./components/Header";
import KabupatenStackCard from "./components/KabupatenStackCard";
import MapCard from "./components/MapCard";
import MethodFlow from "./components/MethodFlow";
import ModelMetricsCard from "./components/ModelMetricsCard";
import ProfilClusterTable from "./components/ProfilClusterTable";
import StatCards from "./components/StatCards";
import TemuanBanner from "./components/TemuanBanner";
import { config } from "./config";
import {
  FILTER_AWAL,
  filterKeQueryString,
  keadaanDariQueryString,
  type TabAktif,
} from "./lib/filters";
import { formatAngkaId } from "./lib/format";

export default function App() {
  const [keadaanAwal] = useState(() =>
    keadaanDariQueryString(window.location.search),
  );
  const [filters, setFilters] = useState<FilterState>(keadaanAwal.filters);
  const [tabAktif, setTabAktif] = useState<TabAktif>(keadaanAwal.tab);

  const [opsi, setOpsi] = useState<FilterOpsi | null>(null);
  const [opsiError, setOpsiError] = useState<string | null>(null);

  const [ringkasan, setRingkasan] = useState<Ringkasan | null>(null);
  const [ringkasanLoading, setRingkasanLoading] = useState(true);
  const [ringkasanError, setRingkasanError] = useState<string | null>(null);

  const [metode, setMetode] = useState<Metode | null>(null);
  const [metodeLoading, setMetodeLoading] = useState(true);
  const [metodeError, setMetodeError] = useState<string | null>(null);

  const [titik, setTitik] = useState<TitikKecamatan[]>([]);
  const [titikLoading, setTitikLoading] = useState(true);
  const [titikError, setTitikError] = useState<string | null>(null);

  const [profil, setProfil] = useState<ProfilKlaster[]>([]);
  const [profilLoading, setProfilLoading] = useState(true);
  const [profilError, setProfilError] = useState<string | null>(null);

  const [komposisi, setKomposisi] = useState<KomposisiKabupaten[]>([]);
  const [komposisiLoading, setKomposisiLoading] = useState(true);
  const [komposisiError, setKomposisiError] = useState<string | null>(null);

  const [dominan, setDominan] = useState<SubsektorDominan[]>([]);
  const [dominanLoading, setDominanLoading] = useState(true);
  const [dominanError, setDominanError] = useState<string | null>(null);

  const [temuan, setTemuan] = useState<Temuan | null>(null);
  const [temuanLoading, setTemuanLoading] = useState(true);
  const [temuanError, setTemuanError] = useState<string | null>(null);
  // Latar batas dimuat SEKALI tanpa filter lalu disimpan di memori.
  const [batas, setBatas] = useState<BatasFeatureCollection | null>(null);

  // Sinkronkan filter+tab ke query string (replaceState: tanpa entri
  // history baru per ketikan) agar tautan dapat dibagikan/dibuka ulang.
  useEffect(() => {
    const query = filterKeQueryString(filters, tabAktif);
    const url = query
      ? `${window.location.pathname}?${query}`
      : window.location.pathname;
    window.history.replaceState(null, "", url);
  }, [filters, tabAktif]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    getFilterOpsi(controller.signal)
      .then((data) => {
        if (aktif) setOpsi(data);
      })
      .catch((error: unknown) => {
        if (aktif) {
          setOpsiError(
            error instanceof Error
              ? error.message
              : "Gagal memuat opsi filter.",
          );
        }
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    getMetode(controller.signal)
      .then((data) => {
        if (aktif) setMetode(data);
      })
      .catch((error: unknown) => {
        if (aktif) {
          setMetodeError(
            error instanceof Error
              ? error.message
              : "Gagal memuat metode analisis.",
          );
        }
      })
      .finally(() => {
        if (aktif) setMetodeLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setRingkasanLoading(true);
    getRingkasan(filters, controller.signal)
      .then((data) => {
        if (aktif) {
          setRingkasan(data);
          setRingkasanError(null);
        }
      })
      .catch((error: unknown) => {
        if (aktif) {
          setRingkasanError(
            error instanceof Error
              ? error.message
              : "Gagal memuat kartu angka.",
          );
        }
      })
      .finally(() => {
        if (aktif) setRingkasanLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [filters]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    getBatas(controller.signal)
      .then((data) => {
        if (aktif) setBatas(data);
      })
      .catch((error: unknown) => {
        // Latar gagal dimuat bukan galat yang mengganggu: titik tetap tampil.
        console.info("Latar batas kecamatan tidak dimuat; peta tetap tampil.", error);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setTitikLoading(true);
    getKecamatan(filters, controller.signal)
      .then((data) => {
        if (aktif) {
          setTitik(data);
          setTitikError(null);
        }
      })
      .catch((error: unknown) => {
        if (aktif) {
          setTitikError(
            error instanceof Error ? error.message : "Gagal memuat titik peta.",
          );
        }
      })
      .finally(() => {
        if (aktif) setTitikLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [filters]);

  // Profil diambil TANPA filter klaster, tetapi dengan filter lain.
  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setProfilLoading(true);
    getProfilKlaster(filters, controller.signal)
      .then((data) => {
        if (aktif) {
          setProfil(data);
          setProfilError(null);
        }
      })
      .catch((error: unknown) => {
        if (aktif) {
          setProfil([]);
          setProfilError(
            error instanceof Error ? error.message : "Gagal memuat profil klaster.",
          );
        }
      })
      .finally(() => {
        if (aktif) setProfilLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q, filters.kabupaten, filters.kategori_gurem, filters.kode]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setKomposisiLoading(true);
    getKomposisiKabupaten(filters, controller.signal)
      .then((data) => {
        if (aktif) {
          setKomposisi(data);
          setKomposisiError(null);
        }
      })
      .catch((error: unknown) => {
        if (aktif) {
          setKomposisiError(
            error instanceof Error ? error.message : "Gagal memuat komposisi kabupaten.",
          );
        }
      })
      .finally(() => {
        if (aktif) setKomposisiLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [filters]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setDominanLoading(true);
    getSubsektorDominan(filters, controller.signal)
      .then((data) => {
        if (aktif) {
          setDominan(data);
          setDominanError(null);
        }
      })
      .catch((error: unknown) => {
        if (aktif) {
          setDominanError(
            error instanceof Error ? error.message : "Gagal memuat subsektor dominan.",
          );
        }
      })
      .finally(() => {
        if (aktif) setDominanLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [filters]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setTemuanLoading(true);
    getTemuan(filters, controller.signal)
      .then((data) => {
        if (aktif) {
          setTemuan(data);
          setTemuanError(null);
        }
      })
      .catch((error: unknown) => {
        if (aktif) {
          setTemuanError(
            error instanceof Error ? error.message : "Gagal memuat temuan utama.",
          );
        }
      })
      .finally(() => {
        if (aktif) setTemuanLoading(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [filters]);

  const handleFilterChange = (next: FilterState) => {
    // Mengetik manual pada kotak cari membatalkan kode titik terpilih,
    // kecuali bila perubahan datang dari saran/klik yang menetapkan kode.
    if (next.q !== filters.q && !next.kode) {
      setFilters({ ...next, kode: "" });
    } else {
      setFilters(next);
    }
  };

  const handleSelectKlaster = (nomor: number) => {
    setFilters((current) => ({
      ...current,
      klaster: current.klaster === String(nomor) ? "" : String(nomor),
    }));
  };

  const handleReset = () => {
    setFilters({ ...FILTER_AWAL });
  };

  const handleSelectPoint = (point: TitikKecamatan) => {
    setFilters((current) => ({
      ...current,
      kode: point.kode,
      q: point.nama,
    }));
  };

  const keadaanKosong =
    !ringkasanLoading &&
    ringkasan !== null &&
    ringkasan.jumlah_kecamatan === 0;

  const subjudulHeader = metode
    ? `${formatAngkaId(metode.jumlah_kecamatan)} kecamatan, ${formatAngkaId(
        metode.jumlah_cluster,
      )} karakter pertanian, ${formatAngkaId(metode.jumlah_indikator)} indikator`
    : "Memuat data…";

  return (
    <div className="min-h-screen bg-latarPucat font-sans text-hijauTua">
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 lg:px-8">
        <Header
          title={config.appTitle}
          subtitle={subjudulHeader}
          onRiset={() => setTabAktif("jelajah")}
        />

        <FilterBar
          filters={filters}
          onChange={handleFilterChange}
          onResetFilters={handleReset}
          options={opsi}
          optionsError={opsiError}
          tabAktif={tabAktif}
          onTabChange={setTabAktif}
        />

        {tabAktif === "gambaran" ? (
          <main className="space-y-4">
            <StatCards
              data={ringkasan}
              loading={ringkasanLoading}
              error={ringkasanError}
            />
            <MethodFlow data={metode} loading={metodeLoading} error={metodeError} />
            {keadaanKosong ? (
              <section className="rounded-3xl bg-white px-5 py-8 text-center shadow-sm">
                <p className="text-lg font-semibold text-hijauTua">
                  Tidak ada kecamatan yang cocok dengan filter
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-4 rounded-lg bg-emas px-4 py-2 font-semibold text-hijauTua shadow-sm transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                >
                  Atur ulang
                </button>
              </section>
            ) : (
              <>
            <div className="grid items-start gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <MapCard
                  batas={batas}
                  points={titik}
                  profil={profil}
                  selectedKlaster={filters.klaster}
                  onSelectKlaster={handleSelectKlaster}
                  onSelectPoint={handleSelectPoint}
                  loading={titikLoading}
                  error={titikError}
                />
              </div>
              <div className="lg:col-span-5">
                <ClusterStackCard
                  profil={profil}
                  selectedKlaster={filters.klaster}
                  loading={profilLoading}
                  error={profilError}
                />
              </div>
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <KabupatenStackCard
                data={komposisi}
                profil={profil}
                loading={komposisiLoading}
                error={komposisiError}
              />
              <DominantDonutCard
                data={dominan}
                loading={dominanLoading}
                error={dominanError}
              />
            </div>
            <TemuanBanner data={temuan} loading={temuanLoading} error={temuanError} />
              </>
            )}
            <Footer
              jumlahCluster={metode?.jumlah_cluster ?? null}
              namaPenyusun={config.namaPenyusun}
            />
          </main>
        ) : (
          <main className="space-y-4">
            <h2 className="text-2xl font-extrabold text-hijauTua">
              Jelajah dan Bukti
            </h2>
            <KecamatanTable
              filters={filters}
              profil={profil}
              onResetFilters={handleReset}
            />
            <div className="grid items-start gap-4 xl:grid-cols-[1fr_1.5fr]">
              <ModelMetricsCard
                data={metode}
                loading={metodeLoading}
                error={metodeError}
              />
              <ProfilClusterTable
                profil={profil}
                loading={profilLoading}
                error={profilError}
              />
            </div>
            <EvidenceNotes />
          </main>
        )}
      </div>
    </div>
  );
}
