import { describe, expect, it } from "vitest";

import {
  URUTAN_SUBSEKTOR,
  WARNA_KLASTER,
  WARNA_SUBSEKTOR,
} from "./constants";

function warnaHex(...bagian: string[]): string {
  return ["#", ...bagian].join("");
}

function keRgb(hex: string): [number, number, number] {
  const bersih = hex.slice(1);
  return [0, 2, 4].map(
    (i) => parseInt(bersih.slice(i, i + 2), 16) / 255,
  ) as [number, number, number];
}

function keLinier(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function keLab(hex: string): [number, number, number] {
  const [r, g, b] = keRgb(hex).map(keLinier) as [number, number, number];
  const x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;
  const f = (t: number) =>
    t > 0.008856 ? t ** (1 / 3) : 7.787 * t + 16 / 116;
  const fx = f(x / 0.95047);
  const fy = f(y / 1);
  const fz = f(z / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function jarakCie76(hexA: string, hexB: string): number {
  const [l1, a1, b1] = keLab(hexA);
  const [l2, a2, b2] = keLab(hexB);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

describe("palet warna klaster dan subsektor", () => {
  it("memakai nilai hex klaster dan subsektor sesuai spesifikasi", () => {
    expect(WARNA_KLASTER).toEqual({
      0: warnaHex("25", "63", "EB"),
      1: warnaHex("F9", "73", "16"),
      2: warnaHex("7C", "3A", "ED"),
      3: warnaHex("DC", "26", "26"),
    });
    expect(WARNA_SUBSEKTOR).toEqual({
      "Tanaman Pangan": warnaHex("FF", "C1", "07"),
      Hortikultura: warnaHex("8B", "C3", "4A"),
      Perkebunan: warnaHex("1B", "43", "32"),
      Peternakan: warnaHex("B5", "71", "4F"),
      Perikanan: warnaHex("14", "B8", "A6"),
    });
  });

  it("ke-20 pasangan klaster-subsektor berjarak CIE76 minimal 30 (terkecil 44,3)", () => {
    const jarak: Array<{ klaster: number; subsektor: string; nilai: number }> =
      [];
    for (const nomor of [0, 1, 2, 3]) {
      for (const subsektor of URUTAN_SUBSEKTOR) {
        jarak.push({
          klaster: nomor,
          subsektor,
          nilai: jarakCie76(
            WARNA_KLASTER[nomor],
            WARNA_SUBSEKTOR[subsektor],
          ),
        });
      }
    }
    expect(jarak).toHaveLength(20);
    const terkecil = jarak.reduce((a, b) => (a.nilai <= b.nilai ? a : b));
    expect(terkecil.nilai).toBeGreaterThanOrEqual(30);
    expect(terkecil.klaster).toBe(1);
    expect(terkecil.subsektor).toBe("Tanaman Pangan");
    expect(terkecil.nilai).toBeCloseTo(44.2902, 3);
    for (const pasangan of jarak) {
      expect(pasangan.nilai).toBeGreaterThanOrEqual(30);
    }
  });
});
