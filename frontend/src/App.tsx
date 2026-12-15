import { useEffect, useState } from "react";

import {
  getBatas,
  getFilterOpsi,
  getKecamatan,
  getMetode,
  getProfilKlaster,
  getRingkasan,
  type BatasFeatureCollection,
  type FilterOpsi,
  type FilterState,
  type Metode,
  type ProfilKlaster,
  type Ringkasan,
  type TitikKecamatan,
} from "./api";
import FilterBar, { type TabAktif } from "./components/FilterBar";
import Header from "./components/Header";
import MapCard from "./components/MapCard";
import MethodFlow from "./components/MethodFlow";
import StatCards from "./components/StatCards";
import { config } from "./config";
import { formatAngkaId } from "./lib/format";

const FILTER_AWAL: FilterState = {
  q: "",
  kabupaten: "",
  klaster: "",
  kategoriGurem: "",
  kode: "",
};

export default function App() {
  const [filters, setFilters] = useState<FilterState>(FILTER_AWAL);
  const [tabAktif, setTabAktif] = useState<TabAktif>("gambaran");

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
  // Latar batas dimuat SEKALI tanpa filter lalu disimpan di memori.
  const [batas, setBatas] = useState<BatasFeatureCollection | null>(null);

  useEffect(() => {
    let aktif = true;
    getFilterOpsi()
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
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    getMetode()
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
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    setRingkasanLoading(true);
    getRingkasan(filters)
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
    };
  }, [filters]);

  useEffect(() => {
    let aktif = true;
    getBatas()
      .then((data) => {
        if (aktif) setBatas(data);
      })
      .catch((error: unknown) => {
        // Latar gagal dimuat bukan galat yang mengganggu: titik tetap tampil.
        console.info("Latar batas kecamatan tidak dimuat; peta tetap tampil.", error);
      });
    return () => {
      aktif = false;
    };
  }, []);

  useEffect(() => {
    let aktif = true;
    setTitikLoading(true);
    getKecamatan(filters)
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
    };
  }, [filters]);

  // Profil diambil TANPA filter klaster, tetapi dengan filter lain.
  useEffect(() => {
    let aktif = true;
    getProfilKlaster(filters)
      .then((data) => {
        if (aktif) setProfil(data);
      })
      .catch(() => {
        if (aktif) setProfil([]);
      });
    return () => {
      aktif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q, filters.kabupaten, filters.kategoriGurem, filters.kode]);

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

  const handleSelectPoint = (point: TitikKecamatan) => {
    setFilters((current) => ({
      ...current,
      kode: point.kode,
      q: point.nama,
    }));
  };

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
          options={opsi}
          optionsError={opsiError}
          tabAktif={tabAktif}
          onTabChange={setTabAktif}
        />

        {tabAktif === "gambaran" ? (
          <main className="space-y-2">
            <StatCards
              data={ringkasan}
              loading={ringkasanLoading}
              error={ringkasanError}
            />
            <MethodFlow data={metode} loading={metodeLoading} error={metodeError} />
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
          </main>
        ) : (
          <main className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold">Jelajah dan Bukti</h2>
            <p className="mt-2 text-hijauMenengah">
              Halaman ini berisi tabel, kartu metrik model, profil klaster, dan
              catatan metode — placeholder untuk sekarang, dikerjakan pada
              Tahap 8.
            </p>
          </main>
        )}
      </div>
    </div>
  );
}
