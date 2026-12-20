import type {
  KomposisiKabupaten,
  ProfilKlaster,
  SubsektorDominan,
} from "../api";
import {
  URUTAN_SUBSEKTOR,
  WARNA_SUBSEKTOR,
  WARNA_TEKS_TERANG,
} from "../constants";

/** Warna teks gelap untuk label di atas segmen terang (dari konstanta). */
const WARNA_TEKS_GELAP = WARNA_SUBSEKTOR["Perkebunan"];

function luminansiRelatif(hex: string): number {
  const kanalin = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = kanalin.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/** Pilih teks putih atau hijau tua — mana yang lebih kontras di atas warna segmen. */
export function warnaTeksBerkontras(warnaLatar: string): string {
  const kontras = (a: number, b: number) => {
    const [terang, gelap] = a > b ? [a, b] : [b, a];
    return (terang + 0.05) / (gelap + 0.05);
  };
  const latar = luminansiRelatif(warnaLatar);
  const putih = kontras(latar, 1);
  const gelap = kontras(latar, luminansiRelatif(WARNA_TEKS_GELAP));
  return putih >= gelap ? WARNA_TEKS_TERANG : WARNA_TEKS_GELAP;
}
import { formatPersenId } from "./format";

export interface BarisProfilKlaster {
  nama: string;
  nomor_cluster: number;
  nama_cluster: string;
  kosong: boolean;
  [subsektor: string]: number | string | boolean;
}

/**
 * Ubah respons profil klaster menjadi seri bar bertumpuk.
 * Urutan baris mengikuti nomor klaster; urutan subsektor mengikuti
 * URUTAN_SUBSEKTOR; nilai API ditampilkan apa adanya (tidak dinormalkan
 * ulang di frontend — Recharts menskalakan bar ke 100% saat menggambar).
 */
export function seriProfilKlaster(
  profil: ProfilKlaster[],
): BarisProfilKlaster[] {
  return [...profil]
    .sort((a, b) => a.nomor_cluster - b.nomor_cluster)
    .map((item) => {
      const row: BarisProfilKlaster = {
        nama: `Klaster ${item.nomor_cluster}`,
        nomor_cluster: item.nomor_cluster,
        nama_cluster: item.nama_cluster,
        kosong: item.jumlah_kecamatan === 0,
      };
      URUTAN_SUBSEKTOR.forEach((nama) => {
        row[nama] = item.komposisi_usaha_persen[nama] ?? 0;
      });
      return row;
    });
}

export interface BarisKabupaten {
  nama: string;
  [klaster: string]: number | string;
}

/** Ubah respons komposisi kabupaten menjadi seri per klaster 0–3 (urutan API dipertahankan). */
export function seriKomposisiKabupaten(
  rows: KomposisiKabupaten[],
): BarisKabupaten[] {
  return rows.map((row) => ({
    nama: row.nama,
    "Klaster 0": row.per_klaster["0"] ?? 0,
    "Klaster 1": row.per_klaster["1"] ?? 0,
    "Klaster 2": row.per_klaster["2"] ?? 0,
    "Klaster 3": row.per_klaster["3"] ?? 0,
  }));
}

/** Label di dalam segmen bar hanya bila segmen cukup lebar. */
export function labelSegmenTampil(value: number, lebarPixel: number): boolean {
  return value > 0 && lebarPixel >= 34;
}

/** Label donat hanya pada irisan minimal 5%. */
export function labelDonatTampil(persen: number): boolean {
  return persen >= 5;
}

export function ringkasanProfil(profil: ProfilKlaster[]): string {
  return profil
    .map(
      (item) =>
        `Klaster ${item.nomor_cluster} ${item.nama_cluster}: ${item.jumlah_kecamatan} kecamatan`,
    )
    .join("; ");
}

export function ringkasanDominan(rows: SubsektorDominan[]): string {
  return rows
    .map(
      (item) =>
        `${item.subsektor}: ${item.jumlah_kecamatan} kecamatan (${formatPersenId(item.persen)})`,
    )
    .join("; ");
}
