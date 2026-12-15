/**
 * Klien API tipis. Alamat API dibaca dari VITE_API_BASE_URL
 * (bawaan http://localhost:8000 untuk pengembangan lokal).
 */

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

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
}

async function fetchJson<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const query = options.filters ? queryFilters(options.filters).toString() : "";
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

export function getFilterOpsi(signal?: AbortSignal): Promise<FilterOpsi> {
  return fetchJson<FilterOpsi>("/api/filter-opsi", { signal });
}

export function getRingkasan(
  filters: FilterState,
  signal?: AbortSignal,
): Promise<Ringkasan> {
  return fetchJson<Ringkasan>("/api/ringkasan", { filters, signal });
}

export function getMetode(signal?: AbortSignal): Promise<Metode> {
  return fetchJson<Metode>("/api/metode", { signal });
}

export function getKomposisiKabupaten(
  filters: FilterState,
  signal?: AbortSignal,
): Promise<KomposisiKabupaten[]> {
  return fetchJson<KomposisiKabupaten[]>("/api/komposisi-kabupaten", {
    filters,
    signal,
  });
}

export function getSubsektorDominan(
  filters: FilterState,
  signal?: AbortSignal,
): Promise<SubsektorDominan[]> {
  return fetchJson<SubsektorDominan[]>("/api/subsektor-dominan", {
    filters,
    signal,
  });
}

export function getTemuan(
  filters: FilterState,
  signal?: AbortSignal,
): Promise<Temuan> {
  return fetchJson<Temuan>("/api/temuan", { filters, signal });
}

/** Semua batas kecamatan tanpa filter — untuk lapisan latar peta (dipanggil sekali). */
export function getBatas(
  signal?: AbortSignal,
): Promise<BatasFeatureCollection> {
  return fetchJson<BatasFeatureCollection>("/api/batas", { signal });
}

export function getKecamatan(
  filters: FilterState,
  signal?: AbortSignal,
): Promise<TitikKecamatan[]> {
  return fetchJson<TitikKecamatan[]>("/api/kecamatan", { filters, signal });
}

/** Profil klaster selalu tanpa filter klaster agar keempat baris tetap tampil. */
export function getProfilKlaster(
  filters: FilterState,
  signal?: AbortSignal,
): Promise<ProfilKlaster[]> {
  return fetchJson<ProfilKlaster[]>("/api/profil-klaster", {
    filters: { ...filters, klaster: "" },
    signal,
  });
}
