import { useEffect, useState } from "react";

import {
  getFilterOpsi,
  getMetode,
  getRingkasan,
  type FilterOpsi,
  type FilterState,
  type Metode,
  type Ringkasan,
} from "./api";
import FilterBar, { type TabAktif } from "./components/FilterBar";
import Header from "./components/Header";
import MethodFlow from "./components/MethodFlow";
import StatCards from "./components/StatCards";
import { config } from "./config";
import { formatAngkaId } from "./lib/format";

const FILTER_AWAL: FilterState = {
  q: "",
  kabupaten: "",
  klaster: "",
  kategoriGurem: "",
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
          onChange={setFilters}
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
            <section
              aria-label="Peta dan grafik"
              className="rounded-2xl border border-dashed border-hijauMenengah bg-white/60 p-5 text-center text-hijauMenengah"
            >
              Peta kecamatan dan grafik dikerjakan pada tahap berikutnya.
            </section>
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
