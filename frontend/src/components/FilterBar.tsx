import { useEffect, useMemo, useRef, useState } from "react";

import type { FilterOpsi } from "../api";
import ErrorBox from "./ErrorBox";
import {
  filterAktif,
  type FilterState,
  type TabAktif,
} from "../lib/filters";

interface FilterBarProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onResetFilters: () => void;
  onRetryOptions?: () => void;
  options: FilterOpsi | null;
  optionsError: string | null;
  tabAktif: TabAktif;
  onTabChange: (tab: TabAktif) => void;
}

const DEBOUNCE_CARI_MS = 300;

const controlClass =
  "w-full rounded-lg border-2 border-hijauMenengah bg-white px-3 py-2.5 text-hijauTua shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah";
const labelClass = "mb-1 block text-sm font-semibold text-hijauTua";

export default function FilterBar({
  filters,
  onChange,
  onResetFilters,
  onRetryOptions,
  options,
  optionsError,
  tabAktif,
  onTabChange,
}: FilterBarProps) {
  const [saranTerbuka, setSaranTerbuka] = useState(false);
  const [sorotan, setSorotan] = useState(-1);
  const [teksCari, setTeksCari] = useState(filters.q);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const terakhirDikirimRef = useRef(filters.q);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  // Sinkronkan teks kotak cari bila q berubah dari luar (klik titik,
  // Atur ulang, atau URL awal) — bukan dari ketikan sendiri.
  useEffect(() => {
    if (filters.q !== terakhirDikirimRef.current) {
      terakhirDikirimRef.current = filters.q;
      setTeksCari(filters.q);
    }
  }, [filters.q]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const saran = useMemo(() => {
    if (!options || !teksCari.trim()) return [];
    const needle = teksCari.trim().toLowerCase();
    return options.kecamatan
      .filter(
        (item) =>
          item.nama.toLowerCase().includes(needle) &&
          (!filters.kabupaten || item.kabupaten === filters.kabupaten),
      )
      .slice(0, 8);
  }, [options, teksCari, filters.kabupaten]);

  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });

  const pilihSaran = (kode: string, nama: string) => {
    clearTimeout(timerRef.current);
    terakhirDikirimRef.current = nama;
    setTeksCari(nama);
    set({ q: nama, kode });
    setSaranTerbuka(false);
    setSorotan(-1);
  };

  const handleTeksCari = (value: string) => {
    setTeksCari(value);
    setSorotan(-1);
    setSaranTerbuka(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      terakhirDikirimRef.current = value;
      onChange({ ...filtersRef.current, q: value, kode: "" });
    }, DEBOUNCE_CARI_MS);
  };

  const handleAturUlang = () => {
    clearTimeout(timerRef.current);
    terakhirDikirimRef.current = "";
    setTeksCari("");
    onResetFilters();
  };

  const adaFilterAktif = filterAktif(filters) || teksCari.trim() !== "";

  return (
    <section aria-label="Filter dan tab" className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-12 lg:items-end">
        <div className="relative lg:col-span-4 lg:col-start-3">
          <label htmlFor="cari-kecamatan" className={labelClass}>
            Cari Kecamatan
          </label>
          <input
            id="cari-kecamatan"
            type="search"
            value={teksCari}
            placeholder="Ketik nama kecamatan"
            className={controlClass}
            onChange={(event) => handleTeksCari(event.target.value)}
            onFocus={() => setSaranTerbuka(true)}
            onBlur={() => setSaranTerbuka(false)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setSaranTerbuka(true);
                setSorotan((i) => (saran.length ? Math.min(i + 1, saran.length - 1) : -1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setSaranTerbuka(true);
                setSorotan((i) => (saran.length ? (i <= 0 ? saran.length - 1 : i - 1) : -1));
              } else if (event.key === "Enter") {
                if (saranTerbuka && sorotan >= 0 && saran[sorotan]) {
                  event.preventDefault();
                  pilihSaran(saran[sorotan].kode, saran[sorotan].nama);
                }
              } else if (event.key === "Escape") {
                setSaranTerbuka(false);
                setSorotan(-1);
              }
            }}
            aria-autocomplete="list"
            aria-expanded={saranTerbuka && saran.length > 0}
            aria-controls="saran-kecamatan"
            aria-activedescendant={
              sorotan >= 0 && saran[sorotan] ? `saran-${saran[sorotan].kode}` : undefined
            }
            autoComplete="off"
          />
          {saranTerbuka && saran.length > 0 && (
            <ul
              id="saran-kecamatan"
              className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border-2 border-hijauMenengah bg-white shadow-lg"
              aria-label="Saran kecamatan"
            >
              {saran.map((item, index) => (
                <li key={item.kode}>
                  <button
                    type="button"
                    id={`saran-${item.kode}`}
                    aria-selected={index === sorotan}
                    className={`block w-full px-3 py-2 text-left text-hijauTua hover:bg-latarPucat focus:bg-latarPucat focus:outline-none ${
                      index === sorotan ? "bg-latarPucat" : ""
                    }`}
                    onMouseEnter={() => setSorotan(index)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      pilihSaran(item.kode, item.nama);
                    }}
                  >
                    <span className="font-semibold">{item.nama}</span>
                    {item.kabupaten ? (
                      <span className="text-sm text-hijauMenengah">
                        {" "}
                        — {item.kabupaten}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="filter-kabupaten" className={labelClass}>
            Kabupaten
          </label>
          <select
            id="filter-kabupaten"
            className={controlClass}
            value={filters.kabupaten}
            onChange={(event) => set({ kabupaten: event.target.value })}
            disabled={!options}
          >
            <option value="">Semua kabupaten/kota</option>
            {(options?.kabupaten ?? []).map((item) => (
              <option key={item.kode} value={item.nama}>
                {item.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="filter-klaster" className={labelClass}>
            Pilih Klaster
          </label>
          <select
            id="filter-klaster"
            className={controlClass}
            value={filters.klaster}
            onChange={(event) => set({ klaster: event.target.value })}
            disabled={!options}
          >
            <option value="">Pilih Klaster</option>
            {(options?.klaster ?? []).map((item) => (
              <option key={item.nomor_cluster} value={item.nomor_cluster}>
                {item.nomor_cluster} — {item.nama_cluster}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <div role="tablist" aria-label="Halaman dashboard" className="flex gap-2">
            {(
              [
                ["gambaran", "Gambaran dan Klaster"],
                ["jelajah", "Jelajah dan Bukti"],
              ] as [TabAktif, string][]
            ).map(([tab, label]) => {
              const aktif = tabAktif === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  onClick={() => onTabChange(tab)}
                  className={`rounded-t-xl border-b-4 px-4 py-2.5 font-semibold shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah ${
                    aktif
                      ? "border-hijauMenengah bg-white text-hijauTua"
                      : "border-transparent bg-white/60 text-hijauMenengah hover:bg-white"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="filter-kategori" className={labelClass}>
              Kategori Gurem Pangan
            </label>
            <select
              id="filter-kategori"
              className={controlClass}
              value={filters.kategori_gurem}
              onChange={(event) => set({ kategori_gurem: event.target.value })}
              disabled={!options}
            >
              <option value="">Semua kategori</option>
              {(options?.kategori_gurem ?? []).map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {adaFilterAktif && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAturUlang}
            className="rounded-lg bg-emas px-4 py-2 font-semibold text-hijauTua shadow-sm transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Atur ulang
          </button>
        </div>
      )}

      {optionsError && (
        <ErrorBox message={optionsError} onRetry={onRetryOptions} />
      )}
    </section>
  );
}
