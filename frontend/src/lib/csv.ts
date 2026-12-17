/** Pembuat dan pengunduh CSV untuk dashboard publik. */

import type { ProfilKlaster, TitikKecamatan } from "../api";
import { formatAngkaId, formatDesimalId, formatPersenId } from "./format";

export interface OpsiCsvDashboard {
  tahun?: number | null;
  cari?: string;
}

function escapeCsv(nilai: string): string {
  if (/[",\r\n]/.test(nilai)) {
    return `"${nilai.replaceAll('"', '""')}"`;
  }
  return nilai;
}

function barisCsv(nilai: Array<string | number | null | undefined>): string {
  return nilai
    .map((item) => escapeCsv(item == null ? "" : String(item)))
    .join(",");
}

function kunciSubsektor(profil: ProfilKlaster[]): string[] {
  const terlihat = new Set<string>();
  for (const item of profil) {
    for (const nama of Object.keys(item.komposisi_usaha_persen)) {
      terlihat.add(nama);
    }
  }
  return [...terlihat];
}

export function buatCsvDashboard(
  rows: TitikKecamatan[],
  profil: ProfilKlaster[],
  opsi: OpsiCsvDashboard = {},
): string {
  const namaKlaster = new Map(
    profil.map((item) => [item.nomor_cluster, item.nama_cluster]),
  );
  const needle = (opsi.cari ?? "").trim().toLowerCase();
  const rowsTerfilter = needle
    ? rows.filter(
        (row) =>
          row.nama.toLowerCase().includes(needle) ||
          (row.kabupaten ?? "").toLowerCase().includes(needle),
      )
    : rows;

  const baris: string[] = [];
  baris.push(barisCsv(["Dashboard Usaha Pertanian Aceh"]));
  if (opsi.tahun != null) {
    baris.push(barisCsv(["Tahun", opsi.tahun]));
  }
  if (needle) {
    baris.push(barisCsv(["Pencarian tabel", opsi.cari?.trim() ?? ""]));
  }

  baris.push("");
  baris.push(barisCsv(["Tabel Kecamatan"]));
  baris.push(
    barisCsv([
      "Kode",
      "Nama Kecamatan",
      "Kabupaten/Kota",
      "Nomor Klaster",
      "Nama Klaster",
      "Total Usaha",
      "Persen Gurem Pangan",
      "Kategori Gurem",
    ]),
  );
  for (const row of rowsTerfilter) {
    const nama =
      row.klaster !== null
        ? (namaKlaster.get(row.klaster) ?? `Klaster ${row.klaster}`)
        : "";
    baris.push(
      barisCsv([
        row.kode,
        row.nama,
        row.kabupaten ?? "",
        row.klaster ?? "",
        nama,
        formatAngkaId(row.total_usaha),
        formatPersenId(row.persen_gurem_pangan),
        row.kategori_gurem,
      ]),
    );
  }

  const subsektor = kunciSubsektor(profil);
  baris.push("");
  baris.push(barisCsv(["Ringkasan Klaster"]));
  baris.push(
    barisCsv([
      "Nomor Klaster",
      "Nama Klaster",
      "Deskripsi",
      "Jumlah Kecamatan",
      "Rata-rata Gurem Pangan",
      ...subsektor.map((nama) => `Usaha ${nama} (%)`),
    ]),
  );
  for (const item of profil) {
    baris.push(
      barisCsv([
        item.nomor_cluster,
        item.nama_cluster,
        item.deskripsi,
        item.jumlah_kecamatan,
        formatPersenId(item.rata_rata_persen_gurem_pangan ?? 0),
        ...subsektor.map((nama) =>
          formatDesimalId(item.komposisi_usaha_persen[nama] ?? 0),
        ),
      ]),
    );
  }

  return baris.join("\r\n");
}

export function unduhTeksCsv(namaBerkas: string, isiCsv: string): void {
  const blob = new Blob(["\uFEFF", isiCsv], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = namaBerkas;
  tautan.style.display = "none";
  document.body.appendChild(tautan);
  tautan.click();
  document.body.removeChild(tautan);
  URL.revokeObjectURL(url);
}
