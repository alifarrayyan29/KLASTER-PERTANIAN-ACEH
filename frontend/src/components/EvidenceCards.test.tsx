import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ModelMetricsCard from "./ModelMetricsCard";
import ProfilClusterTable from "./ProfilClusterTable";

describe("ModelMetricsCard", () => {
  it("menampilkan metrik model dari data API", () => {
    render(
      <ModelMetricsCard
        loading={false}
        error={null}
        data={{
          tahun: 2023,
          algoritma: "K-Means pada skor PCA hasil transformasi CLR",
          variansi_pca: 0.789,
          persen_variansi_pca: 78.9,
          silhouette: 0.321,
          jumlah_cluster: 4,
          jumlah_komponen_pca: 3,
          jumlah_kecamatan: 290,
          jumlah_indikator: 10,
          tanggal_proses: "2023-06-15T00:00:00",
          status: "selesai",
        }}
      />,
    );
    expect(screen.getByText(/K-Means pada skor PCA/)).toBeInTheDocument();
    expect(screen.getByText("0,789")).toBeInTheDocument();
    expect(screen.getByText("78,9%")).toBeInTheDocument();
    expect(screen.getByText("0,321")).toBeInTheDocument();
    expect(screen.getByText("15 Juni 2023")).toBeInTheDocument();
  });
});

describe("ProfilClusterTable", () => {
  it("menampilkan komposisi dan rata-rata gurem per klaster", () => {
    render(
      <ProfilClusterTable
        loading={false}
        error={null}
        profil={[
          {
            nomor_cluster: 0,
            nama_cluster: "Lumbung Pangan",
            deskripsi: "sentra tanaman pangan",
            jumlah_kecamatan: 89,
            komposisi_usaha_persen: {
              "Tanaman Pangan": 50.52,
              Hortikultura: 10.42,
              Perkebunan: 24.72,
              Peternakan: 14.01,
              Perikanan: 0.32,
            },
            rata_rata_persen_gurem_pangan: 63.8,
          },
        ]}
      />,
    );
    expect(screen.getByText(/0 — Lumbung Pangan/)).toBeInTheDocument();
    expect(screen.getByText("50,52%")).toBeInTheDocument();
    expect(screen.getByText("63,80%")).toBeInTheDocument();
    expect(screen.getByText("89")).toBeInTheDocument();
    const titik = document.querySelector("table tbody td span span");
    expect(titik).toHaveClass("shrink-0", "rounded-full");
  });
});
