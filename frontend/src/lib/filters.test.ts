import { describe, expect, it } from "vitest";

import {
  FILTER_AWAL,
  filterDariQueryString,
  filterKeQueryString,
  keadaanDariQueryString,
  tahunDariQueryString,
  type FilterState,
} from "./filters";

const lengkap: FilterState = {
  q: "Sawang",
  kabupaten: "Aceh Utara",
  klaster: "0",
  kategori_gurem: "Tinggi",
  kode: "1112031",
};

describe("lib/filters query string", () => {
  it("round trip mempertahankan semua nilai termasuk klaster 0", () => {
    const qs = filterKeQueryString(lengkap, "jelajah");
    expect(qs).toContain("klaster=0");
    expect(filterDariQueryString(qs)).toEqual(lengkap);
    expect(keadaanDariQueryString(`?${qs}`)).toEqual({
      filters: lengkap,
      tab: "jelajah",
    });
  });

  it("filter kosong menghasilkan query string kosong", () => {
    expect(filterKeQueryString(FILTER_AWAL)).toBe("");
    expect(filterDariQueryString("")).toEqual(FILTER_AWAL);
  });

  it("nilai tidak valid diabaikan dengan aman", () => {
    const hasil = filterDariQueryString(
      "?klaster=9&kategori_gurem=Ekstrem&kode=abc&tab=tidak-ada",
    );
    expect(hasil).toEqual(FILTER_AWAL);
    expect(keadaanDariQueryString("?tab=aneh").tab).toBe("gambaran");
  });

  it("kategori dinormalkan tanpa peduli huruf besar/kecil", () => {
    expect(
      filterDariQueryString("kategori_gurem=tinggi").kategori_gurem,
    ).toBe("Tinggi");
    expect(
      filterDariQueryString("klaster=3").klaster,
    ).toBe("3");
  });

  it("menyimpan dan membaca tahun dari query string", () => {
    const qs = filterKeQueryString(lengkap, "gambaran", 2024);
    expect(qs).toContain("tahun=2024");
    expect(filterDariQueryString(qs)).toEqual(lengkap);
    expect(tahunDariQueryString(`?${qs}`)).toBe(2024);
    expect(tahunDariQueryString("?tahun=abc")).toBeNull();
    expect(tahunDariQueryString("?tahun=1800")).toBeNull();
  });
});
