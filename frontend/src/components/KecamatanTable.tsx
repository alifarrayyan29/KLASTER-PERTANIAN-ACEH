import { useEffect, useState } from "react";

import {
  getKecamatan,
  getKecamatanTabel,
  type FilterState,
  type ProfilKlaster,
  type TabelKecamatan,
  type UrutanTabel,
} from "../api";
import { buatCsvDashboard, unduhTeksCsv } from "../lib/csv";
import { formatAngkaId, formatPersenId } from "../lib/format";
import ErrorBox from "./ErrorBox";
import { warnaKlaster } from "../lib/map";

interface KecamatanTableProps {
  filters: FilterState;
  profil: ProfilKlaster[];
  onResetFilters: () => void;
  tahun?: number;
}

type Arah = "asc" | "desc";

const PER_HALAMAN = 20;

const KOLOM: { key: UrutanTabel | "kode"; label: string; sortable: boolean }[] = [
  { key: "kode", label: "Kode", sortable: false },
  { key: "nama", label: "Nama Kecamatan", sortable: true },
  { key: "kabupaten", label: "Kabupaten", sortable: true },
  { key: "klaster", label: "Klaster", sortable: true },
  { key: "total_usaha", label: "Total Usaha", sortable: true },
  { key: "persen_gurem_pangan", label: "Persen Gurem Pangan", sortable: true },
  { key: "kategori_gurem", label: "Kategori", sortable: true },
];

export default function KecamatanTable({
  filters,
  profil,
  onResetFilters,
  tahun,
}: KecamatanTableProps) {
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState<UrutanTabel>("nama");
  const [arah, setArah] = useState<Arah>("asc");
  const [page, setPage] = useState(1);
  const [tabel, setTabel] = useState<TabelKecamatan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [muatUlang, setMuatUlang] = useState(0);
  const [mengunduh, setMengunduh] = useState(false);
  const [unduhError, setUnduhError] = useState<string | null>(null);

  const namaKlaster = new Map(
    profil.map((item) => [item.nomor_cluster, item.nama_cluster]),
  );

  useEffect(() => {
    setPage(1);
  }, [filters, urut, arah]);

  useEffect(() => {
    const controller = new AbortController();
    let aktif = true;
    setLoading(true);
    getKecamatanTabel(
      filters,
      {
        cari: cari.trim() || undefined,
        urut,
        arah,
        page,
        per_halaman: PER_HALAMAN,
        ...(tahun !== undefined ? { tahun } : {}),
      },
      controller.signal,
    )
      .then((data) => {
        if (aktif) {
          setTabel(data);
          setError(null);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (aktif) {
          setError(
            error instanceof Error ? error.message : "Gagal memuat tabel kecamatan.",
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
  }, [filters, cari, urut, arah, page, muatUlang, tahun]);

  const handleUrut = (key: UrutanTabel) => {
    if (key === urut) {
      setArah((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setUrut(key);
      setArah("asc");
    }
    setPage(1);
  };

  const kosongGlobal = !loading && tabel !== null && tabel.total === 0 && !cari.trim();

  const handleUnduh = async () => {
    setMengunduh(true);
    setUnduhError(null);
    try {
      const rows = await getKecamatan(filters, undefined, tahun);
      const isi = buatCsvDashboard(rows, profil, { tahun, cari });
      const namaBerkas = `data-pertanian-aceh${tahun ? `-${tahun}` : ""}.csv`;
      unduhTeksCsv(namaBerkas, isi);
    } catch (err: unknown) {
      setUnduhError(
        err instanceof Error ? err.message : "Gagal mengunduh data.",
      );
    } finally {
      setMengunduh(false);
    }
  };

  return (
    <section
      aria-label="Tabel kecamatan"
      className="rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-hijauTua">Tabel Kecamatan</h2>
          <p className="text-sm text-hijauMenengah">
            {tabel
              ? `${formatAngkaId(tabel.total)} kecamatan`
              : "Memuat tabel…"}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="cari-tabel" className="mb-1 block text-sm font-semibold text-hijauTua">
              Cari di tabel
            </label>
            <input
              id="cari-tabel"
              type="search"
              value={cari}
              placeholder="Nama kecamatan atau kabupaten"
              onChange={(event) => {
                setCari(event.target.value);
                setPage(1);
              }}
              className="w-64 max-w-full rounded-lg border-2 border-hijauMenengah bg-white px-3 py-2 text-hijauTua shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            />
          </div>
          <button
            type="button"
            onClick={handleUnduh}
            disabled={mengunduh || loading}
            className="rounded-lg bg-hijauMenengah px-3.5 py-2 font-semibold text-white shadow-sm transition hover:bg-hijauTua disabled:cursor-wait disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            {mengunduh ? "Mengunduh…" : "Unduh CSV"}
          </button>
        </div>
      </div>

      {error && (
        <ErrorBox
          message={error}
          onRetry={() => setMuatUlang((n) => n + 1)}
          className="mt-3"
        />
      )}

      {unduhError && <ErrorBox message={unduhError} className="mt-3" />}

      {kosongGlobal ? (
        <div className="py-8 text-center">
          <p className="font-semibold text-hijauTua">
            Tidak ada kecamatan yang cocok dengan filter
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 rounded-lg bg-emas px-4 py-2 font-semibold text-hijauTua shadow-sm transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Atur ulang
          </button>
        </div>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Daftar kecamatan dengan kode, nama, kabupaten, klaster, total usaha,
                persen gurem pangan, dan kategori gurem
              </caption>
              <thead>
                <tr className="border-b-2 border-hijauMenengah text-hijauTua">
                  {KOLOM.map((kolom) => {
                    const aktif = kolom.sortable && urut === kolom.key;
                    return (
                      <th
                        key={kolom.key}
                        scope="col"
                        aria-sort={
                          aktif ? (arah === "asc" ? "ascending" : "descending") : undefined
                        }
                        className="px-2 py-2 font-bold"
                      >
                        {kolom.sortable ? (
                          <button
                            type="button"
                            onClick={() => handleUrut(kolom.key as UrutanTabel)}
                            aria-label={`Urutkan berdasarkan ${kolom.label}`}
                            className="font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                          >
                            {kolom.label}
                            {aktif ? (arah === "asc" ? " ▲" : " ▼") : ""}
                          </button>
                        ) : (
                          kolom.label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={KOLOM.length} className="px-2 py-6 text-center text-hijauMenengah">
                      Memuat tabel…
                    </td>
                  </tr>
                )}
                {!loading &&
                  tabel?.data.map((row) => (
                    <tr key={row.kode} className="border-b border-hijauTua/10 text-hijauTua">
                      <td className="px-2 py-2 font-mono text-xs">{row.kode}</td>
                      <td className="px-2 py-2 font-semibold">{row.nama}</td>
                      <td className="px-2 py-2">{row.kabupaten ?? "—"}</td>
                      <td className="px-2 py-2">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: warnaKlaster(row.klaster) }}
                            aria-hidden="true"
                          />
                          {row.klaster !== null
                            ? `${row.klaster}${namaKlaster.get(row.klaster) ? ` — ${namaKlaster.get(row.klaster)}` : ""}`
                            : "—"}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right">{formatAngkaId(row.total_usaha)}</td>
                      <td className="px-2 py-2 text-right">
                        {formatPersenId(row.persen_gurem_pangan)}
                      </td>
                      <td className="px-2 py-2">{row.kategori_gurem}</td>
                    </tr>
                  ))}
                {!loading && tabel !== null && tabel.total === 0 && cari.trim() && (
                  <tr>
                    <td colSpan={KOLOM.length} className="px-2 py-6 text-center text-hijauMenengah">
                      Tidak ada kecamatan yang cocok dengan pencarian
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <nav aria-label="Paginasi tabel" className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={!tabel || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border-2 border-hijauMenengah bg-white px-3 py-2 font-semibold text-hijauTua shadow-sm disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Sebelumnya
            </button>
            <span className="text-sm text-hijauMenengah" aria-live="polite">
              Halaman {formatAngkaId(page)} dari{" "}
              {formatAngkaId(tabel?.jumlah_halaman ?? 0)}
            </span>
            <button
              type="button"
              aria-label="Halaman berikutnya"
              disabled={!tabel || page >= tabel.jumlah_halaman}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border-2 border-hijauMenengah bg-white px-3 py-2 font-semibold text-hijauTua shadow-sm disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Berikutnya
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
