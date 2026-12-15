import type {
  KomposisiKabupaten,
  ProfilKlaster,
  SubsektorDominan,
} from "../api";
import { URUTAN_SUBSEKTOR } from "../constants";
import { formatPersenId } from "./format";

export interface BarisProfilKlaster {
  nama: string;
  nomor_cluster: number;
  kosong: boolean;
  [subsektor: string]: number | string | boolean;
}

/**
 * Ubah respons profil klaster menjadi seri bar bertumpuk 100%.
 * Urutan baris mengikuti nomor klaster; urutan subsektor mengikuti
 * URUTAN_SUBSEKTOR; nilai dinormalkan agar tiap baris berjumlah 100.
 */
export function seriProfilKlaster(
  profil: ProfilKlaster[],
): BarisProfilKlaster[] {
  return [...profil]
    .sort((a, b) => a.nomor_cluster - b.nomor_cluster)
    .map((item) => {
      const mentah = URUTAN_SUBSEKTOR.map(
        (nama) => item.komposisi_usaha_persen[nama] ?? 0,
      );
      const total = mentah.reduce((sum, v) => sum + v, 0);
      const row: BarisProfilKlaster = {
        nama: `Klaster ${item.nomor_cluster}`,
        nomor_cluster: item.nomor_cluster,
        kosong: item.jumlah_kecamatan === 0,
      };
      URUTAN_SUBSEKTOR.forEach((nama, i) => {
        row[nama] = total > 0 ? (mentah[i] / total) * 100 : 0;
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
