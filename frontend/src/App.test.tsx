import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "./App";

vi.mock("./api", () => ({
  getFilterOpsi: vi.fn(async () => ({
    kabupaten: [{ kode: "1101", nama: "Simeulue" }],
    klaster: [
      { nomor_cluster: 0, nama_cluster: "Lumbung Pangan", deskripsi: "sentra" },
    ],
    kategori_gurem: ["Rendah", "Sedang", "Tinggi"],
    kecamatan: [{ kode: "1101010", nama: "Teupah Selatan", kabupaten: "Simeulue" }],
  })),
  getKecamatan: vi.fn(async () => []),
  getProfilKlaster: vi.fn(async () => []),
  getRingkasan: vi.fn(async () => ({
    jumlah_kecamatan: 1,
    jumlah_kabupaten: 1,
    rata_rata_persen_gurem_pangan: 59.25,
    total_usaha_tanaman_pangan: 465522,
  })),
  getMetode: vi.fn(async () => ({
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
    status: "selesai",
  })),
}));

describe("App (kerangka Tahap 4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menampilkan judul dari konfigurasi dan subjudul dari API metode", async () => {
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Empat Karakter Pertanian Aceh" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("290 kecamatan, 4 karakter pertanian, 10 indikator"),
      ).toBeInTheDocument(),
    );
  });

  it("berpindah ke tab Jelajah dan Bukti lewat tombol Riset", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Riset" }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Jelajah dan Bukti" }),
      ).toBeInTheDocument(),
    );
  });
});
