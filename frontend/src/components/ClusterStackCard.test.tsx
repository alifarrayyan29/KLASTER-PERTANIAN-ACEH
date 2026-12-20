import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ProfilKlaster } from "../api";
import { WARNA_KLASTER } from "../constants";
import ClusterStackCard, { TickKlaster } from "./ClusterStackCard";

const profil: ProfilKlaster[] = [0, 1, 2, 3].map((nomor) => ({
  nomor_cluster: nomor,
  nama_cluster: `Klaster ${nomor}`,
  deskripsi: "d",
  jumlah_kecamatan: 10,
  komposisi_usaha_persen: {
    "Tanaman Pangan": 50,
    Hortikultura: 20,
    Perkebunan: 20,
    Peternakan: 5,
    Perikanan: 5,
  },
  rata_rata_persen_gurem_pangan: 50,
}));

describe("ClusterStackCard (keputusan A3)", () => {
  it("tetap menampilkan keempat klaster walau satu klaster terpilih", () => {
    render(
      <ClusterStackCard
        profil={profil}
        selectedKlaster="3"
        loading={false}
        error={null}
      />,
    );
    const aria = screen.getByRole("img").getAttribute("aria-label") ?? "";
    expect(aria).toContain("Klaster 0");
    expect(aria).toContain("Klaster 3");
    // Label axis Recharts tidak ter-render pada lebar 0 di jsdom;
    // ringkasan aria di atas membuktikan keempat baris dipertahankan.
  });

  it("menampilkan subjudul pembeda dan judul legenda subsektor", () => {
    render(
      <ClusterStackCard
        profil={profil}
        selectedKlaster=""
        loading={false}
        error={null}
      />,
    );
    expect(
      screen.getByText("Warna menunjukkan subsektor usaha, bukan klaster"),
    ).toBeInTheDocument();
    expect(screen.getByText("Subsektor:")).toBeInTheDocument();
  });

  it("label sumbu menampilkan nomor klaster, nama klaster, dan bulatan warna klaster", () => {
    const { container } = render(
      <svg>
        <TickKlaster
          x={172}
          y={40}
          namaKlaster={new Map([[0, "Lumbung Pangan"]])}
          payload={{ value: "Klaster 0" }}
        />
      </svg>,
    );
    expect(screen.getByText("Klaster 0")).toBeInTheDocument();
    expect(screen.getByText("Lumbung Pangan")).toBeInTheDocument();
    expect(container.querySelector("circle")).toHaveAttribute(
      "fill",
      WARNA_KLASTER[0],
    );
  });

  it("memecah nama klaster panjang agar label sumbu tidak terpotong", () => {
    render(
      <svg>
        <TickKlaster
          x={172}
          y={40}
          namaKlaster={
            new Map([[3, "Perkebunan-Hortikultura Dataran Tinggi"]])
          }
          payload={{ value: "Klaster 3" }}
        />
      </svg>,
    );
    expect(screen.getByText("Klaster 3")).toBeInTheDocument();
    expect(screen.getByText("Perkebunan-Hortikultura")).toBeInTheDocument();
    expect(screen.getByText("Dataran Tinggi")).toBeInTheDocument();
  });
});
