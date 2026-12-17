import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getKecamatan,
  getKecamatanTabel,
  type TabelKecamatanParams,
} from "../api";
import { FILTER_AWAL } from "../lib/filters";
import KecamatanTable from "./KecamatanTable";

vi.mock("../api", () => ({
  getKecamatanTabel: vi.fn(),
  getKecamatan: vi.fn(),
}));

const baris = (kode: string, nama: string, kabupaten: string) => ({
  kode,
  nama,
  kabupaten,
  latitude: 5,
  longitude: 95,
  klaster: 0,
  total_usaha: 1000,
  persen_gurem_pangan: 50,
  kategori_gurem: "Rendah",
});

const profil = [
  {
    nomor_cluster: 0,
    nama_cluster: "Lumbung Pangan",
    deskripsi: "sentra tanaman pangan",
    jumlah_kecamatan: 2,
    komposisi_usaha_persen: {},
    rata_rata_persen_gurem_pangan: 63.8,
  },
];

function mockTabel(total = 2) {
  vi.mocked(getKecamatanTabel).mockImplementation(
    async (_filters, params: TabelKecamatanParams = {}) => ({
      data: [
        baris("1103070", "Sawang", "Aceh Selatan"),
        baris("1111010", "Sawang", "Aceh Utara"),
      ],
      total,
      page: params.page ?? 1,
      per_halaman: 20,
      jumlah_halaman: total > 20 ? 3 : 1,
    }),
  );
}

describe("KecamatanTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTabel();
  });

  it("memuat data mengikuti filter global (param diteruskan apa adanya)", async () => {
    const filters = { ...FILTER_AWAL, kabupaten: "Aceh Utara", klaster: "0" };
    render(
      <KecamatanTable filters={filters} profil={profil} onResetFilters={vi.fn()} />,
    );
    expect(await screen.findAllByText("Sawang")).toHaveLength(2);
    expect(screen.getByText("1103070")).toBeInTheDocument();
    expect(screen.getByText("1111010")).toBeInTheDocument();
    await waitFor(() =>
      expect(getKecamatanTabel).toHaveBeenCalledWith(
        filters,
        expect.objectContaining({ urut: "nama", arah: "asc", page: 1, per_halaman: 20 }),
        expect.any(AbortSignal),
      ),
    );
  });

  it("klik header mengurutkan naik lalu turun pada kolom yang sama", async () => {
    render(
      <KecamatanTable
        filters={FILTER_AWAL}
        profil={profil}
        onResetFilters={vi.fn()}
      />,
    );
    await screen.findAllByText("Sawang");
    fireEvent.click(screen.getByRole("button", { name: /Total Usaha/ }));
    await waitFor(() =>
      expect(getKecamatanTabel).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ urut: "total_usaha", arah: "asc" }),
        expect.any(AbortSignal),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Total Usaha/ }));
    await waitFor(() =>
      expect(getKecamatanTabel).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ urut: "total_usaha", arah: "desc" }),
        expect.any(AbortSignal),
      ),
    );
  });

  it("paginasi memakai tombol berlabel dan memanggil halaman berikutnya", async () => {
    mockTabel(45);
    render(
      <KecamatanTable
        filters={FILTER_AWAL}
        profil={profil}
        onResetFilters={vi.fn()}
      />,
    );
    await screen.findAllByText("Sawang");
    fireEvent.click(screen.getByRole("button", { name: "Halaman berikutnya" }));
    await waitFor(() =>
      expect(getKecamatanTabel).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.objectContaining({ page: 2 }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByText(/Halaman 2 dari 3/)).toBeInTheDocument();
  });

  it("pencarian lokal tabel diteruskan sebagai cari tanpa mengubah filter global", async () => {
    const onResetFilters = vi.fn();
    render(
      <KecamatanTable
        filters={FILTER_AWAL}
        profil={profil}
        onResetFilters={onResetFilters}
      />,
    );
    await screen.findAllByText("Sawang");
    fireEvent.change(screen.getByLabelText("Cari di tabel"), {
      target: { value: "Sawang" },
    });
    await waitFor(() =>
      expect(getKecamatanTabel).toHaveBeenLastCalledWith(
        FILTER_AWAL,
        expect.objectContaining({ cari: "Sawang" }),
        expect.any(AbortSignal),
      ),
    );
  });

  it("meneruskan tahun ke permintaan tabel bila diberikan", async () => {
    render(
      <KecamatanTable
        filters={FILTER_AWAL}
        profil={profil}
        onResetFilters={vi.fn()}
        tahun={2024}
      />,
    );
    await screen.findAllByText("Sawang");
    await waitFor(() =>
      expect(getKecamatanTabel).toHaveBeenCalledWith(
        FILTER_AWAL,
        expect.objectContaining({ tahun: 2024 }),
        expect.any(AbortSignal),
      ),
    );
  });

  it("mengunduh CSV tabel kecamatan dan ringkasan klaster sesuai tahun aktif", async () => {
    vi.mocked(getKecamatan).mockResolvedValue([
      baris("1103070", "Sawang", "Aceh Selatan"),
      baris("1111010", "Sawang", "Aceh Utara"),
    ]);
    const createObjectURL = vi.fn((_blob: Blob) => "blob:uji");
    const revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    });
    try {
      render(
        <KecamatanTable
          filters={{ ...FILTER_AWAL, kabupaten: "Aceh Utara" }}
          profil={profil}
          onResetFilters={vi.fn()}
          tahun={2024}
        />,
      );
      await screen.findAllByText("Sawang");
      fireEvent.click(screen.getByRole("button", { name: "Unduh CSV" }));

      await waitFor(() =>
        expect(getKecamatan).toHaveBeenCalledWith(
          { ...FILTER_AWAL, kabupaten: "Aceh Utara" },
          undefined,
          2024,
        ),
      );
      await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
      expect(click).toHaveBeenCalled();
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:uji");
      const blob = vi.mocked(createObjectURL).mock.calls[0][0] as Blob;
      expect(blob.type).toContain("text/csv");
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("menampilkan keadaan kosong global dengan tombol Atur ulang", async () => {
    vi.mocked(getKecamatanTabel).mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      per_halaman: 20,
      jumlah_halaman: 0,
    });
    const onResetFilters = vi.fn();
    render(
      <KecamatanTable
        filters={{ ...FILTER_AWAL, klaster: "2" }}
        profil={profil}
        onResetFilters={onResetFilters}
      />,
    );
    expect(
      await screen.findByText("Tidak ada kecamatan yang cocok dengan filter"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atur ulang" }));
    expect(onResetFilters).toHaveBeenCalledTimes(1);
  });
});
