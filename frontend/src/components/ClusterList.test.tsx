import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ProfilKlaster } from "../api";
import ClusterList from "./ClusterList";

const profilTiruan: ProfilKlaster[] = [
  { nomor_cluster: 0, nama_cluster: "Lumbung Pangan", deskripsi: "sentra tanaman pangan", jumlah_kecamatan: 89, komposisi_usaha_persen: {} },
  { nomor_cluster: 1, nama_cluster: "Pangan Campuran", deskripsi: "wilayah pangan campuran", jumlah_kecamatan: 104, komposisi_usaha_persen: {} },
  { nomor_cluster: 2, nama_cluster: "Perkebunan Campuran", deskripsi: "perkebunan campuran", jumlah_kecamatan: 76, komposisi_usaha_persen: {} },
  { nomor_cluster: 3, nama_cluster: "Perkebunan-Hortikultura Dataran Tinggi", deskripsi: "dataran tinggi", jumlah_kecamatan: 21, komposisi_usaha_persen: {} },
];

describe("ClusterList", () => {
  it("menampilkan nama dan jumlah kecamatan tiap karakter", () => {
    render(
      <ClusterList profil={profilTiruan} selectedKlaster="" onSelect={vi.fn()} />,
    );
    expect(screen.getByText("Lumbung Pangan")).toBeInTheDocument();
    expect(screen.getByText("89 kecamatan")).toBeInTheDocument();
    expect(screen.getByText("104 kecamatan")).toBeInTheDocument();
    expect(screen.getByText("76 kecamatan")).toBeInTheDocument();
    expect(screen.getByText("21 kecamatan")).toBeInTheDocument();
  });

  it("klik baris memanggil handler, termasuk klaster 0", () => {
    const onSelect = vi.fn();
    render(
      <ClusterList profil={profilTiruan} selectedKlaster="" onSelect={onSelect} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Lumbung Pangan/ }));
    expect(onSelect).toHaveBeenCalledWith(0);
    fireEvent.click(
      screen.getByRole("button", { name: /Perkebunan-Hortikultura/ }),
    );
    expect(onSelect).toHaveBeenCalledWith(3);
  });

  it("membungkus nama klaster panjang tanpa memotong dan menyediakan title", () => {
    render(
      <ClusterList profil={profilTiruan} selectedKlaster="" onSelect={vi.fn()} />,
    );
    const namaPanjang = screen.getByText(
      "Perkebunan-Hortikultura Dataran Tinggi",
    );
    expect(namaPanjang).not.toHaveClass("truncate");
    expect(namaPanjang).toHaveClass("whitespace-normal", "break-words");
    expect(namaPanjang).toHaveAttribute(
      "title",
      "Perkebunan-Hortikultura Dataran Tinggi",
    );
  });

  it("menandai baris terpilih dengan aria-pressed", () => {
    render(
      <ClusterList profil={profilTiruan} selectedKlaster="0" onSelect={vi.fn()} />,
    );
    expect(
      screen.getByRole("button", { name: /Lumbung Pangan/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: /Pangan Campuran/ }),
    ).toHaveAttribute("aria-pressed", "false");
  });
});
