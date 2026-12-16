import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../../admin/api";
import { hapusSesi, KUNCI_TOKEN_ADMIN } from "../../admin/sesi";
import AdminMasukPage from "./AdminMasukPage";

vi.mock("../../admin/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../admin/api")>();
  return { ...actual, loginAdmin: vi.fn() };
});

function renderMasuk() {
  const router = createMemoryRouter(
    [
      { path: "/admin/masuk", element: <AdminMasukPage /> },
      { path: "/admin", element: <div>Halaman admin utama</div> },
    ],
    { initialEntries: ["/admin/masuk"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function isiForm(username = "admin", password = "rahasia") {
  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: username },
  });
  fireEvent.change(screen.getByLabelText("Kata sandi"), {
    target: { value: password },
  });
}

describe("Halaman masuk admin (Tahap 15a)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
  });

  it("login berhasil menyimpan token di sessionStorage dan mengalihkan ke /admin", async () => {
    vi.mocked(api.loginAdmin).mockResolvedValue({
      access_token: "token-berhasil",
      token: "token-berhasil",
      token_type: "bearer",
      expires_in: 900,
    });
    const router = renderMasuk();

    isiForm();
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/admin"),
    );
    expect(api.loginAdmin).toHaveBeenCalledWith("admin", "rahasia");
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBe(
      "token-berhasil",
    );
    expect(window.localStorage.length).toBe(0);
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const kunci = window.sessionStorage.key(i)!;
      expect(window.sessionStorage.getItem(kunci)).not.toContain("rahasia");
    }
  });

  it("login gagal 401 menampilkan pesan yang jelas dan tidak menyimpan sandi/token", async () => {
    vi.mocked(api.loginAdmin).mockRejectedValue(
      new api.AdminApiError(401, "Username atau kata sandi salah"),
    );
    const router = renderMasuk();

    isiForm();
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Username atau kata sandi salah.",
      ),
    );
    expect(router.state.location.pathname).toBe("/admin/masuk");
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(screen.getByLabelText("Kata sandi")).toHaveValue("");
  });

  it("login 429 menampilkan pesan terlalu banyak percobaan", async () => {
    vi.mocked(api.loginAdmin).mockRejectedValue(
      new api.AdminApiError(429, "Terlalu banyak percobaan login."),
    );
    renderMasuk();

    isiForm();
    fireEvent.click(screen.getByRole("button", { name: "Masuk" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Terlalu banyak percobaan, coba lagi beberapa menit.",
      ),
    );
  });

  it("menampilkan pesan sesi berakhir yang dibawa dari pengalihan", () => {
    const router = createMemoryRouter(
      [
        { path: "/admin/masuk", element: <AdminMasukPage /> },
        { path: "/admin", element: <div>Halaman admin utama</div> },
      ],
      {
        initialEntries: [
          {
            pathname: "/admin/masuk",
            state: { pesan: "Sesi Anda telah berakhir. Silakan masuk kembali." },
          },
        ],
      },
    );
    render(<RouterProvider router={router} />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sesi Anda telah berakhir. Silakan masuk kembali.",
    );
  });
});
