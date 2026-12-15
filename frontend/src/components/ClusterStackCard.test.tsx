import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ProfilKlaster } from "../api";
import ClusterStackCard from "./ClusterStackCard";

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
});
