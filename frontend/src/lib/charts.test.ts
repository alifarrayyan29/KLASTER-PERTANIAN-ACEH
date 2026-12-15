import { describe, expect, it } from "vitest";

import type { KomposisiKabupaten, ProfilKlaster } from "../api";
import {
  URUTAN_SUBSEKTOR,
  WARNA_SUBSEKTOR,
  WARNA_TEKS_TERANG,
} from "../constants";
import {
  labelDonatTampil,
  labelSegmenTampil,
  seriKomposisiKabupaten,
  seriProfilKlaster,
  warnaTeksBerkontras,
} from "./charts";

const profilTiruan: ProfilKlaster[] = [
  {
    nomor_cluster: 2,
    nama_cluster: "Klaster Dua",
    deskripsi: "b",
    jumlah_kecamatan: 76,
    komposisi_usaha_persen: {
      "Tanaman Pangan": 18.2,
      Hortikultura: 14.0,
      Perkebunan: 47.0,
      Peternakan: 14.9,
      Perikanan: 5.8,
    },
  },
  {
    nomor_cluster: 0,
    nama_cluster: "Klaster Nol",
    deskripsi: "a",
    jumlah_kecamatan: 89,
    komposisi_usaha_persen: {
      "Tanaman Pangan": 50.5,
      Hortikultura: 10.4,
      Perkebunan: 24.7,
      Peternakan: 14.0,
      Perikanan: 0.3,
    },
  },
  {
    nomor_cluster: 3,
    nama_cluster: "Klaster Tiga",
    deskripsi: "c",
    jumlah_kecamatan: 0,
    komposisi_usaha_persen: {},
  },
];

describe("seriProfilKlaster", () => {
  it("mengurutkan baris menurut nomor klaster dan subsektor menurut urutan baku", () => {
    const rows = seriProfilKlaster(profilTiruan);
    expect(rows.map((r) => r.nomor_cluster)).toEqual([0, 2, 3]);
    expect(Object.keys(rows[0]).filter((k) => URUTAN_SUBSEKTOR.includes(k as never)))
      .toEqual([...URUTAN_SUBSEKTOR]);
  });

  it("menampilkan nilai API apa adanya tanpa normalisasi ulang", () => {
    const rows = seriProfilKlaster(profilTiruan);
    expect(rows[0]["Tanaman Pangan"]).toBe(50.5);
    expect(rows[0].Hortikultura).toBe(10.4);
    expect(rows[0].Perkebunan).toBe(24.7);
    expect(rows[1]["Tanaman Pangan"]).toBe(18.2);
    expect(rows[1].Perkebunan).toBe(47.0);
  });

  it("menandai klaster tanpa kecamatan sebagai kosong", () => {
    const rows = seriProfilKlaster(profilTiruan);
    expect(rows[2].kosong).toBe(true);
    expect(rows[0].kosong).toBe(false);
  });
});

describe("seriKomposisiKabupaten", () => {
  it("memetakan per klaster 0–3 dengan urutan API dipertahankan", () => {
    const rows: KomposisiKabupaten[] = [
      { nama: "Aceh Utara", per_klaster: { "0": 17, "1": 9, "2": 0, "3": 1 } },
      { nama: "Lainnya", per_klaster: { "0": 16, "1": 48, "2": 58, "3": 20 } },
    ];
    expect(seriKomposisiKabupaten(rows)).toEqual([
      { nama: "Aceh Utara", "Klaster 0": 17, "Klaster 1": 9, "Klaster 2": 0, "Klaster 3": 1 },
      { nama: "Lainnya", "Klaster 0": 16, "Klaster 1": 48, "Klaster 2": 58, "Klaster 3": 20 },
    ]);
  });
});

describe("warna teks berkontras", () => {
  it("memilih teks gelap di atas segmen terang dan terang di atas segmen gelap", () => {
    expect(warnaTeksBerkontras(WARNA_SUBSEKTOR["Tanaman Pangan"])).toBe(
      WARNA_SUBSEKTOR["Perkebunan"],
    );
    expect(warnaTeksBerkontras(WARNA_SUBSEKTOR["Perkebunan"])).toBe(
      WARNA_TEKS_TERANG,
    );
    expect(warnaTeksBerkontras(WARNA_SUBSEKTOR["Peternakan"])).toBe(
      WARNA_TEKS_TERANG,
    );
  });
});

describe("ambang label", () => {
  it("label segmen bar hanya bila cukup lebar", () => {
    expect(labelSegmenTampil(20, 40)).toBe(true);
    expect(labelSegmenTampil(20, 10)).toBe(false);
    expect(labelSegmenTampil(0, 100)).toBe(false);
  });

  it("label donat hanya untuk irisan >= 5%", () => {
    expect(labelDonatTampil(5)).toBe(true);
    expect(labelDonatTampil(4.9)).toBe(false);
  });
});
