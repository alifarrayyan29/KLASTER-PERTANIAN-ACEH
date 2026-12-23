import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { KomposisiKabupaten, ProfilKlaster } from "../api";
import KabupatenStackCard from "./KabupatenStackCard";

const profil: ProfilKlaster[] = [0, 1, 2, 3].map((nomor) => ({
  nomor_cluster: nomor,
  nama_cluster: `Klaster ${nomor}`,
  deskripsi: "d",
  jumlah_kecamatan: 10,
  komposisi_usaha_persen: {},
}));

describe("KabupatenStackCard", () => {
  it("menampilkan judul legenda klaster", () => {
    render(
      <KabupatenStackCard
        data={[]}
        profil={profil}
        loading={false}
        error={null}
      />,
    );
    expect(screen.getByText("Klaster:")).toBeInTheDocument();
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
    const dataAwal: KomposisiKabupaten[] = [
      { nama: "Simeulue", per_klaster: { "0": 6, "1": 4, "2": 0, "3": 0 } },
    ];
    try {
      const { container, rerender } = render(
        <KabupatenStackCard
          data={dataAwal}
          profil={profil}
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
      pastikanSegmenDanLabel(["6", "4"]);

      const dataKedua: KomposisiKabupaten[] = [
        { nama: "Aceh Besar", per_klaster: { "0": 2, "1": 9, "2": 1, "3": 0 } },
        { nama: "Bireuen", per_klaster: { "0": 3, "1": 5, "2": 7, "3": 2 } },
      ];
      rerender(
        <KabupatenStackCard
          data={dataKedua}
          profil={profil}
          loading={false}
          error={null}
        />,
      );
      pastikanSegmenDanLabel(["9", "7"]);

      const dataKetiga: KomposisiKabupaten[] = [
        { nama: "Pidie", per_klaster: { "0": 11, "1": 3, "2": 0, "3": 5 } },
      ];
      rerender(
        <KabupatenStackCard
          data={dataKetiga}
          profil={profil}
          loading={false}
          error={null}
        />,
      );
      pastikanSegmenDanLabel(["11", "5"]);
    } finally {
      rect.mockRestore();
    }
  });
});
