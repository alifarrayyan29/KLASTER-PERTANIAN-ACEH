import { useMemo, useState } from "react";

import type { FilterOpsi, FilterState } from "../api";

export type TabAktif = "gambaran" | "jelajah";

interface FilterBarProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  options: FilterOpsi | null;
  optionsError: string | null;
  tabAktif: TabAktif;
  onTabChange: (tab: TabAktif) => void;
}

const controlClass =
  "w-full rounded-lg border-2 border-hijauMenengah bg-white px-3 py-2.5 text-hijauTua shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah";
const labelClass = "mb-1 block text-sm font-semibold text-hijauTua";

export default function FilterBar({
  filters,
  onChange,
  options,
  optionsError,
  tabAktif,
  onTabChange,
}: FilterBarProps) {
  const [saranTerbuka, setSaranTerbuka] = useState(false);

  const saran = useMemo(() => {
    if (!options || !filters.q.trim()) return [];
    const needle = filters.q.trim().toLowerCase();
    return options.kecamatan
      .filter(
        (item) =>
          item.nama.toLowerCase().includes(needle) &&
          (!filters.kabupaten || item.kabupaten === filters.kabupaten),
      )
      .slice(0, 8);
  }, [options, filters.q, filters.kabupaten]);

  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });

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
            value={filters.q}
            placeholder="Ketik nama kecamatan"
            className={controlClass}
            onChange={(event) => {
              set({ q: event.target.value });
              setSaranTerbuka(true);
            }}
            onFocus={() => setSaranTerbuka(true)}
            onBlur={() => setSaranTerbuka(false)}
            aria-autocomplete="list"
            autoComplete="off"
          />
          {saranTerbuka && saran.length > 0 && (
            <ul
              className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border-2 border-hijauMenengah bg-white shadow-lg"
              aria-label="Saran kecamatan"
            >
              {saran.map((item) => (
                <li key={item.kode}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-left text-hijauTua hover:bg-latarPucat focus:bg-latarPucat focus:outline-none"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      set({ q: item.nama, kode: item.kode });
                      setSaranTerbuka(false);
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
              value={filters.kategoriGurem}
              onChange={(event) => set({ kategoriGurem: event.target.value })}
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

      {optionsError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {optionsError}
        </p>
      )}
    </section>
  );
}
