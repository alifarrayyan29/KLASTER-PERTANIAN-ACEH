import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../admin/api";
import { hapusSesi } from "../../admin/sesi";
import AdminKlasterPage from "./AdminKlasterPage";

vi.mock("../../admin/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../admin/api")>();
  return {
    ...actual,
    daftarProsesKlaster: vi.fn(),
    jalankanKlaster: vi.fn(),
  };
});

const PROSES_BERJALAN: api.ProsesClusterRingkas = {
  id_proses: 9,
  tahun: 2023,
  jumlah_cluster: 4,
  status: "berjalan",
  variansi_pca: 0,
  silhouette: 0,
  pseudocount: 0.5,
  n_init: 50,
  random_state: 42,
  tanggal_proses: "2026-12-16T15:00:00",
  diterbitkan_pada: null,
  pesan_galat: null,
};

const PROSES_SELESAI: api.ProsesClusterRingkas = {
  ...PROSES_BERJALAN,
  status: "selesai",
  variansi_pca: 0.789,
  silhouette: 0.321,
};

function renderKlaster() {
  const router = createMemoryRouter(
    [
      { path: "/admin/klaster", element: <AdminKlasterPage /> },
      {
        path: "/admin/klaster/:idProses",
        element: <div>Halaman rincian uji</div>,
      },
    ],
    { initialEntries: ["/admin/klaster"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe("Halaman klaster admin (Tahap 15a)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
    vi.mocked(api.daftarProsesKlaster).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("menjalankan proses dengan tahun dan jumlah klaster serta parameter bawaan read-only", async () => {
    vi.mocked(api.jalankanKlaster).mockResolvedValue({
      id_proses: 10,
      tahun: 2024,
      jumlah_cluster: 3,
      status: "berjalan",
      pesan: "Proses klaster dijadwalkan",
    });
    renderKlaster();
    await screen.findByText("Belum ada proses klaster.");

    expect(
      screen.getByText("Parameter bawaan server (read-only)"),
    ).toBeInTheDocument();
    expect(screen.getByText("pseudocount")).toBeInTheDocument();
    expect(screen.getByText("n_init")).toBeInTheDocument();
    expect(screen.getByText("random_state")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Tahun"), {
      target: { value: "2024" },
    });
    fireEvent.change(screen.getByLabelText("Jumlah klaster"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Jalankan proses" }));

    await waitFor(() =>
      expect(api.jalankanKlaster).toHaveBeenCalledWith(2024, 3),
    );
    expect(
      await screen.findByText("Proses klaster dijadwalkan"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.daftarProsesKlaster).toHaveBeenCalledTimes(2),
    );
  });

  it("melakukan polling tiap 3 detik hanya selama ada proses berjalan lalu berhenti setelah selesai", async () => {
    vi.useFakeTimers();
    vi.mocked(api.daftarProsesKlaster)
      .mockResolvedValueOnce([PROSES_BERJALAN])
      .mockResolvedValueOnce([PROSES_SELESAI])
      .mockResolvedValue([PROSES_SELESAI]);
    renderKlaster();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(api.daftarProsesKlaster).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText("Memantau proses berjalan setiap 3 detik…"),
    ).toBeInTheDocument();
    expect(screen.getByText("Berjalan")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(api.daftarProsesKlaster).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Selesai")).toBeInTheDocument();
    expect(
      screen.queryByText("Memantau proses berjalan setiap 3 detik…"),
    ).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(api.daftarProsesKlaster).toHaveBeenCalledTimes(2);
  });

  it("menghentikan polling saat halaman ditutup", async () => {
    vi.useFakeTimers();
    vi.mocked(api.daftarProsesKlaster).mockResolvedValue([PROSES_BERJALAN]);
    const { unmount } = render(
      <RouterProvider
        router={createMemoryRouter(
          [{ path: "/admin/klaster", element: <AdminKlasterPage /> }],
          { initialEntries: ["/admin/klaster"] },
        )}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(api.daftarProsesKlaster).toHaveBeenCalledTimes(1);
    unmount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(api.daftarProsesKlaster).toHaveBeenCalledTimes(1);
  });
});
