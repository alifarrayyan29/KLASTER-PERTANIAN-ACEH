import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import App from "./App";
import { config } from "./config";

describe("kerangka Tahap 0", () => {
  it("menampilkan judul dari berkas konfigurasi pusat", () => {
    expect(config.appTitle).toBe("Empat Karakter Pertanian Aceh");
    expect(config.ambangGuremPangan).toEqual({ rendahMax: 50.0, sedangMax: 77.2 });
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Empat Karakter Pertanian Aceh" }),
    ).toBeInTheDocument();
  });
});
