/**
 * Satu berkas konstanta visual peta: warna klaster dan konstanta radius.
 * Warna di sini adalah satu-satunya sumber nilai hex klaster di frontend.
 */
export const WARNA_KLASTER: Record<number, string> = {
  0: "#2563EB",
  1: "#F97316",
  2: "#7C3AED",
  3: "#DC2626",
};

export const WARNA_KLASTER_DEFAULT = "#607D8B";

/** Ikon tiap karakter, dipetakan menurut nomor klaster (bukan urutan daftar). */
export type JenisIkonKlaster = "pangan" | "traktor" | "pohon" | "gunung";

export const IKON_KLASTER: Record<number, JenisIkonKlaster> = {
  0: "pangan",
  1: "traktor",
  2: "pohon",
  3: "gunung",
};

/** Warna subsektor (SPEC_TAMPILAN) — satu-satunya sumber hex subsektor. */
export const URUTAN_SUBSEKTOR = [
  "Tanaman Pangan",
  "Hortikultura",
  "Perkebunan",
  "Peternakan",
  "Perikanan",
] as const;

export const WARNA_SUBSEKTOR: Record<string, string> = {
  "Tanaman Pangan": "#FFC107",
  Hortikultura: "#8BC34A",
  Perkebunan: "#1B4332",
  Peternakan: "#B5714F",
  Perikanan: "#14B8A6",
};

export const WARNA_SOROTAN = "#FFE066";
export const WARNA_TEKS_TERANG = "#FFFFFF";

/** Warna ilustrasi header (sumber tunggal agar tidak ada hex tersebar). */
export const WARNA_EMAS_AKSEN = "#F4C430";
export const WARNA_ILUSTRASI_SAWAH = {
  langitAtas: "#FFE9A8",
  langitBawah: "#BCD8A8",
  dasarGradien: "#74C69D",
  bukitJauh: "#40916C",
  bukitTengah: "#2D6A4F",
  bukitDekat: "#1B4332",
  tunasPucat: "#D8F3DC",
};

/** Gaya lapisan latar batas kecamatan (bukan tile eksternal). */
export const WARNA_ISI_LATAR_BATAS = "#EAEFE3";
export const WARNA_GARIS_LATAR_BATAS = "#FFFFFF";
export const KETEBALAN_GARIS_LATAR_BATAS = 1;
export const WARNA_TITIK_TERPILIH = "#1B4332";

/** Radius CircleMarker (px): minimum, maksimum, dan skala terhadap akar total usaha. */
export const RADIUS_MINIMUM_TITIK = 4;
export const RADIUS_MAKSIMUM_TITIK = 14;
export const SKALA_RADIUS_TITIK = 0.09;
