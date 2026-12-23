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

  it("mempertahankan segmen dan label setelah data diperbarui berturut-turut", () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 720,
        bottom: 320,
        width: 720,
        height: 320,
        toJSON: () => ({}),
      } as DOMRect);
    try {
      const { container, rerender } = render(
        <ClusterStackCard
          profil={profil}
          selectedKlaster=""
          loading={false}
          error={null}
        />,
      );
      const pastikanSegmenDanLabel = (teks: string[]) => {
        expect(container.querySelectorAll(".recharts-bar-rectangle").length).toBeGreaterThan(0);
        for (const t of teks) {
          expect(screen.getAllByText(t).length).toBeGreaterThan(0);
        }
      };
      pastikanSegmenDanLabel(["50,00%", "20,00%"]);

      const profilBaru = profil.map((item) => ({
        ...item,
        komposisi_usaha_persen: {
          ...item.komposisi_usaha_persen,
          "Tanaman Pangan": 40,
          Hortikultura: 30,
        },
      }));
      rerender(
        <ClusterStackCard
          profil={profilBaru}
          selectedKlaster="1"
          loading={false}
          error={null}
        />,
      );
      pastikanSegmenDanLabel(["40,00%", "30,00%"]);
      expect(screen.getAllByText("40,00%").length).toBeGreaterThan(0);
      expect(screen.getAllByText("30,00%").length).toBeGreaterThan(0);

      const profilKetiga = profil.map((item) => ({
        ...item,
        komposisi_usaha_persen: {
          ...item.komposisi_usaha_persen,
          "Tanaman Pangan": 25,
          Perkebunan: 45,
        },
      }));
      rerender(
        <ClusterStackCard
          profil={profilKetiga}
          selectedKlaster="2"
          loading={false}
          error={null}
        />,
      );
      pastikanSegmenDanLabel(["25,00%", "45,00%"]);
      expect(screen.getAllByText("25,00%").length).toBeGreaterThan(0);
      expect(screen.getAllByText("45,00%").length).toBeGreaterThan(0);
    } finally {
      rect.mockRestore();
    }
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
