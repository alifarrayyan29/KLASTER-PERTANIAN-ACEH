import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FilterOpsi } from "../api";
import { FILTER_AWAL, type FilterState } from "../lib/filters";
import FilterBar from "./FilterBar";

const options: FilterOpsi = {
  kabupaten: [
    { kode: "1103", nama: "Aceh Selatan" },
    { kode: "1111", nama: "Aceh Utara" },
  ],
  klaster: [
    { nomor_cluster: 0, nama_cluster: "Lumbung Pangan", deskripsi: "sentra" },
  ],
  kategori_gurem: ["Rendah", "Sedang", "Tinggi"],
  kecamatan: [
    { kode: "1103010", nama: "Sawang", kabupaten: "Aceh Selatan" },
    { kode: "1112031", nama: "Sawang", kabupaten: "Aceh Utara" },
  ],
};

function renderBar(filters: FilterState = FILTER_AWAL) {
  const onChange = vi.fn();
  const onResetFilters = vi.fn();
  render(
    <FilterBar
      filters={filters}
      onChange={onChange}
      onResetFilters={onResetFilters}
      options={options}
      optionsError={null}
      tabAktif="gambaran"
      onTabChange={vi.fn()}
    />,
  );
  return { onChange, onResetFilters };
}

describe("FilterBar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("menunda perubahan pencarian 300 ms (debounce)", () => {
    const { onChange } = renderBar();
    const input = screen.getByLabelText("Cari Kecamatan");
    fireEvent.change(input, { target: { value: "sa" } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ q: "sa", kode: "" }),
    );
  });

  it("saran menampilkan kabupaten dan memilih saran menyetel kode persis (Sawang kedua)", () => {
    const { onChange } = renderBar();
    const input = screen.getByLabelText("Cari Kecamatan");
    fireEvent.change(input, { target: { value: "Sawang" } });
    expect(screen.getByText("Aceh Selatan")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("button", { name: /Sawang.*Aceh Utara/ }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ q: "Sawang", kode: "1112031" }),
    );
  });

  it("navigasi keyboard: panah memilih saran, Enter menetapkan, Escape menutup", () => {
    const { onChange } = renderBar();
    const input = screen.getByLabelText("Cari Kecamatan");
    fireEvent.change(input, { target: { value: "Sawang" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "saran-1103010");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "saran-1112031");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ q: "Sawang", kode: "1112031" }),
    );

    fireEvent.change(input, { target: { value: "Sawang" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(
      screen.queryByRole("button", { name: /Sawang.*Aceh Utara/ }),
    ).toBeNull();
  });

  it("tombol Atur ulang hanya tampil bila filter aktif dan memanggil handler", () => {
    const { onResetFilters } = renderBar(FILTER_AWAL);
    expect(screen.queryByRole("button", { name: "Atur ulang" })).toBeNull();
    vi.useRealTimers();
    const { onResetFilters: onReset2 } = renderBar({
      ...FILTER_AWAL,
      klaster: "0",
    });
    fireEvent.click(screen.getByRole("button", { name: "Atur ulang" }));
    expect(onReset2).toHaveBeenCalledTimes(1);
    void onResetFilters;
  });
});
