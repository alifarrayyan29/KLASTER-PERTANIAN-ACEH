import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import DaftarLayananPage from "./DaftarLayananPage";

vi.mock("../api", () => ({
  getTahun: vi.fn(async () => ({
    daftar_tahun: [2025],
    tahun_bawaan: 2025,
  })),
  getRingkasan: vi.fn(async () => ({
    jumlah_kecamatan: 17,
    jumlah_kabupaten: 7,
    rata_rata_persen_gurem_pangan: 55,
    total_usaha_tanaman_pangan: 1000,
  })),
  getMetode: vi.fn(async () => ({
    tahun: 2025,
    algoritma: "K-Means",
    variansi_pca: 0.7,
    persen_variansi_pca: 70,
    silhouette: 0.3,
    jumlah_cluster: 5,
    jumlah_komponen_pca: 3,
    jumlah_kecamatan: 17,
    jumlah_indikator: 10,
    tanggal_proses: "2025-01-01T00:00:00",
    status: "terbit",
  })),
}));

describe("DaftarLayananPage", () => {
  it("mengambil jumlah kecamatan, kabupaten, dan klaster dari API untuk deskripsi layanan", async () => {
    render(
      <MemoryRouter>
        <DaftarLayananPage />
      </MemoryRouter>,
    );
    const tautan = await screen.findByRole("link", {
      name: "Dashboard Usaha Pertanian 2025",
    });
    expect(tautan).toHaveTextContent(
      "Pengelompokan 17 kecamatan di 7 kabupaten/kota Aceh ke dalam 5 klaster karakter pertanian tahun 2025 beserta tabel kecamatan dan bukti model.",
    );
    expect(vi.mocked(api.getRingkasan)).toHaveBeenCalledWith(
      expect.any(Object),
      expect.any(AbortSignal),
      2025,
    );
    expect(vi.mocked(api.getMetode)).toHaveBeenCalledWith(
      expect.any(AbortSignal),
      2025,
    );
  });
});
