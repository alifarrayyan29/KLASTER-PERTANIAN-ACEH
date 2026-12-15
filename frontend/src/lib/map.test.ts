import { describe, expect, it } from "vitest";

import {
  RADIUS_MAKSIMUM_TITIK,
  RADIUS_MINIMUM_TITIK,
  WARNA_KLASTER,
} from "../constants";
import { radiusTitik, warnaKlaster } from "./map";

describe("radiusTitik", () => {
  it("monoton naik seiring total usaha", () => {
    const nilai = [0, 100, 1000, 5000, 20000, 100000].map(radiusTitik);
    for (let i = 1; i < nilai.length; i += 1) {
      expect(nilai[i]).toBeGreaterThanOrEqual(nilai[i - 1]);
    }
    expect(radiusTitik(20000)).toBeGreaterThan(radiusTitik(1000));
  });

  it("selalu dalam batas minimum–maksimum", () => {
    for (const total of [-5, 0, 1, 250, 2609, 20000, 1000000]) {
      const radius = radiusTitik(total);
      expect(radius).toBeGreaterThanOrEqual(RADIUS_MINIMUM_TITIK);
      expect(radius).toBeLessThanOrEqual(RADIUS_MAKSIMUM_TITIK);
    }
  });
});

describe("warnaKlaster", () => {
  it("memetakan keempat klaster ke warna konstanta", () => {
    expect(warnaKlaster(0)).toBe(WARNA_KLASTER[0]);
    expect(warnaKlaster(1)).toBe(WARNA_KLASTER[1]);
    expect(warnaKlaster(2)).toBe(WARNA_KLASTER[2]);
    expect(warnaKlaster(3)).toBe(WARNA_KLASTER[3]);
    expect(new Set([0, 1, 2, 3].map(warnaKlaster)).size).toBe(4);
  });
});
