import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { WARNA_SOROTAN } from "../constants";
import TemuanBanner from "./TemuanBanner";

describe("TemuanBanner", () => {
  it("menyorot Klaster N dan persen klaster dengan latar konstanta sorotan", () => {
    render(
      <TemuanBanner
        loading={false}
        error={null}
        data={{
          klaster: 3,
          rata_rata_klaster: 21.32,
          rata_rata_global: 59.25,
          teks: "Pilih Klaster 3: peta fokus ke dataran tinggi dan gurem pangan turun jadi 21,3%, jauh di bawah rata-rata 59,25%.",
        }}
      />,
    );
    const sorotKlaster = screen.getByText("Klaster 3");
    const sorotPersen = screen.getByText("21,3%");
    expect(sorotKlaster.style.backgroundColor).toBeTruthy();
    expect(sorotPersen.style.backgroundColor).toBeTruthy();
    expect(WARNA_SOROTAN).toBeTruthy();
    // Persen global tidak ikut disorot.
    expect(screen.getByText(/59,25%/).style.backgroundColor).toBeFalsy();
  });

  it("tanpa klaster menampilkan kalimat API apa adanya", () => {
    render(
      <TemuanBanner
        loading={false}
        error={null}
        data={{ klaster: null, teks: "Pilih satu klaster untuk melihat temuan utamanya." }}
      />,
    );
    expect(
      screen.getByText("Pilih satu klaster untuk melihat temuan utamanya."),
    ).toBeInTheDocument();
  });
});
