import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { BatasFeatureCollection, ProfilKlaster, TitikKecamatan } from "../api";
import { config } from "../config";
import {
  KETEBALAN_GARIS_LATAR_BATAS,
  WARNA_GARIS_LATAR_BATAS,
  WARNA_ISI_LATAR_BATAS,
  WARNA_KLASTER,
} from "../constants";
import MapCard from "./MapCard";

const batasTiruan: BatasFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [95, 5],
            [96, 5],
            [96, 6],
            [95, 6],
            [95, 5],
          ],
        ],
      },
      properties: { kode: "1101010", klaster: 0 },
    },
  ],
};

const titikTiruan: TitikKecamatan[] = [
  {
    kode: "1101010",
    nama: "Teupah Selatan",
    kabupaten: "Simeulue",
    latitude: 5.5,
    longitude: 95.5,
    klaster: 0,
    total_usaha: 1000,
    persen_gurem_pangan: 50,
    kategori_gurem: "Rendah",
  },
];

const profilTiruan: ProfilKlaster[] = [
  {
    nomor_cluster: 0,
    nama_cluster: "Lumbung Pangan",
    deskripsi: "sentra tanaman pangan",
    jumlah_kecamatan: 89,
    komposisi_usaha_persen: {},
  },
];

function renderMap(
  batas: BatasFeatureCollection | null,
  selectedKode?: string,
) {
  return render(
    <MapCard
      batas={batas}
      points={titikTiruan}
      profil={profilTiruan}
      selectedKlaster=""
      selectedKode={selectedKode}
      onSelectKlaster={() => {}}
      onSelectPoint={() => {}}
      loading={false}
      error={null}
    />,
  );
}

describe("MapCard latar batas", () => {
  it("menggambar latar koroplet sesuai klaster aktif dan tanpa ubin", () => {
    const { container } = renderMap(batasTiruan);
    const paths = [...container.querySelectorAll("path")];
    const latar = paths.find(
      (p) =>
        !p.classList.contains("leaflet-interactive") &&
        (p.getAttribute("fill") ?? "").toLowerCase() ===
          WARNA_KLASTER[0].toLowerCase(),
    );
    expect(latar).toBeTruthy();
    expect((latar?.getAttribute("stroke") ?? "").toLowerCase()).toBe(
      WARNA_GARIS_LATAR_BATAS.toLowerCase(),
    );
    expect(latar?.getAttribute("stroke-width")).toBe(
      String(KETEBALAN_GARIS_LATAR_BATAS),
    );
    expect(container.querySelectorAll("img.leaflet-tile")).toHaveLength(0);
    expect(container.querySelector(".leaflet-control-attribution")?.textContent).toContain(
      config.batasAtribusi,
    );
  });

  it("meredam poligon di luar filter dengan warna abu terang", () => {
    const batasDua: BatasFeatureCollection = {
      type: "FeatureCollection",
      features: [
        ...batasTiruan.features,
        {
          type: "Feature",
          geometry: batasTiruan.features[0].geometry,
          properties: { kode: "1102010", klaster: 1 },
        },
      ],
    };
    const { container } = renderMap(batasDua);
    const paths = [...container.querySelectorAll("path")];
    const diLuarFilter = paths.find(
      (p) =>
        !p.classList.contains("leaflet-interactive") &&
        (p.getAttribute("fill") ?? "").toLowerCase() ===
          WARNA_ISI_LATAR_BATAS.toLowerCase(),
    );
    expect(diLuarFilter).toBeTruthy();
  });

  it("tetap tampil dengan titik bila batas kosong (gagal dimuat)", () => {
    const { container } = renderMap(null);
    expect(
      screen.getByText("Peta kecamatan: warna = klaster, ukuran = usaha"),
    ).toBeInTheDocument();
    expect(
      container.querySelectorAll("path.leaflet-interactive"),
    ).toHaveLength(1);
  });

  it("menampilkan nama daerah dan deskripsi klaster pada popup titik terpilih", () => {
    const { container } = renderMap(batasTiruan, "1101010");
    const popup = container.querySelector(".leaflet-popup-content");
    expect(popup?.textContent).toContain("Teupah Selatan");
    expect(popup?.textContent).toContain("Simeulue");
    expect(popup?.textContent).toContain("Lumbung Pangan");
    expect(popup?.textContent).toContain("sentra tanaman pangan");
    expect(popup?.textContent).toContain("Total usaha: 1.000");
  });

  it("konfigurasi dan kode peta tidak memakai URL tile eksternal", () => {
    const rawConfig = JSON.parse(
      readFileSync(resolve(process.cwd(), "../config/app_config.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(rawConfig.basemap).toBeUndefined();
    expect(rawConfig.batasAtribusi).toBe(
      "Batas wilayah: BIG, edisi Juni 2026 (disederhanakan)",
    );
    const sumberPeta = readFileSync(
      resolve(process.cwd(), "src/components/MapCard.tsx"),
      "utf8",
    );
    expect(sumberPeta).not.toContain(["tile", "Layer"].join(""));
    expect(sumberPeta).not.toContain("http");
  });

  it("menampilkan kontrol pusatkan peta dan legenda ukuran usaha", () => {
    renderMap(batasTiruan);
    expect(
      screen.getByRole("button", { name: "Pusatkan peta" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Legenda ukuran titik")).toHaveTextContent(
      "usaha besar",
    );
  });
});
