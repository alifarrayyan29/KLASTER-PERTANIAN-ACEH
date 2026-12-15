import { describe, expect, it } from "vitest";

import { bagianTemuan } from "./temuan";

describe("bagianTemuan", () => {
  it("menyorot 'Klaster N' dan persen klaster, bukan persen global", () => {
    const teks =
      "Pilih Klaster 3: peta fokus ke dataran tinggi dan gurem pangan turun jadi 21,3%, jauh di bawah rata-rata 59,25%.";
    const bagian = bagianTemuan(teks, 3, 21.32);
    const disorot = bagian.filter((b) => b.sorot).map((b) => b.teks);
    expect(disorot).toEqual(["Klaster 3", "21,3%"]);
    expect(bagian.map((b) => b.teks).join("")).toBe(teks);
  });

  it("tanpa klaster terpilih tidak ada penyorotan", () => {
    const teks = "Pilih satu klaster untuk melihat temuan utamanya.";
    expect(bagianTemuan(teks, null, null)).toEqual([{ teks, sorot: false }]);
  });
});
