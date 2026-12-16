import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../admin/api";
import { hapusSesi } from "../../admin/sesi";
import AdminImporPage from "./AdminImporPage";

vi.mock("../../admin/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../admin/api")>();
  return {
    ...actual,
    daftarSumberData: vi.fn(),
    riwayatImpor: vi.fn(),
    pratinjauImpor: vi.fn(),
    komitImpor: vi.fn(),
  };
});

const PRATINJAU_BERSIH: api.PratinjauImpor = {
  berkas: "data_2024.csv",
  ukuran_byte: 1234,
  jumlah_baris: 3,
  tahun_terdeteksi: [2024],
  kode_tidak_dikenal: [],
  galat: [],
  valid: true,
};

const PRATINJAU_GALAT: api.PratinjauImpor = {
  berkas: "data_2024.csv",
  ukuran_byte: 1234,
  jumlah_baris: 1,
  tahun_terdeteksi: [2024],
  kode_tidak_dikenal: ["9999999"],
  galat: [
    {
      baris: 2,
      kolom: "kode_wilayah",
      kode: "kode_tidak_dikenal",
      pesan: "Kode wilayah '9999999' tidak ada di WILAYAH tingkat kecamatan",
    },
  ],
  valid: false,
};

async function renderImpor() {
  render(
    <MemoryRouter initialEntries={["/admin/impor"]}>
      <AdminImporPage />
    </MemoryRouter>,
  );
  await screen.findByRole("option", { name: /Data A/ });
}

function pilihBerkas(nama = "data_2024.csv") {
  const berkas = new File(["kode_wilayah,subsektor,tahun\n"], nama, {
    type: "text/csv",
  });
  fireEvent.change(screen.getByLabelText("Berkas CSV"), {
    target: { files: [berkas] },
  });
  return berkas;
}

describe("Halaman impor admin (Tahap 15a)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
    vi.mocked(api.daftarSumberData).mockResolvedValue([
      {
        id_sumber: 1,
        nama_dataset: "Data A",
        instansi: "BPS",
        tanggal_akses: "2026-12-16",
      },
    ]);
    vi.mocked(api.riwayatImpor).mockResolvedValue([]);
  });

  it("menampilkan batas 10 MB dan peringatan mode timpa", async () => {
    await renderImpor();

    expect(screen.getByText(/Batas ukuran 10 MB/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Timpa data tahun itu"));
    expect(
      screen.getByText(/Mode timpa akan menghapus dan mengganti seluruh data/),
    ).toBeInTheDocument();
  });

  it("pratinjau dengan galat menampilkan galat dan menonaktifkan Komit", async () => {
    vi.mocked(api.pratinjauImpor).mockResolvedValue(PRATINJAU_GALAT);
    await renderImpor();

    const berkas = pilihBerkas();
    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));

    expect(
      await screen.findByText(
        "Kode wilayah '9999999' tidak ada di WILAYAH tingkat kecamatan",
      ),
    ).toBeInTheDocument();
    expect(api.pratinjauImpor).toHaveBeenCalledWith(berkas, "tolak");
    expect(screen.getByText("2024")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Sumber data"), {
      target: { value: "1" },
    });
    expect(screen.getByRole("button", { name: "Komit" })).toBeDisabled();
  });

  it("pratinjau bersih mengaktifkan Komit hanya setelah sumber data dipilih", async () => {
    vi.mocked(api.pratinjauImpor).mockResolvedValue(PRATINJAU_BERSIH);
    await renderImpor();

    pilihBerkas();
    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));

    expect(await screen.findByText(/Pratinjau bersih/)).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("2024")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Komit" })).toBeDisabled();
    expect(
      screen.getByText(/Pilih sumber data terlebih dahulu agar Komit aktif/),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sumber data"), {
      target: { value: "1" },
    });
    expect(screen.getByRole("button", { name: "Komit" })).toBeEnabled();
  });

  it("sumber baru mewajibkan nama dataset dan instansi sebelum Komit", async () => {
    vi.mocked(api.pratinjauImpor).mockResolvedValue(PRATINJAU_BERSIH);
    await renderImpor();

    fireEvent.click(screen.getByLabelText("Buat sumber baru"));
    pilihBerkas();
    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));
    await screen.findByText(/Pratinjau bersih/);
    expect(screen.getByRole("button", { name: "Komit" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Nama dataset"), {
      target: { value: "Data Baru" },
    });
    expect(screen.getByRole("button", { name: "Komit" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Instansi"), {
      target: { value: "Dinas Pertanian" },
    });
    expect(screen.getByRole("button", { name: "Komit" })).toBeEnabled();
  });

  it("komit menampilkan ringkasan dan memuat ulang riwayat impor", async () => {
    vi.mocked(api.pratinjauImpor).mockResolvedValue(PRATINJAU_BERSIH);
    vi.mocked(api.komitImpor).mockResolvedValue({
      berkas: "data_2024.csv",
      mode: "tolak",
      tahun: 2024,
      tahun_terdeteksi: [2024],
      jumlah_baris: 3,
      baris_dihapus: 0,
      id_sumber: 1,
    });
    vi.mocked(api.riwayatImpor)
      .mockResolvedValueOnce([])
      .mockResolvedValue([
        {
          id_impor: 7,
          berkas: "data_2024.csv",
          tahun: 2024,
          jumlah_baris: 3,
          id_sumber: 1,
          pengguna: "admin",
          waktu: "2026-12-16T15:30:00",
        },
      ]);
    await renderImpor();

    const berkas = pilihBerkas();
    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));
    await screen.findByText(/Pratinjau bersih/);
    fireEvent.change(screen.getByLabelText("Sumber data"), {
      target: { value: "1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Komit" }));

    expect(
      await screen.findByRole("heading", { name: "Impor berhasil dikomit" }),
    ).toBeInTheDocument();
    expect(api.komitImpor).toHaveBeenCalledWith({
      berkas,
      mode: "tolak",
      idSumber: 1,
    });
    await waitFor(() => expect(api.riwayatImpor).toHaveBeenCalledTimes(2));
    const tabelRiwayat = await screen.findByRole("table", {
      name: "Riwayat impor data",
    });
    expect(within(tabelRiwayat).getByText("data_2024.csv")).toBeInTheDocument();
    expect(within(tabelRiwayat).getByText("admin")).toBeInTheDocument();
  });
});
