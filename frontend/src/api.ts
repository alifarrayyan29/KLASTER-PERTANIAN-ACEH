/**
 * Klien API tipis. Alamat API dibaca dari VITE_API_BASE_URL
 * (bawaan http://localhost:8000 untuk pengembangan lokal).
 */

import { API_BASE_URL } from "./lib/apiBase";
import type { FilterState } from "./lib/filters";

export type { FilterState } from "./lib/filters";

export interface OpsiKabupaten {
  kode: string;
  nama: string;
}

export interface OpsiKlaster {
  nomor_cluster: number;
  nama_cluster: string;
  deskripsi: string;
}

export interface OpsiKecamatan {
  kode: string;
  nama: string;
  kabupaten: string | null;
}

export interface FilterOpsi {
  kabupaten: OpsiKabupaten[];
  klaster: OpsiKlaster[];
  kategori_gurem: string[];
  kecamatan: OpsiKecamatan[];
}

export interface Ringkasan {
  jumlah_kecamatan: number;
  jumlah_kabupaten: number;
  rata_rata_persen_gurem_pangan: number;
  total_usaha_tanaman_pangan: number;
}

export interface InfoTahun {
  daftar_tahun: number[];
  tahun_bawaan: number | null;
}

export interface TitikKecamatan {
  kode: string;
  nama: string;
  kabupaten: string | null;
  latitude: number | null;
  longitude: number | null;
  klaster: number | null;
  total_usaha: number;
  persen_gurem_pangan: number;
  kategori_gurem: string;
}

export interface ProfilKlaster {
  nomor_cluster: number;
  nama_cluster: string;
  deskripsi: string;
  jumlah_kecamatan: number;
  komposisi_usaha_persen: Record<string, number>;
  rata_rata_persen_gurem_pangan?: number;
}

export type UrutanTabel =
  | "nama"
  | "kabupaten"
  | "klaster"
  | "total_usaha"
  | "persen_gurem_pangan"
  | "kategori_gurem";

export interface TabelKecamatanParams {
  cari?: string;
  urut?: UrutanTabel;
  arah?: "asc" | "desc";
  page?: number;
  per_halaman?: number;
  tahun?: number;
}

export interface TabelKecamatan {
  data: TitikKecamatan[];
  total: number;
  page: number;
  per_halaman: number;
  jumlah_halaman: number;
}

export interface KomposisiKabupaten {
  nama: string;
  per_klaster: Record<string, number>;
}

export interface SubsektorDominan {
  subsektor: string;
  jumlah_kecamatan: number;
  persen: number;
}

export interface Temuan {
  klaster: number | null;
  nama_cluster?: string | null;
  deskripsi?: string | null;
  rata_rata_klaster?: number | null;
  rata_rata_global?: number;
  teks: string;
}

export interface BatasFeatureCollection {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    geometry: unknown;
    properties: Record<string, unknown>;
  }>;
}

export interface Metode {
  tahun: number;
  algoritma: string;
  variansi_pca: number;
  persen_variansi_pca: number;
  silhouette: number;
  jumlah_cluster: number;
  jumlah_komponen_pca: number;
  jumlah_kecamatan: number;
  jumlah_indikator: number;
  tanggal_proses: string | null;
  status: string;
}

export function queryFilters(filters: FilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.kabupaten) params.set("kabupaten", filters.kabupaten);
  if (filters.klaster !== "") params.set("klaster", filters.klaster);
  if (filters.kategori_gurem) params.set("kategori_gurem", filters.kategori_gurem);
  if (filters.kode) params.set("kode", filters.kode);
  return params;
}

interface FetchOptions {
  filters?: FilterState;
  signal?: AbortSignal;
  tahun?: number | null;
}

async function fetchJson<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const params = options.filters
    ? queryFilters(options.filters)
    : new URLSearchParams();
  if (options.tahun != null) params.set("tahun", String(options.tahun));
  const query = params.toString();
  const url = `${API_BASE_URL}${path}${query ? `?${query}` : ""}`;
  let response: Response;
  try {
    response = await fetch(url, { signal: options.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new Error(`Gagal menghubungi server (${path}).`);
  }
  if (!response.ok) {
    throw new Error(`Permintaan ${path} gagal (${response.status}).`);
  }
  return (await response.json()) as T;
}

export function getTahun(signal?: AbortSignal): Promise<InfoTahun> {
  return fetchJson<InfoTahun>("/api/tahun", { signal });
}

export function getFilterOpsi(
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<FilterOpsi> {
  return fetchJson<FilterOpsi>("/api/filter-opsi", { signal, tahun });
}

export function getRingkasan(
  filters: FilterState,
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<Ringkasan> {
  return fetchJson<Ringkasan>("/api/ringkasan", { filters, signal, tahun });
}

export function getMetode(
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<Metode> {
  return fetchJson<Metode>("/api/metode", { signal, tahun });
}

export function getKomposisiKabupaten(
  filters: FilterState,
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<KomposisiKabupaten[]> {
  return fetchJson<KomposisiKabupaten[]>("/api/komposisi-kabupaten", {
    filters,
    signal,
    tahun,
  });
}

export function getSubsektorDominan(
  filters: FilterState,
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<SubsektorDominan[]> {
  return fetchJson<SubsektorDominan[]>("/api/subsektor-dominan", {
    filters,
    signal,
    tahun,
  });
}

export function getTemuan(
  filters: FilterState,
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<Temuan> {
  return fetchJson<Temuan>("/api/temuan", { filters, signal, tahun });
}

/** Semua batas kecamatan tanpa filter — untuk lapisan latar peta (dipanggil sekali). */
export function getBatas(
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<BatasFeatureCollection> {
  return fetchJson<BatasFeatureCollection>("/api/batas", { signal, tahun });
}

export function getKecamatan(
  filters: FilterState,
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<TitikKecamatan[]> {
  return fetchJson<TitikKecamatan[]>("/api/kecamatan", {
    filters,
    signal,
    tahun,
  });
}

export function getKecamatanTabel(
  filters: FilterState,
  params: TabelKecamatanParams = {},
  signal?: AbortSignal,
): Promise<TabelKecamatan> {
  const query = queryFilters(filters);
  if (params.cari) query.set("cari", params.cari);
  if (params.urut) query.set("urut", params.urut);
  if (params.arah) query.set("arah", params.arah);
  if (params.page !== undefined) query.set("page", String(params.page));
  if (params.per_halaman !== undefined)
    query.set("per_halaman", String(params.per_halaman));
  if (params.tahun !== undefined) query.set("tahun", String(params.tahun));
  const url = `${API_BASE_URL}/api/kecamatan/tabel?${query.toString()}`;
  return fetch(url, { signal })
    .then(async (response) => {
      if (!response.ok)
        throw new Error(`Permintaan /api/kecamatan/tabel gagal (${response.status}).`);
      return (await response.json()) as TabelKecamatan;
    })
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      if (error instanceof Error && error.message.startsWith("Permintaan")) throw error;
      throw new Error("Gagal menghubungi server (/api/kecamatan/tabel).");
    });
}

/** Profil klaster selalu tanpa filter klaster agar keempat baris tetap tampil. */
export function getProfilKlaster(
  filters: FilterState,
  signal?: AbortSignal,
  tahun?: number | null,
): Promise<ProfilKlaster[]> {
  return fetchJson<ProfilKlaster[]>("/api/profil-klaster", {
    filters: { ...filters, klaster: "" },
    signal,
    tahun,
  });
}
