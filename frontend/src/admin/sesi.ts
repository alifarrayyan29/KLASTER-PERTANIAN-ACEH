/**
 * Penyimpanan sesi admin.
 *
 * Token disimpan di memori dan sessionStorage (BUKAN localStorage) agar
 * hilang saat tab/browser ditutup. Sandi tidak pernah disimpan di sini.
 */
import { useEffect, useState } from "react";

export const KUNCI_TOKEN_ADMIN = "admin_token";
export const KUNCI_KEDALUWARSA_ADMIN = "admin_kedaluwarsa";
export const DURASI_SESI_DETIK = 15 * 60;

export type AlasanAkhirSesi = "kedaluwarsa" | "sesi-berakhir" | "keluar";

let tokenMemori: string | null = null;
let kedaluwarsaMemori = 0;
let alasanAkhir: AlasanAkhirSesi | null = null;
const pendengar = new Set<() => void>();

function penyimpanan(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function bacaKedaluwarsa(mentah: string | null): number {
  if (!mentah) return 0;
  const nilai = Number(mentah);
  return Number.isFinite(nilai) ? nilai : 0;
}

function muatDariPenyimpanan(): void {
  const storage = penyimpanan();
  if (!storage) return;
  const token = storage.getItem(KUNCI_TOKEN_ADMIN);
  const kedaluwarsa = bacaKedaluwarsa(storage.getItem(KUNCI_KEDALUWARSA_ADMIN));
  if (!token || kedaluwarsa <= 0) {
    tokenMemori = null;
    kedaluwarsaMemori = 0;
    return;
  }
  tokenMemori = token;
  kedaluwarsaMemori = kedaluwarsa;
}

function beriTahu(): void {
  pendengar.forEach((langganan) => langganan());
}

function bersihkanPenyimpanan(): void {
  const storage = penyimpanan();
  if (!storage) return;
  storage.removeItem(KUNCI_TOKEN_ADMIN);
  storage.removeItem(KUNCI_KEDALUWARSA_ADMIN);
}

export function langgananSesi(listener: () => void): () => void {
  pendengar.add(listener);
  return () => {
    pendengar.delete(listener);
  };
}

/** Token yang masih berlaku; null bila belum ada atau sudah kedaluwarsa. */
export function dapatkanToken(): string | null {
  if (!tokenMemori) return null;
  if (Date.now() >= kedaluwarsaMemori) return null;
  return tokenMemori;
}

/** Deteksi token kedaluwarsa lalu hapus sesi dan beri tahu pendengar. */
export function periksaKedaluwarsa(): boolean {
  if (tokenMemori && Date.now() >= kedaluwarsaMemori) {
    akhiriSesi("kedaluwarsa");
    return true;
  }
  return false;
}

export function simpanSesi(token: string, expiresInDetik?: number | null): void {
  const durasiDetik =
    typeof expiresInDetik === "number" && Number.isFinite(expiresInDetik)
      ? expiresInDetik
      : DURASI_SESI_DETIK;
  tokenMemori = token;
  kedaluwarsaMemori = Date.now() + durasiDetik * 1000;
  alasanAkhir = null;
  const storage = penyimpanan();
  if (storage) {
    storage.setItem(KUNCI_TOKEN_ADMIN, token);
    storage.setItem(KUNCI_KEDALUWARSA_ADMIN, String(kedaluwarsaMemori));
  }
  beriTahu();
}

/** Hapus sesi tanpa menandai alasan (dipakai setelah selesai/bersih-bersih). */
export function hapusSesi(): void {
  tokenMemori = null;
  kedaluwarsaMemori = 0;
  alasanAkhir = null;
  bersihkanPenyimpanan();
  beriTahu();
}

/** Akhiri sesi karena keluar, kedaluwarsa, atau 401 dari API. */
export function akhiriSesi(alasan: AlasanAkhirSesi): void {
  tokenMemori = null;
  kedaluwarsaMemori = 0;
  alasanAkhir = alasan;
  bersihkanPenyimpanan();
  beriTahu();
}

export function alasanAkhirSesi(): AlasanAkhirSesi | null {
  return alasanAkhir;
}

/** Pesan jelas yang dibawa ke halaman masuk saat dialihkan. */
export function pesanUntukMasuk(): string {
  if (alasanAkhir === "kedaluwarsa") {
    return "Sesi Anda telah berakhir karena token kedaluwarsa. Silakan masuk kembali.";
  }
  if (alasanAkhir === "sesi-berakhir") {
    return "Sesi Anda telah berakhir. Silakan masuk kembali.";
  }
  if (alasanAkhir === "keluar") {
    return "Anda telah keluar dari halaman admin.";
  }
  // Token kedaluwarsa yang belum sempat dibersihkan efek.
  const storage = penyimpanan();
  const tokenLama = storage?.getItem(KUNCI_TOKEN_ADMIN);
  const kedaluwarsa = bacaKedaluwarsa(
    storage?.getItem(KUNCI_KEDALUWARSA_ADMIN) ?? null,
  );
  if (tokenLama && kedaluwarsa > 0 && Date.now() >= kedaluwarsa) {
    return "Sesi Anda telah berakhir karena token kedaluwarsa. Silakan masuk kembali.";
  }
  return "Silakan masuk untuk membuka halaman admin.";
}

function sisaWaktuSesi(): number {
  if (!tokenMemori) return 0;
  return Math.max(0, kedaluwarsaMemori - Date.now());
}

/** Token reaktif untuk komponen admin; otomatis membersihkan sesi kedaluwarsa. */
export function useSesiAdmin(): string | null {
  const [token, setToken] = useState<string | null>(() => {
    muatDariPenyimpanan();
    return dapatkanToken();
  });

  useEffect(() => {
    const perbarui = () => setToken(dapatkanToken());
    const lepas = langgananSesi(perbarui);
    periksaKedaluwarsa();
    perbarui();
    if (!token) {
      return lepas;
    }
    const sisa = sisaWaktuSesi();
    if (sisa <= 0) {
      akhiriSesi("kedaluwarsa");
      return lepas;
    }
    const timer = window.setTimeout(() => akhiriSesi("kedaluwarsa"), sisa);
    return () => {
      lepas();
      window.clearTimeout(timer);
    };
  }, [token]);

  return token;
}
