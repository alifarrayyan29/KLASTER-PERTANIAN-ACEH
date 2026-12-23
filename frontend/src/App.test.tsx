import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "./api";
import DashboardPertanianPage from "./pages/DashboardPertanianPage";

async function renderApp() {
  const hasil = render(
    <MemoryRouter
      initialEntries={[window.location.pathname + window.location.search]}
    >
      <DashboardPertanianPage />
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Pilih Klaster")).not.toBeDisabled(),
  );
  return hasil;
}

vi.mock("./components/MapCard", () => ({
  default: ({
    profil,
    selectedKlaster,
    onSelectKlaster,
    error,
  }: {
    profil: Array<{ nomor_cluster: number; nama_cluster: string }>;
    selectedKlaster: string;
    onSelectKlaster: (nomor: number) => void;
    error?: string | null;
  }) => (
    <section aria-label="Peta kecamatan">
      <h2>Peta kecamatan: warna = klaster, ukuran = usaha</h2>
      {error && <p>{error}</p>}
      {profil.map((item) => (
        <button
          key={item.nomor_cluster}
          type="button"
          aria-pressed={selectedKlaster === String(item.nomor_cluster)}
          onClick={() => onSelectKlaster(item.nomor_cluster)}
        >
          {item.nomor_cluster} — {item.nama_cluster}
        </button>
      ))}
    </section>
  ),
}));

vi.mock("./components/ClusterStackCard", () => ({
  default: () => <section aria-label="Komposisi klaster" />,
}));

vi.mock("./components/KabupatenStackCard", () => ({
  default: () => <section aria-label="Komposisi kabupaten" />,
}));

vi.mock("./components/DominantDonutCard", () => ({
  default: () => <section aria-label="Subsektor dominan" />,
}));

vi.mock("./api", () => ({
  getFilterOpsi: vi.fn(async () => ({
    kabupaten: [{ kode: "1101", nama: "Simeulue" }],
    klaster: [
      { nomor_cluster: 0, nama_cluster: "Lumbung Pangan", deskripsi: "sentra" },
    ],
    kategori_gurem: ["Rendah", "Sedang", "Tinggi"],
    kecamatan: [{ kode: "1101010", nama: "Teupah Selatan", kabupaten: "Simeulue" }],
  })),
  getBatas: vi.fn(async () => ({
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [[[95, 5], [96, 5], [96, 6], [95, 6], [95, 5]]] },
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
    window.history.replaceState(null, "", "/");
  });

  it("menampilkan judul dari konfigurasi dan subjudul dari API metode", async () => {
    await renderApp();
    expect(
      screen.getByRole("heading", { name: "Empat Karakter Pertanian Aceh" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("290 kecamatan, 4 karakter pertanian, 10 indikator"),
      ).toBeInTheDocument(),
    );
  });

  it(
    "meminta /api/batas hanya sekali walau filter berubah",
    async () => {
      await renderApp();
      await waitFor(() => expect(api.getBatas).toHaveBeenCalledTimes(1));
      fireEvent.change(screen.getByLabelText("Pilih Klaster"), {
        target: { value: "0" },
      });
      await waitFor(() =>
        expect(vi.mocked(api.getRingkasan).mock.calls.at(-1)?.[0].klaster).toBe("0"),
      );
      expect(api.getBatas).toHaveBeenCalledTimes(1);
    },
    20_000,
  );

  it("tetap menampilkan peta bila /api/batas galat (console.info saja)", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    vi.mocked(api.getBatas).mockRejectedValueOnce(new Error("jaringan putus"));
    await renderApp();
    await waitFor(() =>
      expect(
        screen.getByText("Peta kecamatan: warna = klaster, ukuran = usaha"),
      ).toBeInTheDocument(),
    );
    await waitFor(() => expect(info).toHaveBeenCalled());
    info.mockRestore();
  });

  it("membaca filter dan tab dari URL awal (termasuk klaster 0)", async () => {
    window.history.replaceState(null, "", "/?kabupaten=Simeulue&klaster=0&tab=jelajah");
    await renderApp();
    expect(
      screen.getByRole("heading", { name: "Jelajah dan Bukti" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("Kabupaten")).toHaveValue("Simeulue"),
    );
    expect(screen.getByLabelText("Pilih Klaster")).toHaveValue("0");
  });

  it("menulis filter ke URL dengan replaceState saat filter berubah", async () => {
    await renderApp();
    fireEvent.click(await screen.findByRole("button", { name: /Lumbung Pangan/ }));
    await waitFor(() =>
      expect(window.location.search).toContain("klaster=0"),
    );
  });

  it("membatalkan permintaan lama ketika filter berubah", async () => {
    await renderApp();
    fireEvent.click(await screen.findByRole("button", { name: /Lumbung Pangan/ }));
    await waitFor(() =>
      expect(vi.mocked(api.getRingkasan).mock.calls.length).toBeGreaterThanOrEqual(2),
    );
    const sinyalPertama = vi.mocked(api.getRingkasan).mock.calls[0][1];
    expect(sinyalPertama).toBeInstanceOf(AbortSignal);
    expect(sinyalPertama?.aborted).toBe(true);
  });

  it("menampilkan keadaan kosong dengan tombol Atur ulang", async () => {
    window.history.replaceState(null, "", "/?klaster=2");
    vi.mocked(api.getRingkasan).mockResolvedValueOnce({
      jumlah_kecamatan: 0,
      jumlah_kabupaten: 0,
      rata_rata_persen_gurem_pangan: 0,
      total_usaha_tanaman_pangan: 0,
    });
    await renderApp();
    expect(
      await screen.findByText("Tidak ada kecamatan yang cocok dengan filter"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Atur ulang" }).at(-1)!);
    await waitFor(() =>
      expect(vi.mocked(api.getRingkasan).mock.calls.at(-1)?.[0].klaster).toBe(""),
    );
  });

  it("berpindah ke tab Jelajah dan Bukti lewat tombol Riset", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Riset" }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Jelajah dan Bukti" }),
      ).toBeInTheDocument(),
    );
  });

  it("meneruskan tahun dari URL ke API dan mempertahankannya saat filter berubah", async () => {
    window.history.replaceState(null, "", "/layanan/pertanian?tahun=2024");
    await renderApp();

    await waitFor(() =>
      expect(vi.mocked(api.getMetode).mock.calls.at(-1)?.[1]).toBe(2024),
    );
    expect(vi.mocked(api.getRingkasan).mock.calls.at(-1)?.[2]).toBe(2024);

    fireEvent.click(await screen.findByRole("button", { name: /Lumbung Pangan/ }));
    await waitFor(() =>
      expect(window.location.search).toContain("klaster=0"),
    );
    expect(window.location.search).toContain("tahun=2024");
  });
});
