import { beforeEach, describe, expect, it } from "vitest";

import {
  akhiriSesi,
  alasanAkhirSesi,
  dapatkanToken,
  hapusSesi,
  KUNCI_KEDALUWARSA_ADMIN,
  KUNCI_TOKEN_ADMIN,
  periksaKedaluwarsa,
  pesanUntukMasuk,
  simpanSesi,
} from "./sesi";

describe("Sesi admin (Tahap 15a)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    hapusSesi();
  });

  it("menyimpan token di memori dan sessionStorage, bukan localStorage", () => {
    simpanSesi("token-abc", 900);

    expect(dapatkanToken()).toBe("token-abc");
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBe("token-abc");
    expect(window.sessionStorage.getItem(KUNCI_KEDALUWARSA_ADMIN)).not.toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(window.localStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
  });

  it("menghapus token dari memori dan sessionStorage saat keluar", () => {
    simpanSesi("token-abc", 900);
    akhiriSesi("keluar");

    expect(dapatkanToken()).toBeNull();
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(window.sessionStorage.getItem(KUNCI_KEDALUWARSA_ADMIN)).toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(alasanAkhirSesi()).toBe("keluar");
    expect(pesanUntukMasuk()).toMatch(/keluar/i);
  });

  it("menghapus token kedaluwarsa dan menjelaskan sesi berakhir", () => {
    simpanSesi("token-kedaluwarsa", -1);

    expect(dapatkanToken()).toBeNull();
    expect(periksaKedaluwarsa()).toBe(true);
    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(alasanAkhirSesi()).toBe("kedaluwarsa");
    expect(pesanUntukMasuk()).toMatch(/kedaluwarsa/i);
  });

  it("menghapus token saat menerima 401 dan memberi pesan sesi berakhir", () => {
    simpanSesi("token-abc", 900);
    akhiriSesi("sesi-berakhir");

    expect(window.sessionStorage.getItem(KUNCI_TOKEN_ADMIN)).toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(pesanUntukMasuk()).toBe(
      "Sesi Anda telah berakhir. Silakan masuk kembali.",
    );
  });
});
