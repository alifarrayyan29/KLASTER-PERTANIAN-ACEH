/**
 * Klien API admin (Tahap 15a).
 *
 * Semua endpoint memakai token Bearer dari sesi admin. Bila API membalas 401,
 * sesi dihapus (memori + sessionStorage) sehingga RuteAdmin mengalihkan ke
 * halaman masuk dengan pesan "sesi berakhir".
 */
import { API_BASE_URL } from "../lib/apiBase";
import { akhiriSesi, dapatkanToken } from "./sesi";

export interface LoginResponse {
  access_token?: string;
  token?: string;
  token_type?: string;
  expires_in?: number;
}

export interface SumberData {
  id_sumber: number;
  nama_dataset: string;
  instansi: string;
  tanggal_akses: string;
}

export interface GalatValidasiImpor {
  baris: number;
  kolom: string;
  kode: string;
  pesan: string;
}

export interface PratinjauImpor {
  berkas: string;
  ukuran_byte: number;
  jumlah_baris: number;
  tahun_terdeteksi: number[];
  kode_tidak_dikenal: string[];
  galat: GalatValidasiImpor[];
  valid: boolean;
  kolom: string[];
  contoh_baris: string[][];
  kolom_hilang: string[];
  kolom_tambahan: string[];
}

export interface KolomSkemaImpor {
  nama: string;
  wajib: boolean;
  tipe: string;
  contoh: string;
  aturan: string;
}

export interface KomitImporPayload {
  berkas: File;
  mode: "tolak" | "timpa";
  idSumber?: number;
  sumberBaru?: {
    nama_dataset: string;
    instansi: string;
    url_sumber?: string;
  };
}

export interface KomitImpor {
  berkas: string;
  mode: "tolak" | "timpa";
  tahun: number | number[];
  tahun_terdeteksi: number[];
  jumlah_baris: number;
  baris_dihapus: number;
  id_sumber: number;
}

export interface RiwayatImpor {
  id_impor: number;
  berkas: string;
  tahun: number;
  jumlah_baris: number;
  id_sumber: number;
  pengguna: string;
  waktu: string;
}

export interface ProsesClusterRingkas {
  id_proses: number;
  tahun: number;
  jumlah_cluster: number;
  status: string;
  variansi_pca: number;
  silhouette: number;
  pseudocount: number;
  n_init: number;
  random_state: number;
  tanggal_proses: string | null;
  diterbitkan_pada: string | null;
  pesan_galat: string | null;
}

export interface RefCluster {
  nomor_cluster: number;
  nama_cluster: string;
  deskripsi: string;
}

export interface SebaranCluster {
  nomor_cluster: number;
  jumlah_kecamatan: number;
}

export interface ProsesClusterRinci extends ProsesClusterRingkas {
  algoritma: string;
  jumlah_kecamatan: number;
  sebaran: SebaranCluster[];
  ref_cluster: RefCluster[];
  nama_disalin: boolean;
}

export interface HasilJalankanCluster {
  id_proses: number;
  tahun: number;
  jumlah_cluster: number;
  status: string;
  pesan: string;
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly kode?: string;
  readonly detail?: unknown;

  constructor(status: number, pesan: string, kode?: string, detail?: unknown) {
    super(pesan);
    this.name = "AdminApiError";
    this.status = status;
    this.kode = kode;
    this.detail = detail;
  }
}

function ekstrakDetail(payload: unknown): { pesan?: string; kode?: string } {
  if (!payload || typeof payload !== "object") return {};
  const root = payload as Record<string, unknown>;
  const detail = root.detail;
  if (typeof detail === "string") {
    return { pesan: detail };
  }
  if (detail && typeof detail === "object" && !Array.isArray(detail)) {
    const obj = detail as Record<string, unknown>;
    return {
      pesan:
        typeof obj.pesan === "string"
          ? obj.pesan
          : typeof root.pesan === "string"
            ? root.pesan
            : undefined,
      kode: typeof obj.kode === "string" ? obj.kode : undefined,
    };
  }
  if (typeof root.pesan === "string") {
    return { pesan: root.pesan };
  }
  return {};
}

async function bacaGalat(response: Response): Promise<AdminApiError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const { pesan, kode } = ekstrakDetail(payload);
  return new AdminApiError(
    response.status,
    pesan ?? `Permintaan gagal (${response.status}).`,
    kode,
    payload,
  );
}

interface OpsiAdmin {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: FormData | Record<string, unknown>;
  signal?: AbortSignal;
}

async function adminFetch<T>(path: string, opsi: OpsiAdmin = {}): Promise<T> {
  const token = dapatkanToken();
  if (!token) {
    akhiriSesi("sesi-berakhir");
    throw new AdminApiError(401, "Sesi Anda telah berakhir. Silakan masuk kembali.");
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  let body: BodyInit | undefined;
  if (opsi.body instanceof FormData) {
    body = opsi.body;
  } else if (opsi.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opsi.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: opsi.method ?? "GET",
      headers,
      body,
      signal: opsi.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new AdminApiError(
      0,
      "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
    );
  }

  if (!response.ok) {
    const galat = await bacaGalat(response);
    if (response.status === 401) {
      akhiriSesi("sesi-berakhir");
    }
    throw galat;
  }

  return (await response.json()) as T;
}

async function adminFetchBlob(
  path: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const token = dapatkanToken();
  if (!token) {
    akhiriSesi("sesi-berakhir");
    throw new AdminApiError(401, "Sesi Anda telah berakhir. Silakan masuk kembali.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new AdminApiError(
      0,
      "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
    );
  }

  if (!response.ok) {
    const galat = await bacaGalat(response);
    if (response.status === 401) {
      akhiriSesi("sesi-berakhir");
    }
    throw galat;
  }

  return await response.blob();
}

/** Login admin: 401/429 ditampilkan langsung oleh halaman masuk. */
export async function loginAdmin(
  username: string,
  password: string,
): Promise<LoginResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    throw new AdminApiError(
      0,
      "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.",
    );
  }
  if (!response.ok) {
    throw await bacaGalat(response);
  }
  return (await response.json()) as LoginResponse;
}

export function daftarSumberData(signal?: AbortSignal): Promise<SumberData[]> {
  return adminFetch<SumberData[]>("/api/admin/sumber-data", { signal });
}

export function pratinjauImpor(
  berkas: File,
  mode?: "tolak" | "timpa",
  signal?: AbortSignal,
): Promise<PratinjauImpor> {
  const form = new FormData();
  form.append("berkas", berkas);
  if (mode) form.append("mode", mode);
  return adminFetch<PratinjauImpor>("/api/admin/impor/pratinjau", {
    method: "POST",
    body: form,
    signal,
  });
}

export function komitImpor(payload: KomitImporPayload): Promise<KomitImpor> {
  const form = new FormData();
  form.append("berkas", payload.berkas);
  form.append("mode", payload.mode);
  if (payload.sumberBaru) {
    form.append("nama_dataset", payload.sumberBaru.nama_dataset);
    form.append("instansi", payload.sumberBaru.instansi);
    const url = payload.sumberBaru.url_sumber?.trim();
    if (url) form.append("url_sumber", url);
  } else if (payload.idSumber !== undefined) {
    form.append("id_sumber", String(payload.idSumber));
  }
  return adminFetch<KomitImpor>("/api/admin/impor/komit", {
    method: "POST",
    body: form,
  });
}

export function riwayatImpor(signal?: AbortSignal): Promise<RiwayatImpor[]> {
  return adminFetch<RiwayatImpor[]>("/api/admin/impor/riwayat", { signal });
}

export function daftarKolomImpor(
  signal?: AbortSignal,
): Promise<KolomSkemaImpor[]> {
  return adminFetch<KolomSkemaImpor[]>("/api/admin/impor/skema", { signal });
}

export function unduhTemplateImpor(
  jenis: "kosong" | "contoh",
  signal?: AbortSignal,
): Promise<Blob> {
  return adminFetchBlob(
    `/api/admin/impor/template?jenis=${encodeURIComponent(jenis)}`,
    signal,
  );
}

export function unduhDaftarKodeWilayah(signal?: AbortSignal): Promise<Blob> {
  return adminFetchBlob("/api/admin/impor/kode-wilayah", signal);
}

export function daftarProsesKlaster(
  signal?: AbortSignal,
): Promise<ProsesClusterRingkas[]> {
  return adminFetch<ProsesClusterRingkas[]>("/api/admin/cluster", { signal });
}

export function rinciProsesKlaster(
  idProses: number,
  signal?: AbortSignal,
): Promise<ProsesClusterRinci> {
  return adminFetch<ProsesClusterRinci>(`/api/admin/cluster/${idProses}`, {
    signal,
  });
}

export function jalankanKlaster(
  tahun: number,
  jumlahCluster: number,
): Promise<HasilJalankanCluster> {
  return adminFetch<HasilJalankanCluster>("/api/admin/cluster/jalankan", {
    method: "POST",
    body: { tahun, jumlah_cluster: jumlahCluster },
  });
}

export function suntingRefKlaster(
  idProses: number,
  refs: RefCluster[],
): Promise<ProsesClusterRinci> {
  return adminFetch<ProsesClusterRinci>(`/api/admin/cluster/${idProses}/ref`, {
    method: "PATCH",
    body: { ref_cluster: refs },
  });
}

export function terbitkanProses(
  idProses: number,
): Promise<ProsesClusterRinci> {
  return adminFetch<ProsesClusterRinci>(
    `/api/admin/cluster/${idProses}/terbitkan`,
    { method: "POST" },
  );
}

export function hapusProses(idProses: number): Promise<{
  id_proses: number;
  dihapus: boolean;
}> {
  return adminFetch(`/api/admin/cluster/${idProses}`, { method: "DELETE" });
}

const PESAN_KODE: Record<string, string> = {
  berkas_terlalu_besar: "Berkas melebihi batas 10 MB. Perkecil berkas lalu coba lagi.",
  format_berkas:
    "Format berkas tidak dikenali. Pastikan berkas CSV teks UTF-8 dengan pemisah koma.",
  berkas_kosong: "Berkas kosong. Pilih berkas CSV yang berisi data.",
  encoding_tidak_valid:
    "Isi berkas bukan teks UTF-8 yang valid. Simpan ulang berkas sebagai CSV UTF-8.",
  berkas_wajib: "Pilih berkas CSV terlebih dahulu.",
  pemisah_bukan_koma:
    "Pemisah kolom selain koma terdeteksi; simpan CSV dengan pemisah koma.",
  mode_tidak_valid: "Mode impor tidak dikenali. Pilih Tolak atau Timpa.",
  sumber_tidak_valid:
    "Pilih tepat satu sumber data: sumber yang sudah ada atau buat sumber baru.",
  id_sumber_tidak_dikenal:
    "Sumber data yang dipilih tidak ditemukan. Muat ulang halaman lalu pilih kembali.",
  sumber_baru_tidak_valid:
    "Sumber baru belum lengkap. Isi nama dataset dan instansi.",
  validasi_gagal:
    "Berkas masih memiliki galat validasi. Perbaiki berkas lalu pratinjau ulang.",
  konflik_data:
    "Data untuk tahun tersebut sudah ada. Gunakan mode Timpa bila ingin mengganti data tahun itu.",
  tahun_terbit_terkunci:
    "Tahun tersebut sudah memiliki proses klaster terbit sehingga datanya tidak dapat ditimpa.",
  komit_gagal:
    "Komit impor gagal dan seluruh perubahan telah dibatalkan. Coba lagi beberapa saat lagi.",
  proses_berjalan:
    "Masih ada proses klaster yang berjalan untuk tahun tersebut. Tunggu hingga selesai.",
  jumlah_cluster_melebihi_kecamatan:
    "Jumlah klaster melebihi banyak kecamatan yang tersedia pada tahun tersebut.",
  tahun_tidak_tersedia:
    "Data usaha pertanian untuk tahun tersebut belum tersedia.",
  status_tidak_valid:
    "Status proses tidak mengizinkan tindakan ini. Muat ulang halaman lalu periksa kembali.",
  status_terbit:
    "Proses yang sudah berstatus terbit tidak dapat disunting.",
  ref_tidak_ditemukan:
    "Nomor klaster tidak ditemukan pada proses ini. Muat ulang halaman lalu coba lagi.",
  ref_ganda: "Nomor klaster ganda pada data yang dikirim.",
  proses_tidak_ditemukan:
    "Proses klaster tidak ditemukan. Mungkin sudah dihapus.",
  rute_admin_tidak_dikenal: "Fitur admin yang diminta tidak ditemukan.",
};

/** Pesan galat ramah yang bisa ditindaklanjuti; detail teknis tidak ditampilkan. */
export function pesanGalatAdmin(error: unknown): string {
  if (!(error instanceof AdminApiError)) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return "";
    }
    return "Terjadi kesalahan tak terduga. Muat ulang halaman lalu coba lagi.";
  }
  if (error.status === 0) {
    return "Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.";
  }
  if (error.status === 401) {
    return "Sesi Anda telah berakhir. Silakan masuk kembali.";
  }
  if (error.status === 429) {
    return "Terlalu banyak percobaan, coba lagi beberapa menit.";
  }
  if (error.kode === "pemisah_bukan_koma") {
    return error.message.trim() !== ""
      ? error.message
      : PESAN_KODE.pemisah_bukan_koma;
  }
  if (error.status === 413 || error.kode === "berkas_terlalu_besar") {
    return PESAN_KODE.berkas_terlalu_besar;
  }
  if (error.status >= 500) {
    return "Terjadi gangguan di server. Coba lagi beberapa saat lagi.";
  }
  if (error.kode && PESAN_KODE[error.kode]) {
    return PESAN_KODE[error.kode];
  }
  if (error.status === 409) {
    return "Tindakan ini berbenturan dengan data yang ada. Muat ulang halaman lalu coba lagi.";
  }
  if (error.status === 422) {
    return "Isian belum valid. Periksa kembali formulir lalu coba lagi.";
  }
  if (error.status === 404) {
    return "Data yang diminta tidak ditemukan.";
  }
  return "Permintaan tidak dapat diproses. Periksa kembali isian lalu coba lagi.";
}
