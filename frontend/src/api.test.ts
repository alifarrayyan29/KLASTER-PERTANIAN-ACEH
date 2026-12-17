import { describe, expect, it, vi } from "vitest";

import {
  getKecamatan,
  getRingkasan,
  getTahun,
  queryFilters,
  type FilterState,
} from "./api";

const dasar: FilterState = {
  q: "",
  kabupaten: "",
  klaster: "",
  kategori_gurem: "",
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

  it("meneruskan AbortSignal ke fetch sehingga permintaan lama dapat dibatalkan", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn(async (..._args: unknown[]) => ({
      ok: true,
      json: async () => [],
    }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const hasil = await getKecamatan(
        { ...dasar, kode: "1101051" },
        controller.signal,
      );
      expect(hasil).toEqual([]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const init = fetchMock.mock.calls[0][1] as unknown as RequestInit;
      expect(init.signal).toBe(controller.signal);
      expect(String(fetchMock.mock.calls[0][0])).toContain("kode=1101051");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("mengirim parameter tahun ke endpoint dashboard", async () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => ({
      ok: true,
      json: async () => ({}),
    }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await getRingkasan(dasar, undefined, 2024);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(String(fetchMock.mock.calls[0][0])).toContain("tahun=2024");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("memuat daftar tahun terbit dari /api/tahun", async () => {
    const fetchMock = vi.fn(async (..._args: unknown[]) => ({
      ok: true,
      json: async () => ({ daftar_tahun: [2024], tahun_bawaan: 2024 }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    try {
      const hasil = await getTahun();
      expect(hasil).toEqual({ daftar_tahun: [2024], tahun_bawaan: 2024 });
      expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/tahun$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
