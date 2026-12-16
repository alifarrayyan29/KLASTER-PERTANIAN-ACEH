import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { daftarProsesKlaster } from "./api";
import RuteAdmin from "./RuteAdmin";
import {
  hapusSesi,
  KUNCI_TOKEN_ADMIN,
  simpanSesi,
} from "./sesi";

function HalamanMasukUji() {
  const location = useLocation();
  const state = location.state as { pesan?: string } | null;
  return (
    <div>
      <h1>Masuk Admin</h1>
      {state?.pesan && <p>{state.pesan}</p>}
    </div>
  );
}

function HalamanPicu401() {
  const [status, setStatus] = useState("siap");
  return (
    <div>
      <h1>Halaman admin</h1>
      <button
        type="button"
        onClick={() => {
          daftarProsesKlaster().catch(() => setStatus("gagal"));
        }}
      >
        Picu 401
      </button>
      <span>{status}</span>
    </div>
  );
}

function buatRouter(awal: string, halamanIndex = <h1>Ringkasan admin</h1>) {
  return createMemoryRouter(
    [
      { path: "/admin/masuk", element: <HalamanMasukUji /> },
      {
        path: "/admin",
        element: <RuteAdmin />,
        children: [
          { index: true, element: halamanIndex },
          { path: "impor", element: <h1>Impor admin</h1> },
        ],
      },
    ],
    { initialEntries: [awal] },
  );
}

describe("RuteAdmin (Tahap 15a)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("mengalihkan ke /admin/masuk dengan pesan jelas bila token tidak ada", async () => {
    const router = buatRouter("/admin/impor");
    render(<RouterProvider router={router} />);

    expect(
      await screen.findByRole("heading", { name: "Masuk Admin" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/masuk");
    expect(
      screen.getByText(/Silakan masuk untuk membuka halaman admin/),
    ).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });

  it("mengalihkan bila token kedaluwarsa lalu menghapus sesi", async () => {
    simpanSesi("token-kedaluwarsa", -1);
    const router = buatRouter("/admin");
    render(<RouterProvider router={router} />);

    expect(
      await screen.findByRole("heading", { name: "Masuk Admin" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/masuk");
    expect(screen.getByText(/kedaluwarsa/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull(),
    );
  });

  it("menampilkan halaman admin bila token masih berlaku", async () => {
    simpanSesi("token-valid", 900);
    const router = buatRouter("/admin");
    render(<RouterProvider router={router} />);

    expect(
      await screen.findByRole("heading", { name: "Ringkasan admin" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin");
  });

  it("menghapus token saat tombol Keluar ditekan dan kembali ke halaman masuk", async () => {
    simpanSesi("token-valid", 900);
    window.localStorage.clear();
    const router = buatRouter("/admin");
    render(<RouterProvider router={router} />);

    fireEvent.click(await screen.findByRole("button", { name: "Keluar" }));

    expect(
      await screen.findByRole("heading", { name: "Masuk Admin" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/masuk");
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it("mengakhiri sesi otomatis setelah token kedaluwarsa (15 menit)", async () => {
    vi.useFakeTimers();
    simpanSesi("token-valid", 900);
    const router = buatRouter("/admin");
    render(<RouterProvider router={router} />);

    expect(
      screen.getByRole("heading", { name: "Ringkasan admin" }),
    ).toBeInTheDocument();
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBe("token-valid");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(900 * 1000);
    });

    expect(
      screen.getByRole("heading", { name: "Masuk Admin" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/masuk");
    expect(screen.getByText(/kedaluwarsa/i)).toBeInTheDocument();
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it("menghapus token dan mengalihkan dengan pesan sesi berakhir saat API membalas 401", async () => {
    simpanSesi("token-valid", 900);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({ detail: "Token tidak valid atau sudah kedaluwarsa" }),
      })),
    );
    const router = buatRouter("/admin", <HalamanPicu401 />);
    render(<RouterProvider router={router} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Picu 401" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Masuk Admin" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/admin/masuk");
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(
      await screen.findByText("Sesi Anda telah berakhir. Silakan masuk kembali."),
    ).toBeInTheDocument();
  });
});
