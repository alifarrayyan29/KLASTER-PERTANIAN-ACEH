import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { routes } from "../router";
import { hapusSesi } from "./sesi";

describe("Rute admin dan tautan footer (Tahap 15a)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
  });

  it.each(["/admin", "/admin/impor", "/admin/klaster"])(
    "mengalihkan %s ke halaman masuk bila belum ada token",
    async (awal) => {
      const router = createMemoryRouter(routes, { initialEntries: [awal] });
      render(<RouterProvider router={router} />);

      expect(
        await screen.findByRole("heading", { name: "Masuk Admin" }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/admin/masuk");
    },
  );

  it("menampilkan tautan Admin di navigasi atas di samping Layanan, bukan di footer", () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ["/layanan"],
    });
    render(<RouterProvider router={router} />);

    const tautanAdmin = screen.getByRole("link", { name: "Admin" });
    expect(tautanAdmin).toHaveAttribute("href", "/admin");
    expect(tautanAdmin.closest("footer")).toBeNull();

    const navigasiPortal = screen.getByRole("navigation", {
      name: "Navigasi portal",
    });
    expect(
      within(navigasiPortal).getByRole("link", { name: "Admin" }),
    ).toBe(tautanAdmin);
    expect(
      within(navigasiPortal)
        .getAllByRole("link")
        .map((tautan) => tautan.textContent),
    ).toEqual(["Beranda", "Layanan", "Panduan", "Admin"]);
  });
});
