import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../admin/api";
import { hapusSesi } from "../../admin/sesi";
import AdminKlasterDetailPage from "./AdminKlasterDetailPage";

vi.mock("../../admin/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../admin/api")>();
  return {
    ...actual,
    rinciProsesKlaster: vi.fn(),
    suntingRefKlaster: vi.fn(),
    terbitkanProses: vi.fn(),
    hapusProses: vi.fn(),
  };
});

const PERINGATAN =
  "Nama klaster ini disalin dari proses terbit sebelumnya; periksa apakah masih sesuai dengan hasil baru.";

const DETAIL_DASAR: api.ProsesClusterRinci = {
  id_proses: 7,
  tahun: 2023,
  jumlah_cluster: 4,
  status: "selesai",
  variansi_pca: 0.789,
  silhouette: 0.321,
  pseudocount: 0.5,
  n_init: 50,
  random_state: 42,
  tanggal_proses: "2026-12-16T15:00:00",
  diterbitkan_pada: null,
  pesan_galat: null,
  algoritma: "K-Means pada skor PCA hasil transformasi CLR",
  jumlah_kecamatan: 290,
  sebaran: [
    { nomor_cluster: 0, jumlah_kecamatan: 89 },
    { nomor_cluster: 1, jumlah_kecamatan: 201 },
  ],
  ref_cluster: [
    {
      nomor_cluster: 0,
      nama_cluster: "Lumbung Pangan",
      deskripsi: "sentra pangan",
    },
  ],
  nama_disalin: false,
};

function renderDetail() {
  const router = createMemoryRouter(
    [
      { path: "/admin/klaster", element: <h1>Daftar proses uji</h1> },
      {
        path: "/admin/klaster/:idProses",
        element: <AdminKlasterDetailPage />,
      },
    ],
    { initialEntries: ["/admin/klaster/7"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe("Halaman rincian klaster admin (Tahap 15a)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
    vi.mocked(api.rinciProsesKlaster).mockResolvedValue(DETAIL_DASAR);
  });

  it("menampilkan sebaran, metrik, parameter read-only, peringatan nama disalin, dan konfirmasi Terbitkan", async () => {
    vi.mocked(api.rinciProsesKlaster).mockResolvedValue({
      ...DETAIL_DASAR,
      nama_disalin: true,
    });
    vi.mocked(api.terbitkanProses).mockResolvedValue({
      ...DETAIL_DASAR,
      nama_disalin: true,
      status: "terbit",
      diterbitkan_pada: "2026-12-16T16:00:00",
    });
    renderDetail();

    expect(
      await screen.findByRole("heading", { name: "Proses klaster #7" }),
    ).toBeInTheDocument();

    const pseudocount = screen.getByLabelText("Pseudocount") as HTMLInputElement;
    const nInit = screen.getByLabelText("n_init") as HTMLInputElement;
    const randomState = screen.getByLabelText(
      "random_state",
    ) as HTMLInputElement;
    expect(pseudocount.readOnly).toBe(true);
    expect(pseudocount.value).toBe("0,5");
    expect(nInit.readOnly).toBe(true);
    expect(nInit.value).toBe("50");
    expect(randomState.readOnly).toBe(true);
    expect(randomState.value).toBe("42");

    const tabelSebaran = screen.getByRole("table", {
      name: "Sebaran kecamatan per klaster",
    });
    expect(within(tabelSebaran).getByText("89")).toBeInTheDocument();
    expect(within(tabelSebaran).getByText("201")).toBeInTheDocument();

    expect(screen.getByText(PERINGATAN)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Terbitkan" }));
    const dialog = screen.getByRole("dialog", {
      name: "Terbitkan proses klaster?",
    });
    expect(within(dialog).getByText(PERINGATAN)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Terbitkan" }));
    await waitFor(() =>
      expect(api.terbitkanProses).toHaveBeenCalledWith(7),
    );
    expect(
      await screen.findByText("Proses klaster berhasil diterbitkan."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Terbitkan proses klaster?" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan dialog konfirmasi Hapus lalu menghapus dan kembali ke daftar", async () => {
    vi.mocked(api.hapusProses).mockResolvedValue({ id_proses: 7, dihapus: true });
    const router = renderDetail();
    await screen.findByRole("heading", { name: "Proses klaster #7" });

    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    const dialog = screen.getByRole("dialog", {
      name: "Hapus proses klaster?",
    });
    expect(
      within(dialog).getByText(/dihapus permanen/),
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus" }));
    await waitFor(() => expect(api.hapusProses).toHaveBeenCalledWith(7));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/admin/klaster"),
    );
    expect(
      await screen.findByRole("heading", { name: "Daftar proses uji" }),
    ).toBeInTheDocument();
  });

  it.each(["terbit", "berjalan"])(
    "tidak menyediakan tombol Terbitkan maupun Hapus untuk status %s",
    async (status) => {
      vi.mocked(api.rinciProsesKlaster).mockResolvedValue({
        ...DETAIL_DASAR,
        status,
      });
      renderDetail();
      await screen.findByRole("heading", { name: "Proses klaster #7" });

      expect(
        screen.queryByRole("button", { name: "Terbitkan" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Hapus" }),
      ).not.toBeInTheDocument();
    },
  );

  it("menampilkan pesan_galat untuk proses gagal", async () => {
    vi.mocked(api.rinciProsesKlaster).mockResolvedValue({
      ...DETAIL_DASAR,
      status: "gagal",
      pesan_galat: "Data tahun 2024 belum tersedia",
    });
    renderDetail();

    expect(
      await screen.findByText("Data tahun 2024 belum tersedia"),
    ).toBeInTheDocument();
  });

  it("menyunting nama dan deskripsi klaster melalui PATCH", async () => {
    vi.mocked(api.suntingRefKlaster).mockResolvedValue({
      ...DETAIL_DASAR,
      ref_cluster: [
        {
          nomor_cluster: 0,
          nama_cluster: "Klaster Baru",
          deskripsi: "sentra pangan",
        },
      ],
    });
    renderDetail();
    await screen.findByRole("heading", { name: "Proses klaster #7" });

    fireEvent.change(screen.getByLabelText("Nama klaster 0"), {
      target: { value: "Klaster Baru" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Simpan nama klaster" }),
    );

    await waitFor(() =>
      expect(api.suntingRefKlaster).toHaveBeenCalledWith(7, [
        {
          nomor_cluster: 0,
          nama_cluster: "Klaster Baru",
          deskripsi: "sentra pangan",
        },
      ]),
    );
    expect(
      await screen.findByText(
        "Nama dan deskripsi klaster berhasil disimpan.",
      ),
    ).toBeInTheDocument();
  });
});
