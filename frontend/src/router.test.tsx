import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "./api";
import { config } from "./config";
import { routes } from "./router";

vi.mock("./api", () => ({
  getFilterOpsi: vi.fn(async () => ({
    kabupaten: [{ kode: "1101", nama: "Simeulue" }],
    klaster: [
      { nomor_cluster: 0, nama_cluster: "Lumbung Pangan", deskripsi: "sentra" },
    ],
    kategori_gurem: ["Rendah", "Sedang", "Tinggi"],
    kecamatan: [
      { kode: "1101010", nama: "Teupah Selatan", kabupaten: "Simeulue" },
    ],
  })),
  getBatas: vi.fn(async () => ({
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [95, 5],
              [96, 5],
              [96, 6],
              [95, 6],
              [95, 5],
            ],
          ],
        },
        properties: { kode: "1101010", klaster: 0 },
      },
    ],
  })),
  getKecamatan: vi.fn(async () => []),
  getKecamatanTabel: vi.fn(async () => ({
    data: [],
    total: 0,
    page: 1,
    per_halaman: 20,
    jumlah_halaman: 0,
  })),
  getKomposisiKabupaten: vi.fn(async () => []),
  getSubsektorDominan: vi.fn(async () => []),
  getTemuan: vi.fn(async () => ({
    klaster: null,
    teks: "Pilih satu klaster untuk melihat temuan utamanya.",
  })),
  getProfilKlaster: vi.fn(async () => [
    {
      nomor_cluster: 0,
      nama_cluster: "Lumbung Pangan",
      deskripsi: "sentra tanaman pangan",
      jumlah_kecamatan: 89,
      komposisi_usaha_persen: {},
    },
  ]),
  getRingkasan: vi.fn(async () => ({
    jumlah_kecamatan: 290,
    jumlah_kabupaten: 23,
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
  getTahun: vi.fn(async () => ({
    daftar_tahun: [2023, 2024],
    tahun_bawaan: 2024,
  })),
}));

function renderDi(initialEntry: string) {
  const router = createMemoryRouter(routes, {
    initialEntries: [initialEntry],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe("Router portal (Tahap 11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("menampilkan Beranda di / dengan teks portal dari konfigurasi dan sorotan dari API", async () => {
    vi.mocked(api.getRingkasan).mockResolvedValueOnce({
      jumlah_kecamatan: 17,
      jumlah_kabupaten: 7,
      rata_rata_persen_gurem_pangan: 61.5,
      total_usaha_tanaman_pangan: 12345,
    });
    renderDi("/");

    expect(
      screen.getByRole("heading", { name: config.portalNama }),
    ).toBeInTheDocument();
    expect(screen.getByText(config.portalDeskripsi)).toBeInTheDocument();
    expect(screen.getAllByText(config.portalAtribusi).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: "Lihat layanan" }),
    ).toHaveAttribute("href", "/layanan");
    await waitFor(() => expect(screen.getByText("17")).toBeInTheDocument());
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("61,50%")).toBeInTheDocument();
    expect(screen.getByText("12.345")).toBeInTheDocument();
  });

  it("menampilkan Daftar Layanan dengan kartu dashboard per tahun terbit dan layanan lain tidak dapat diklik", async () => {
    const router = renderDi("/layanan");

    expect(router.state.location.pathname).toBe("/layanan");
    expect(
      screen.getByRole("heading", { name: "Daftar Layanan" }),
    ).toBeInTheDocument();
    const tautan2024 = await screen.findByRole("link", {
      name: "Dashboard Usaha Pertanian 2024",
    });
    expect(tautan2024).toHaveAttribute(
      "href",
      "/layanan/pertanian?tahun=2024",
    );
    expect(
      screen.getByRole("link", { name: "Dashboard Usaha Pertanian 2023" }),
    ).toHaveAttribute("href", "/layanan/pertanian?tahun=2023");
    expect(screen.getAllByText("Segera hadir")).toHaveLength(2);
    expect(
      screen.queryByRole("link", { name: "Peta Tematik Komoditas" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Unduhan Data Statistik" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan kartu dashboard untuk tahun terbit baru secara otomatis", async () => {
    vi.mocked(api.getTahun).mockResolvedValueOnce({
      daftar_tahun: [2023, 2024, 2025],
      tahun_bawaan: 2025,
    });
    renderDi("/layanan");

    const tautan2025 = await screen.findByRole("link", {
      name: "Dashboard Usaha Pertanian 2025",
    });
    expect(tautan2025).toHaveAttribute(
      "href",
      "/layanan/pertanian?tahun=2025",
    );
  });

  it("menavigasi Beranda -> Layanan -> Dashboard Pertanian tahun 2024", async () => {
    const router = renderDi("/");

    fireEvent.click(screen.getByRole("link", { name: "Lihat layanan" }));
    expect(
      await screen.findByRole("heading", { name: "Daftar Layanan" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/layanan");

    fireEvent.click(
      await screen.findByRole("link", {
        name: "Dashboard Usaha Pertanian 2024",
      }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Empat Karakter Pertanian Aceh",
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/layanan/pertanian");
    expect(router.state.location.search).toBe("?tahun=2024");
    await waitFor(() =>
      expect(api.getMetode).toHaveBeenCalledWith(expect.any(AbortSignal), 2024),
    );
  });

  it("menandai tautan header aktif sesuai rute", () => {
    const router = renderDi("/");
    expect(screen.getByRole("link", { name: "Beranda" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Layanan" })).not.toHaveAttribute(
      "aria-current",
    );

    fireEvent.click(screen.getByRole("link", { name: "Layanan" }));
    expect(router.state.location.pathname).toBe("/layanan");
    expect(screen.getByRole("link", { name: "Layanan" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Beranda" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("mengalihkan /?tab=... ke /layanan/pertanian dengan query string utuh", async () => {
    const query = "?tab=jelajah&kabupaten=Simeulue&klaster=0&kode=1101010";
    const router = renderDi(`/${query}`);

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/layanan/pertanian"),
    );
    expect(router.state.location.search).toBe(query);
    expect(
      await screen.findByRole("heading", { name: "Jelajah dan Bukti" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Kabupaten")).toHaveValue("Simeulue"),
    );
    expect(screen.getByLabelText("Pilih Klaster")).toHaveValue("0");
  });

  it("menampilkan halaman 404 dengan tautan ke / untuk rute tak dikenal", () => {
    const router = renderDi("/rute-tidak-ada");

    expect(router.state.location.pathname).toBe("/rute-tidak-ada");
    expect(
      screen.getByRole("heading", { name: "Halaman tidak ditemukan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Kembali ke beranda" }),
    ).toHaveAttribute("href", "/");
  });

  it("mempertahankan path /layanan/pertanian saat filter ditulis ke query string", async () => {
    renderDi("/layanan/pertanian");

    fireEvent.click(
      await screen.findByRole("button", { name: /Lumbung Pangan/ }),
    );
    await waitFor(() =>
      expect(window.location.search).toContain("klaster=0"),
    );
    expect(window.location.pathname).toBe("/layanan/pertanian");
  });

  it("menampilkan satu footer di dashboard dengan atribusi dan nama penyusun sekali, serta tautan Admin di navigasi atas", async () => {
    renderDi("/layanan/pertanian?tahun=2023");
    await screen.findByRole("heading", { name: "Empat Karakter Pertanian Aceh" });
    const footer = screen.getAllByRole("contentinfo");
    expect(footer).toHaveLength(1);
    expect(footer[0]).toHaveTextContent(config.portalAtribusi);
    expect(footer[0]).toHaveTextContent(`Disusun oleh ${config.namaPenyusun}`);
    expect(footer[0].textContent?.split(config.namaPenyusun)).toHaveLength(2);
    expect(
      within(footer[0]).queryByRole("link", { name: "Admin" }),
    ).toBeNull();
    expect(
      within(screen.getByRole("navigation", { name: "Navigasi portal" })).getByRole(
        "link",
        { name: "Admin" },
      ),
    ).toHaveAttribute("href", "/admin");
  });

  it("menavigasi ke halaman Panduan lewat menu navigasi atas", async () => {
    const router = renderDi("/");
    fireEvent.click(screen.getByRole("link", { name: "Panduan" }));
    expect(router.state.location.pathname).toBe("/panduan");
    expect(
      await screen.findByRole("heading", {
        name: /Panduan Portal & Dashboard Pertanian Aceh/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Panduan" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
