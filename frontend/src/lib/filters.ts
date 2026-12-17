/**
 * Modul filter terpusat: satu tipe filter untuk semua komponen,
 * nilai bawaan, dan konversi ke/dari query string URL.
 * Klaster "0" adalah nilai valid; nilai tidak valid di URL diabaikan.
 */

export interface FilterState {
  q: string;
  kabupaten: string;
  klaster: string;
  kategori_gurem: string;
  kode: string;
}

export type TabAktif = "gambaran" | "jelajah";

export const FILTER_AWAL: FilterState = {
  q: "",
  kabupaten: "",
  klaster: "",
  kategori_gurem: "",
  kode: "",
};

const KATEGORI_VALID = ["Rendah", "Sedang", "Tinggi"];

export function filterAktif(filters: FilterState): boolean {
  return Boolean(
    filters.q.trim() ||
      filters.kabupaten ||
      filters.klaster !== "" ||
      filters.kategori_gurem ||
      filters.kode,
  );
}

export function filterKeQueryString(
  filters: FilterState,
  tab: TabAktif = "gambaran",
  tahun: number | null = null,
): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.kabupaten) params.set("kabupaten", filters.kabupaten);
  if (filters.klaster !== "") params.set("klaster", filters.klaster);
  if (filters.kategori_gurem) params.set("kategori_gurem", filters.kategori_gurem);
  if (filters.kode) params.set("kode", filters.kode);
  if (tahun !== null) params.set("tahun", String(tahun));
  if (tab === "jelajah") params.set("tab", "jelajah");
  return params.toString();
}

function paramDari(
  input: string | URLSearchParams,
  nama: string,
): string {
  const params =
    typeof input === "string" ? new URLSearchParams(input) : input;
  return (params.get(nama) ?? "").trim();
}

export function filterDariQueryString(
  input: string | URLSearchParams,
): FilterState {
  const klasterMentah = paramDari(input, "klaster");
  const kategoriMentah = paramDari(input, "kategori_gurem").toLowerCase();
  const kodeMentah = paramDari(input, "kode");
  return {
    q: paramDari(input, "q"),
    kabupaten: paramDari(input, "kabupaten"),
    klaster: ["0", "1", "2", "3"].includes(klasterMentah) ? klasterMentah : "",
    kategori_gurem:
      KATEGORI_VALID.find((k) => k.toLowerCase() === kategoriMentah) ?? "",
    kode: /^\d{7}$/.test(kodeMentah) ? kodeMentah : "",
  };
}

export function tabDariQueryString(
  input: string | URLSearchParams,
): TabAktif {
  return paramDari(input, "tab") === "jelajah" ? "jelajah" : "gambaran";
}

export function tahunDariQueryString(
  input: string | URLSearchParams,
): number | null {
  const mentah = paramDari(input, "tahun");
  if (!/^\d{4}$/.test(mentah)) return null;
  const tahun = Number(mentah);
  return tahun >= 1900 && tahun <= 2100 ? tahun : null;
}

export function keadaanDariQueryString(input: string | URLSearchParams): {
  filters: FilterState;
  tab: TabAktif;
} {
  return {
    filters: filterDariQueryString(input),
    tab: tabDariQueryString(input),
  };
}
