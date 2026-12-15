import { describe, expect, it } from "vitest";

import { queryFilters, type FilterState } from "./api";

const dasar: FilterState = {
  q: "",
  kabupaten: "",
  klaster: "",
  kategoriGurem: "",
  kode: "",
};

describe("logika filter kode", () => {
  it("mengirim kode persis dan klaster 0 sebagai parameter", () => {
    const params = queryFilters({ ...dasar, kode: "1101051", klaster: "0" });
    expect(params.get("kode")).toBe("1101051");
    expect(params.get("klaster")).toBe("0");
  });

  it("menghilangkan filter kosong", () => {
    const params = queryFilters(dasar);
    expect(params.has("kode")).toBe(false);
    expect(params.has("klaster")).toBe(false);
    expect(params.has("q")).toBe(false);
  });
});
