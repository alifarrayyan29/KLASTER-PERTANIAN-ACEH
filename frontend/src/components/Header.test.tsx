import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import Header from "./Header";

describe("Header", () => {
  it("membentuk subjudul dari data metode yang diberikan", () => {
    render(
      <Header
        title="Judul Uji"
        subtitle="317 kecamatan, 5 karakter pertanian, 8 indikator"
        onRiset={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Judul Uji" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("317 kecamatan, 5 karakter pertanian, 8 indikator"),
    ).toBeInTheDocument();
  });

  it("menampilkan tombol Riset dan tiga kotak Logo", () => {
    const onRiset = vi.fn();
    render(
      <Header title="Judul Uji" subtitle="Subjudul" onRiset={onRiset} />,
    );
    screen.getByRole("button", { name: "Riset" }).click();
    expect(onRiset).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("Logo")).toHaveLength(3);
  });
});
