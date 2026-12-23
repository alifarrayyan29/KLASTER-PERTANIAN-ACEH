import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AdminApiError,
  daftarKolomImpor,
  pesanGalatAdmin,
  pratinjauImpor,
  unduhDaftarKodeWilayah,
  unduhTemplateImpor,
} from "./api";
import { hapusSesi, simpanSesi } from "./sesi";
import { API_BASE_URL } from "../lib/apiBase";

const TOKEN_UJI = "token-rahasia-uji-15c";

function responsBlob(blob: Blob): Response {
  return {
    ok: true,
    status: 200,
    blob: async () => blob,
  } as unknown as Response;
}

function responsGalat(status: number, payload: unknown): Response {
  return {
    ok: false,
    status,
    json: async () => payload,
  } as unknown as Response;
}

describe("admin API tahap 15c (unduhan ber-token dan galat pemisah)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.restoreAllMocks();
    hapusSesi();
    simpanSesi(TOKEN_UJI, 900);
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    hapusSesi();
  });

  it("mengunduh template kosong, template contoh, dan daftar kode wilayah dengan Bearer tanpa token di URL", async () => {
    const blobTemplate = new Blob(["kode_wilayah,subsektor\n"], {
      type: "text/csv",
    });
    fetchMock.mockResolvedValue(responsBlob(blobTemplate));

    expect(await unduhTemplateImpor("kosong")).toBe(blobTemplate);
    expect(await unduhTemplateImpor("contoh")).toBe(blobTemplate);

    const blobWilayah = new Blob(["kode_kecamatan,nama_kecamatan\n"], {
      type: "text/csv",
    });
    fetchMock.mockResolvedValueOnce(responsBlob(blobWilayah));
    expect(await unduhDaftarKodeWilayah()).toBe(blobWilayah);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const urlTemplateKosong = String(fetchMock.mock.calls[0][0]);
    const urlTemplateContoh = String(fetchMock.mock.calls[1][0]);
    const urlWilayah = String(fetchMock.mock.calls[2][0]);
    expect(urlTemplateKosong).toBe(
      `${API_BASE_URL}/api/admin/impor/template?jenis=kosong`,
    );
    expect(urlTemplateContoh).toBe(
      `${API_BASE_URL}/api/admin/impor/template?jenis=contoh`,
    );
    expect(urlWilayah).toBe(`${API_BASE_URL}/api/admin/impor/kode-wilayah`);
    for (const [url, init] of fetchMock.mock.calls) {
      expect(String(url)).not.toContain(TOKEN_UJI);
      expect(String(url).toLowerCase()).not.toContain("token");
      expect(init.method).toBe("GET");
      expect(init.headers.Authorization).toBe(`Bearer ${TOKEN_UJI}`);
      expect(init.body).toBeUndefined();
    }
  });

  it("mengambil skema panduan kolom dengan Bearer", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    } as unknown as Response);
    await daftarKolomImpor();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API_BASE_URL}/api/admin/impor/skema`);
    expect(String(url)).not.toContain(TOKEN_UJI);
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN_UJI}`);
  });

  it("meneruskan pesan server untuk pemisah_bukan_koma tanpa tertimpa pesan format_berkas", async () => {
    const pesanServer =
      "Pemisah kolom terdeteksi titik koma; simpan CSV dengan pemisah koma";
    fetchMock.mockResolvedValue(
      responsGalat(400, {
        detail: { kode: "pemisah_bukan_koma", pesan: pesanServer },
      }),
    );
    const berkas = new File(["kode_wilayah;subsektor\n"], "data.csv", {
      type: "text/csv",
    });

    let galat: unknown = null;
    try {
      await pratinjauImpor(berkas, "tolak");
    } catch (error) {
      galat = error;
    }
    expect(galat).toBeInstanceOf(AdminApiError);
    expect((galat as AdminApiError).status).toBe(400);
    expect((galat as AdminApiError).kode).toBe("pemisah_bukan_koma");
    expect(pesanGalatAdmin(galat)).toBe(pesanServer);
    expect(pesanGalatAdmin(galat)).not.toContain("Format berkas");

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API_BASE_URL}/api/admin/impor/pratinjau`);
    expect(String(url)).not.toContain(TOKEN_UJI);
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN_UJI}`);
  });
});
