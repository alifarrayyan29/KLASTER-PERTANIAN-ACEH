import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import PanduanPage from "./PanduanPage";

vi.mock("../api", () => ({
  getProfilKlaster: vi.fn(),
  getMetode: vi.fn(),
}));

describe("PanduanPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menampilkan keempat bagian panduan beserta klaster, ambang gurem konfigurasi, dan metrik ML", async () => {
    vi.mocked(api.getProfilKlaster).mockResolvedValue([
      {
        nomor_cluster: 0,
        nama_cluster: "Lumbung Pangan",
        deskripsi: "sentra tanaman pangan",
        jumlah_kecamatan: 89,
        komposisi_usaha_persen: {},
        rata_rata_persen_gurem_pangan: 63.82,
      },
    ]);
    vi.mocked(api.getMetode).mockResolvedValue({
      tahun: 2023,
      algoritma: "K-Means pada skor PCA hasil transformasi CLR",
      variansi_pca: 0.789,
      persen_variansi_pca: 78.9,
      silhouette: 0.321,
      jumlah_cluster: 4,
      jumlah_komponen_pca: 3,
      jumlah_kecamatan: 290,
      jumlah_indikator: 10,
      tanggal_proses: "2023-01-01T00:00:00",
      status: "terbit",
    });

    render(
      <MemoryRouter>
        <PanduanPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Panduan Portal & Dashboard Pertanian Aceh",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Cara Memakai Filter, Peta, Grafik, dan Tabel Dashboard",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Arti Klaster, Kategori Gurem, dan Subsektor Usaha",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Alur Pengolahan Data & Machine Learning",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Panduan Alur Admin (Impor, Klasterisasi & Penerbitan)",
      }),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(/Klaster 0 — Lumbung Pangan/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Variansi PCA: 0,789/)).toBeInTheDocument();
    expect(screen.getByText(/Silhouette: 0,321/)).toBeInTheDocument();
    expect(screen.getByText(/≤ 50,0%/)).toBeInTheDocument();
    expect(screen.getByText(/> 77,2%/)).toBeInTheDocument();
  });

  it("tetap menampilkan panduan statis dengan pesan ramah bila API gagal", async () => {
    vi.mocked(api.getProfilKlaster).mockRejectedValue(
      new Error("Server tidak aktif"),
    );
    vi.mocked(api.getMetode).mockRejectedValue(new Error("Server tidak aktif"));

    render(
      <MemoryRouter>
        <PanduanPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Server tidak aktif",
    );
    expect(
      screen.getByRole("heading", {
        name: "Alur Pengolahan Data & Machine Learning",
      }),
    ).toBeInTheDocument();
  });
});

