import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ProfilKlaster } from "../api";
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
});
