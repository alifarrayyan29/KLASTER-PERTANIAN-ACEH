import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Ringkasan } from "../api";
import StatCards from "./StatCards";

const dataTiruan: Ringkasan = {
  jumlah_kecamatan: 12,
  jumlah_kabupaten: 3,
  rata_rata_persen_gurem_pangan: 45.5,
  total_usaha_tanaman_pangan: 12345,
};

describe("StatCards", () => {
  it("menampilkan nilai dari data berbentuk respons API dengan format id-ID", () => {
    render(<StatCards data={dataTiruan} loading={false} error={null} />);
    expect(screen.getByText("Kecamatan")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("45,50%")).toBeInTheDocument();
    expect(screen.getByText("12.345")).toBeInTheDocument();
  });

  it("menampilkan status galat bila data gagal dimuat", () => {
    render(
      <StatCards data={null} loading={false} error="Gagal menghubungi server." />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Gagal menghubungi server.",
    );
  });

  it("tombol Coba lagi memanggil handler muat ulang", () => {
    const onRetry = vi.fn();
    render(
      <StatCards
        data={null}
        loading={false}
        error="Gagal menghubungi server."
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
