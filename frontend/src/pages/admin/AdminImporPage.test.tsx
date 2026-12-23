import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
    daftarKolomImpor: vi.fn(),
    unduhTemplateImpor: vi.fn(),
    unduhDaftarKodeWilayah: vi.fn(),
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
  kolom: ["kode_wilayah", "subsektor", "tahun", "jumlah_usaha", "jumlah_gurem"],
  contoh_baris: [["1101010", "Tanaman Pangan", "2025", "100", "40"]],
  kolom_hilang: [],
  kolom_tambahan: [],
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
  kolom: ["kode_wilayah", "subsektor", "tahun", "jumlah_usaha", "jumlah_gurem"],
  contoh_baris: [["9999999", "Tanaman Pangan", "2025", "10", "2"]],
  kolom_hilang: [],
  kolom_tambahan: [],
};

const SKEMA_KOLOM: api.KolomSkemaImpor[] = [
  {
    nama: "kode_wilayah",
    wajib: true,
    tipe: "teks",
    contoh: "1101010",
    aturan: "Kode kecamatan 7 digit yang ada di WILAYAH",
  },
  {
    nama: "subsektor",
    wajib: true,
    tipe: "teks",
    contoh: "Tanaman Pangan",
    aturan: "Nama subsektor sesuai JENIS_SUBSEKTOR",
  },
  {
    nama: "tahun",
    wajib: true,
    tipe: "bilangan bulat",
    contoh: "2023",
    aturan: "Bilangan bulat tahun data",
  },
  {
    nama: "jumlah_usaha",
    wajib: true,
    tipe: "bilangan bulat",
    contoh: "100",
    aturan: "Bilangan bulat >= 0",
  },
  {
    nama: "jumlah_gurem",
    wajib: true,
    tipe: "bilangan bulat",
    contoh: "40",
    aturan: "Bilangan bulat >= 0 dan <= jumlah_usaha",
  },
];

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
    vi.mocked(api.daftarKolomImpor).mockResolvedValue(SKEMA_KOLOM);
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

describe("AdminImporPage tahap 15c (template, panduan, pratinjau data)", () => {
  const descriptorCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const descriptorRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  let tautanDiklik: Array<{ href: string; download: string }> = [];
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
    tautanDiklik = [];
    createObjectURL = vi.fn(() => "blob:uji-unduhan");
    revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeObjectURL,
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function (this: HTMLAnchorElement) {
        tautanDiklik.push({
          href: this.getAttribute("href") ?? "",
          download: this.download,
        });
      },
    );
    vi.mocked(api.daftarSumberData).mockResolvedValue([
      {
        id_sumber: 1,
        nama_dataset: "Data A",
        instansi: "BPS",
        tanggal_akses: "2026-12-16",
      },
    ]);
    vi.mocked(api.riwayatImpor).mockResolvedValue([]);
    vi.mocked(api.daftarKolomImpor).mockResolvedValue(SKEMA_KOLOM);
    vi.mocked(api.unduhTemplateImpor).mockResolvedValue(
      new Blob(["kode_wilayah,subsektor\n"], { type: "text/csv" }),
    );
    vi.mocked(api.unduhDaftarKodeWilayah).mockResolvedValue(
      new Blob(["kode_kecamatan,nama_kecamatan\n"], { type: "text/csv" }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (descriptorCreate) {
      Object.defineProperty(URL, "createObjectURL", descriptorCreate);
    } else {
      delete (URL as unknown as Record<string, unknown>).createObjectURL;
    }
    if (descriptorRevoke) {
      Object.defineProperty(URL, "revokeObjectURL", descriptorRevoke);
    } else {
      delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
    }
  });

  it("menampilkan panel template dan panduan kolom dari skema", async () => {
    await renderImpor();

    expect(
      screen.getByRole("heading", { name: "Template dan panduan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Simpan kolom kode sebagai teks, gunakan pemisah koma, dan ganti baris contoh dengan data Anda\. Baris contoh sengaja akan ditolak\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unduh template kosong" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unduh template contoh" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Unduh daftar kode wilayah" }),
    ).toBeInTheDocument();

    const tabelPanduan = await screen.findByRole("table", {
      name: "Panduan kolom",
    });
    expect(api.daftarKolomImpor).toHaveBeenCalledTimes(1);
    expect(within(tabelPanduan).getByText("kode_wilayah")).toBeInTheDocument();
    expect(
      within(tabelPanduan).getByText("Kode kecamatan 7 digit yang ada di WILAYAH"),
    ).toBeInTheDocument();
    expect(
      within(tabelPanduan).getAllByText("bilangan bulat"),
    ).toHaveLength(3);
    expect(within(tabelPanduan).getAllByText("Ya")).toHaveLength(5);
  });

  it("tombol unduh memanggil API ber-token dan mengunduh blob tanpa token di URL", async () => {
    await renderImpor();

    fireEvent.click(
      screen.getByRole("button", { name: "Unduh template kosong" }),
    );
    await waitFor(() =>
      expect(api.unduhTemplateImpor).toHaveBeenCalledWith("kosong"),
    );
    await waitFor(() => expect(tautanDiklik).toHaveLength(1));
    expect(tautanDiklik[0].download).toBe("template_impor_pertanian.csv");
    expect(tautanDiklik[0].href).toMatch(/^blob:/);
    expect(tautanDiklik[0].href.toLowerCase()).not.toContain("token");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Unduh template contoh" }),
      ).toBeEnabled(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Unduh template contoh" }),
    );
    await waitFor(() =>
      expect(api.unduhTemplateImpor).toHaveBeenCalledWith("contoh"),
    );
    await waitFor(() => expect(tautanDiklik).toHaveLength(2));
    expect(tautanDiklik[1].download).toBe("template_impor_pertanian.csv");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Unduh daftar kode wilayah" }),
      ).toBeEnabled(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Unduh daftar kode wilayah" }),
    );
    await waitFor(() => expect(api.unduhDaftarKodeWilayah).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(tautanDiklik).toHaveLength(3));
    expect(tautanDiklik[2].download).toBe("daftar_kode_wilayah.csv");
    for (const tautan of tautanDiklik) {
      expect(tautan.href).toMatch(/^blob:/);
      expect(tautan.href.toLowerCase()).not.toContain("token");
      expect(tautan.href).not.toContain("Bearer");
    }
    expect(api.unduhTemplateImpor).toHaveBeenCalledTimes(2);
    expect(createObjectURL).toHaveBeenCalledTimes(3);
    expect(revokeObjectURL).toHaveBeenCalledTimes(3);
  });

  it("menampilkan pesan spesifik server untuk pemisah_bukan_koma", async () => {
    vi.mocked(api.pratinjauImpor).mockRejectedValue(
      new api.AdminApiError(
        400,
        "Pemisah kolom terdeteksi titik koma; simpan CSV dengan pemisah koma",
        "pemisah_bukan_koma",
        { detail: { kode: "pemisah_bukan_koma" } },
      ),
    );
    await renderImpor();

    pilihBerkas("berpemisah_titik_koma.csv");
    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));

    expect(
      await screen.findByText(
        "Pemisah kolom terdeteksi titik koma; simpan CSV dengan pemisah koma",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Format berkas tidak dikenali/),
    ).not.toBeInTheDocument();
  });

  it("menampilkan 10 baris pratinjau, galat tersorot, kolom hilang/tambahan, dan teks HTML aman", async () => {
    const teksHtml = "<script>alert(1)</script>";
    const teksPanjang = "teks-panjang-".repeat(12);
    const kolom = [
      "kode_wilayah",
      "subsektor",
      "jumlah_usaha",
      "jumlah_gurem",
      "catatan",
    ];
    const contohBaris = [
      ["9999999", "Tanaman Pangan", "10", "20", teksHtml],
      ...Array.from({ length: 11 }, (_, indeks) => [
        "1101010",
        "Tanaman Pangan",
        String(100 + indeks),
        "40",
        teksPanjang,
      ]),
    ];
    vi.mocked(api.pratinjauImpor).mockResolvedValue({
      berkas: "data_2024.csv",
      ukuran_byte: 1234,
      jumlah_baris: 1450,
      tahun_terdeteksi: [],
      kode_tidak_dikenal: ["9999999"],
      galat: [
        {
          baris: 2,
          kolom: "kode_wilayah",
          kode: "kode_tidak_dikenal",
          pesan:
            "Kode wilayah '9999999' tidak ada di WILAYAH tingkat kecamatan",
        },
        {
          baris: 2,
          kolom: "jumlah_gurem",
          kode: "gurem_melebihi_usaha",
          pesan:
            "jumlah_gurem (20) pada baris 2 melebihi jumlah_usaha (10)",
        },
      ],
      valid: false,
      kolom,
      contoh_baris: contohBaris,
      kolom_hilang: ["tahun"],
      kolom_tambahan: ["catatan"],
    });
    await renderImpor();
    pilihBerkas();
    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));

    const tabel = await screen.findByRole("table", {
      name: "Pratinjau data",
    });
    expect(
      screen.getByText("Menampilkan 10 dari 1.450 baris"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Kolom wajib hilang: tahun/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /Kolom tambahan di luar skema \(diabaikan saat impor\): catatan/,
      ),
    ).toBeInTheDocument();
    expect(
      within(tabel)
        .getAllByRole("columnheader")
        .map((sel) => sel.textContent),
    ).toEqual(["Baris", ...kolom]);
    const semuaBaris = within(tabel).getAllByRole("row");
    expect(semuaBaris).toHaveLength(11);
    expect(
      within(tabel)
        .getAllByRole("rowheader")
        .map((sel) => sel.textContent?.replace(/[^0-9]/g, "")),
    ).toEqual(["2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);

    const barisGalat = semuaBaris[1];
    expect(barisGalat).toHaveAttribute("data-galat", "true");
    expect(within(barisGalat).getByText("galat")).toBeInTheDocument();
    const selGalat = within(barisGalat).getAllByRole("cell");
    expect(selGalat[0]).toHaveAttribute("data-galat", "true");
    expect(selGalat[0]).toHaveTextContent("9999999");
    expect(selGalat[0]).toHaveAttribute(
      "title",
      "Kode wilayah '9999999' tidak ada di WILAYAH tingkat kecamatan",
    );
    expect(selGalat[3]).toHaveAttribute("data-galat", "true");
    expect(selGalat[1]).not.toHaveAttribute("data-galat");
    expect(within(barisGalat).getByText(teksHtml)).toBeInTheDocument();
    expect(tabel.querySelector("script")).toBeNull();

    expect(semuaBaris[2]).not.toHaveAttribute("data-galat");
    expect(
      within(semuaBaris[2]).getByTitle(teksPanjang),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sumber data"), {
      target: { value: "1" },
    });
    expect(screen.getByRole("button", { name: "Komit" })).toBeDisabled();
  });
});
