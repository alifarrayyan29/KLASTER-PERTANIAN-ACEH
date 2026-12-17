import { describe, expect, it } from "vitest";

import type { ProfilKlaster, TitikKecamatan } from "../api";
import { buatCsvDashboard } from "./csv";

const rows: TitikKecamatan[] = [
  {
    kode: "1101010",
    nama: "Teupah Selatan",
    kabupaten: "Simeulue",
    latitude: 5.5,
    longitude: 95.5,
    klaster: 0,
    total_usaha: 1000,
    persen_gurem_pangan: 50,
    kategori_gurem: "Rendah",
  },
  {
    kode: "1101051",
    nama: "Sawang",
    kabupaten: "Aceh Utara",
    latitude: 5,
    longitude: 97,
    klaster: 1,
    total_usaha: 2500,
    persen_gurem_pangan: 75.5,
    kategori_gurem: "Sedang",
  },
];

const profil: ProfilKlaster[] = [
  {
    nomor_cluster: 0,
    nama_cluster: "Lumbung Pangan",
    deskripsi: "sentra tanaman pangan, spesialis padi",
    jumlah_kecamatan: 89,
    komposisi_usaha_persen: {
      "Tanaman Pangan": 50.52,
      Hortikultura: 10.42,
    },
    rata_rata_persen_gurem_pangan: 63.8,
  },
  {
    nomor_cluster: 1,
    nama_cluster: "Diversifikasi",
    deskripsi: 'klaster "campuran"',
    jumlah_kecamatan: 40,
    komposisi_usaha_persen: {
      "Tanaman Pangan": 20,
      Hortikultura: 30,
    },
    rata_rata_persen_gurem_pangan: 55.25,
  },
];

describe("buatCsvDashboard", () => {
  it("menyusun tabel kecamatan dan ringkasan klaster dalam satu CSV", () => {
    const csv = buatCsvDashboard(rows, profil, { tahun: 2024 });
    expect(csv).toContain("Dashboard Usaha Pertanian Aceh");
    expect(csv).toContain("Tahun,2024");
    expect(csv).toContain("Tabel Kecamatan");
    expect(csv).toContain(
      "Kode,Nama Kecamatan,Kabupaten/Kota,Nomor Klaster,Nama Klaster,Total Usaha,Persen Gurem Pangan,Kategori Gurem",
    );
    expect(csv).toContain(
      "1101010,Teupah Selatan,Simeulue,0,Lumbung Pangan,1.000,\"50,00%\",Rendah",
    );
    expect(csv).toContain(
      "1101051,Sawang,Aceh Utara,1,Diversifikasi,2.500,\"75,50%\",Sedang",
    );
    expect(csv).toContain("Ringkasan Klaster");
    expect(csv).toContain(
      '0,Lumbung Pangan,"sentra tanaman pangan, spesialis padi",89,"63,80%","50,52","10,42"',
    );
    expect(csv).toContain(
      '1,Diversifikasi,"klaster ""campuran""",40,"55,25%","20,00","30,00"',
    );
  });

  it("menyaring baris mengikuti pencarian tabel tanpa mengubah baris lain", () => {
    const csv = buatCsvDashboard(rows, profil, { tahun: 2024, cari: "sawang" });
    expect(csv).toContain("Pencarian tabel,sawang");
    expect(csv).not.toContain("1101010,Teupah Selatan");
    expect(csv).toContain("1101051,Sawang");
    expect(csv).toContain("0,Lumbung Pangan");
  });
});
