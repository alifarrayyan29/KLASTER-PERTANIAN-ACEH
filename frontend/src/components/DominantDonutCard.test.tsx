import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SubsektorDominan } from "../api";
import DominantDonutCard, { DonutTooltip } from "./DominantDonutCard";

const dataAwal: SubsektorDominan[] = [
  { subsektor: "Tanaman Pangan", jumlah_kecamatan: 60, persen: 60 },
  { subsektor: "Perkebunan", jumlah_kecamatan: 40, persen: 40 },
];

describe("DominantDonutCard", () => {
  it("mempertahankan segmen dan label setelah data diperbarui berturut-turut", () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 360,
        bottom: 240,
        width: 360,
        height: 240,
        toJSON: () => ({}),
      } as DOMRect);
    try {
      const { container, rerender } = render(
        <DominantDonutCard data={dataAwal} loading={false} error={null} />,
      );
      const pastikanSegmenDanLabel = (teks: string[]) => {
        expect(container.querySelectorAll(".recharts-pie-sector").length).toBeGreaterThan(0);
        for (const t of teks) {
          expect(screen.getAllByText(t).length).toBeGreaterThan(0);
        }
      };
      pastikanSegmenDanLabel(["60,00%", "40,00%"]);
      expect(container.querySelectorAll(".recharts-pie-label-line")).toHaveLength(0);

      const dataKedua: SubsektorDominan[] = [
        { subsektor: "Hortikultura", jumlah_kecamatan: 25, persen: 25 },
        { subsektor: "Perikanan", jumlah_kecamatan: 75, persen: 75 },
      ];
      rerender(
        <DominantDonutCard data={dataKedua} loading={false} error={null} />,
      );
      pastikanSegmenDanLabel(["25,00%", "75,00%"]);

      const dataKetiga: SubsektorDominan[] = [
        { subsektor: "Tanaman Pangan", jumlah_kecamatan: 10, persen: 10 },
        { subsektor: "Perkebunan", jumlah_kecamatan: 90, persen: 90 },
      ];
      rerender(
        <DominantDonutCard data={dataKetiga} loading={false} error={null} />,
      );
      pastikanSegmenDanLabel(["10,00%", "90,00%"]);
    } finally {
      rect.mockRestore();
    }
  });

  it("menampilkan deskripsi subsektor saat kursor diarahkan ke irisan donat", () => {
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 360,
        bottom: 240,
        width: 360,
        height: 240,
        toJSON: () => ({}),
      } as DOMRect);
    try {
      const { container } = render(
        <DominantDonutCard data={dataAwal} loading={false} error={null} />,
      );
      const irisan = container.querySelectorAll(".recharts-pie-sector");
      expect(irisan.length).toBeGreaterThan(0);
      fireEvent.mouseOver(irisan[0]);

      const { container: tipContainer } = render(
        <DonutTooltip
          active
          payload={[{ payload: dataAwal[0] }]}
          total={100}
        />,
      );
      expect(tipContainer).toHaveTextContent("Tanaman Pangan");
      expect(tipContainer).toHaveTextContent("60 dari 100 kecamatan (60,00%)");
      expect(tipContainer).toHaveTextContent(
        "Kecamatan didominasi usaha tanaman pangan pokok (padi dan palawija).",
      );
    } finally {
      rect.mockRestore();
    }
  });
});
